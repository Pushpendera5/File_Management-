import 'package:dio/dio.dart';

import '../storage/secure_storage_service.dart';
import 'api_exception.dart';

class ApiClient {
  ApiClient({required String baseUrl, required this.storage})
    : _defaultBaseUrl = _normalizeBaseUrl(baseUrl),
      _dio = Dio(
        BaseOptions(
          baseUrl: _normalizeBaseUrl(baseUrl),
          connectTimeout: const Duration(minutes: 5),
          receiveTimeout: null,
          headers: const {'Content-Type': 'application/json'},
        ),
      );

  final Dio _dio;
  final SecureStorageService storage;
  final String _defaultBaseUrl;

  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? query,
    bool allowNetworkWhenLocked = false,
  }) {
    return _request(
      () => _dio.get<dynamic>(path, queryParameters: _cleanQuery(query)),
      allowNetworkWhenLocked: allowNetworkWhenLocked,
    );
  }

  Future<dynamic> post(
    String path, {
    Object? data,
    Map<String, dynamic>? query,
    bool allowNetworkWhenLocked = false,
  }) {
    return _request(
      () => _dio.post<dynamic>(
        path,
        data: data,
        queryParameters: _cleanQuery(query),
      ),
      allowNetworkWhenLocked: allowNetworkWhenLocked,
    );
  }

  Future<dynamic> put(
    String path, {
    Object? data,
    Map<String, dynamic>? query,
    bool allowNetworkWhenLocked = false,
  }) {
    return _request(
      () => _dio.put<dynamic>(
        path,
        data: data,
        queryParameters: _cleanQuery(query),
      ),
      allowNetworkWhenLocked: allowNetworkWhenLocked,
    );
  }

  Future<dynamic> delete(
    String path, {
    Map<String, dynamic>? query,
    bool allowNetworkWhenLocked = false,
  }) {
    return _request(
      () => _dio.delete<dynamic>(path, queryParameters: _cleanQuery(query)),
      allowNetworkWhenLocked: allowNetworkWhenLocked,
    );
  }

  Future<Map<String, dynamic>?> findBestFile(
    String term, {
    int fallbackTake = 25,
  }) async {
    final query = term.trim();
    if (query.isEmpty) return null;

    // Fast sequential probes to avoid network flooding during RFID bursts
    List<dynamic> primaryProbe = await _safeFileList({'armyNumber': query, 'take': 1});
    if (primaryProbe.isEmpty) {
      primaryProbe = await _safeFileList({'rfidTagId': query, 'take': 1});
    }
    if (primaryProbe.isEmpty) {
      primaryProbe = await _safeFileList({'fileNumber': query, 'take': 1});
    }

    final candidates = <Map<String, dynamic>>[];
    final seenKeys = <String>{};

    for (final row in primaryProbe) {
      if (row is! Map) continue;
      final map = row.map(
        (key, value) => MapEntry(key.toString(), value),
      );
      final key = _fileIdentityKey(map);
      if (seenKeys.add(key)) {
        candidates.add(map);
      }
    }

    // Broad text search only when exact probes miss.
    if (candidates.isEmpty) {
      final safeFallbackTake = fallbackTake < 1 ? 1 : (fallbackTake > 200 ? 200 : fallbackTake);
      final searchRows = await _safeFileList({'search': query, 'take': safeFallbackTake});
      for (final row in searchRows) {
        if (row is! Map) continue;
        final map = row.map(
          (key, value) => MapEntry(key.toString(), value),
        );
        final key = _fileIdentityKey(map);
        if (seenKeys.add(key)) {
          candidates.add(map);
        }
      }
    }

    if (candidates.isEmpty) return null;

    final normQuery = _normalizeToken(query);
    candidates.sort((a, b) {
      final scoreDiff = _fileMatchScore(b, query, normQuery) - _fileMatchScore(a, query, normQuery);
      if (scoreDiff != 0) return scoreDiff;

      final bId = int.tryParse('${b['Id'] ?? b['id'] ?? 0}') ?? 0;
      final aId = int.tryParse('${a['Id'] ?? a['id'] ?? 0}') ?? 0;
      return bId.compareTo(aId);
    });

    return candidates.first;
  }

  Future<List<dynamic>> _safeFileList(Map<String, dynamic> query) async {
    try {
      final response = await get('/api/files', query: query);
      if (response is List) return response;
      if (response is Map<String, dynamic>) {
        final data = response['data'] ?? response['Data'];
        if (data is List) return data;
      }
      return const [];
    } catch (_) {
      return const [];
    }
  }

  static String _normalizeToken(String input) =>
      input.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  static String _fileIdentityKey(Map<String, dynamic> row) {
    final id = '${row['Id'] ?? row['id'] ?? ''}'.trim();
    if (id.isNotEmpty) return 'id:$id';

    final army = '${row['ArmyNumber'] ?? row['armyNumber'] ?? ''}'.trim();
    if (army.isNotEmpty) return 'army:${army.toLowerCase()}';

    final file = '${row['FileNumber'] ?? row['fileNumber'] ?? ''}'.trim();
    if (file.isNotEmpty) return 'file:${file.toLowerCase()}';

    final tag = '${row['RfidTagId'] ?? row['rfidTagId'] ?? row['TagId'] ?? row['tagId'] ?? ''}'.trim();
    return 'tag:${tag.toLowerCase()}';
  }

  static int _fileMatchScore(
    Map<String, dynamic> row,
    String rawQuery,
    String normQuery,
  ) {
    final fields = <String>[
      '${row['ArmyNumber'] ?? row['armyNumber'] ?? ''}',
      '${row['FileNumber'] ?? row['fileNumber'] ?? ''}',
      '${row['RfidTagId'] ?? row['rfidTagId'] ?? row['TagId'] ?? row['tagId'] ?? ''}',
      '${row['EpcNumber'] ?? row['epcNumber'] ?? ''}',
    ];

    var score = 0;
    final rawLower = rawQuery.toLowerCase();

    for (final field in fields) {
      final value = field.trim();
      if (value.isEmpty) continue;
      final valueLower = value.toLowerCase();
      final normValue = _normalizeToken(value);

      if (valueLower == rawLower || normValue == normQuery) {
        score = score < 100 ? 100 : score;
        continue;
      }

      if (normQuery.isNotEmpty
          && normValue.length >= 8
          && (normValue.contains(normQuery) || normQuery.contains(normValue))) {
        score = score < 70 ? 70 : score;
        continue;
      }

      if (valueLower.contains(rawLower)) {
        score = score < 40 ? 40 : score;
      }
    }

    return score;
  }

  Future<dynamic> _request(
    Future<Response<dynamic>> Function() sender, {
    bool allowNetworkWhenLocked = false,
  }) async {
    final offlineOnlyMode = await storage.isOfflineOnlyMode();
    if (offlineOnlyMode && !allowNetworkWhenLocked) {
      _log('ApiClient blocked: offline_only_mode=true');
      throw ApiException(
        message: 'OFFLINE_ONLY_MODE: Network requests are disabled. Use local SQLite cache.',
      );
    }

    final backendOverride = await storage.readBackendUrl();
    final effectiveBaseUrl = _resolveEffectiveBaseUrl(backendOverride);
    _dio.options.baseUrl = effectiveBaseUrl;
    _log('ApiClient request -> $effectiveBaseUrl');

    final token = await storage.readToken();
    if (token != null && token.trim().isNotEmpty) {
      _dio.options.headers['Authorization'] = 'Bearer $token';
    } else {
      _dio.options.headers.remove('Authorization');
    }

    try {
      final response = await sender();
      return _unwrapEnvelope(response.data);
    } on DioException catch (error) {
      final statusCode = error.response?.statusCode;
      final errorType = error.type.toString();
      _log('ApiClient DioException type=$errorType status=$statusCode message=${error.message}');
      if (statusCode == 401) {
        await storage.clearAuth();
      }

      final data = error.response?.data;
      final serverMessage = _extractErrorMessage(data) ?? error.message ?? 'No response from server';
      final message = statusCode == null ? '[$errorType] $serverMessage' : serverMessage;
      throw ApiException(
        message: message,
        statusCode: statusCode,
        details: data,
      );
    } catch (error) {
      _log('ApiClient unexpected error: $error');
      throw ApiException(message: error.toString(), details: error);
    }
  }

  void _log(String message) {
    // ignore: avoid_print
    print('[ApiClient] $message');
  }

  String _resolveEffectiveBaseUrl(String? backendOverride) {
    if (backendOverride == null || backendOverride.trim().isEmpty) {
      return _defaultBaseUrl;
    }
    return _normalizeBaseUrl(backendOverride);
  }

  static String _normalizeBaseUrl(String input) {
    var value = input.trim();
    if (value.isEmpty) {
      return 'http://localhost:5263';
    }

    if (!value.startsWith('http://') && !value.startsWith('https://')) {
      value = 'http://$value';
    }

    final uri = Uri.tryParse(value);
    if (uri == null || uri.scheme.isEmpty || uri.host.isEmpty) {
      return 'http://localhost:5263';
    }

    if (value.endsWith('/')) {
      value = value.substring(0, value.length - 1);
    }
    return value;
  }

  dynamic _unwrapEnvelope(dynamic payload) {
    if (payload is Map) {
      for (final entry in payload.entries) {
        if (entry.key.toString().toLowerCase() == 'data') {
          return entry.value;
        }
      }
    }
    return payload;
  }

  static String? _extractErrorMessage(dynamic data) {
    if (data is Map<String, dynamic>) {
      final message = data['message'];
      if (message is String && message.trim().isNotEmpty) {
        return message;
      }
      final error = data['error'];
      if (error is String && error.trim().isNotEmpty) {
        return error;
      }
    }
    return null;
  }

  static Map<String, dynamic>? _cleanQuery(Map<String, dynamic>? params) {
    if (params == null) return null;

    final cleaned = <String, dynamic>{};
    for (final entry in params.entries) {
      final value = entry.value;
      if (value == null) continue;
      if (value is String && value.trim().isEmpty) continue;
      cleaned[entry.key] = value;
    }
    return cleaned;
  }
}
