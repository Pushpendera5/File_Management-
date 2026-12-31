import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../auth/presentation/auth_controller.dart';
import '../domain/inventory_models.dart';
import 'local_inventory_storage.dart';

final inventoryRepositoryProvider = Provider<InventoryRepository>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  final storage = LocalInventoryStorage();
  return InventoryRepository(apiClient, storage);
});

final lastSyncTimeProvider = FutureProvider.family<DateTime?, String>((ref, key) async {
  final repo = ref.watch(inventoryRepositoryProvider);
  return repo.getLastSyncTime(key);
});

class SyncSnapshot {
  final List<MappedFile> targetLocationFiles;
  final bool isOffline;
  final DateTime? lastSyncedAt;

  const SyncSnapshot({
    required this.targetLocationFiles,
    this.isOffline = true,
    this.lastSyncedAt,
  });
}

class SyncProgressInfo {
  final int page;
  final int inserted;
  final int updated;
  final int unchanged;

  const SyncProgressInfo({
    required this.page,
    required this.inserted,
    required this.updated,
    required this.unchanged,
  });
}

class InventoryRepository {
  final ApiClient _apiClient;
  final LocalInventoryStorage _storage;

  InventoryRepository(this._apiClient, this._storage);

  // ── Locations Master (Instant 100% Offline Local SQLite Read) ────────────
  Future<List<LocationItem>> fetchLocations() async {
    return await _storage.loadLocations();
  }

  // ── Load Selected Location Records from SQLite (0 ms Delay) ───────────────
  Future<SyncSnapshot> loadLocalSnapshot(String locationCode, {String? locationName}) async {
    final trimmedCode = locationCode.trim();
    final trimmedName = (locationName ?? '').trim();

    final cachedMapped = await _storage.loadLocationFiles(trimmedCode, locationName: trimmedName);
    final lastSync = await _storage.getLastSyncTime('MASTER');

    return SyncSnapshot(
      targetLocationFiles: cachedMapped,
      isOffline: true,
      lastSyncedAt: lastSync,
    );
  }

  /// Instant card count — COUNT(*) only, no file list load.
  Future<int> countLocalFiles(String locationCode, {String? locationName}) {
    return _storage.countLocationFiles(locationCode, locationName: locationName);
  }

  // ── 1-CLICK MASTER ENTERPRISE SYNC (Downloads `/api/files`) ────
  Future<SyncProgressInfo> syncMasterDatabaseToSqlite({
    void Function(SyncProgressInfo progress)? onProgress,
  }) async {
    try {
      // 1. Locations master (optional). Backend RBAC may return 0 rows for some roles,
      // so we always derive locations from the file catalog afterwards if needed.
      List<LocationItem> discoveredLocations = const [];
      try {
        final response = await _apiClient
            .get('/api/masters/locations', query: {'take': 2000}, allowNetworkWhenLocked: true);

        final locData = _extractList(response);
        final locs = locData
            .whereType<Map>()
            .map((json) => LocationItem.fromJson(json.map((k, v) => MapEntry(k.toString(), v))))
            .where((loc) => loc.locationCode.isNotEmpty || loc.locationName.isNotEmpty)
            .toList();

        if (locs.isNotEmpty) {
          discoveredLocations = locs;
          await _storage.saveLocations(locs);
        }
      } catch (_) {}

      // 2. Backend QueryFilters has Take but no Skip — prefer one full catalog pull.
      // Keep a small paged path only as a secondary strategy.
      onProgress?.call(const SyncProgressInfo(page: 1, inserted: 0, updated: 0, unchanged: 0));

      var rows = await _fetchFullCatalogForSync();
      var page = 1;

      if (rows.isEmpty) {
        // Secondary: try smaller take values in case server/proxy rejects huge take.
        for (final take in const [20000, 5000, 1000, 200]) {
          final payload = await _apiClient
              .get('/api/files', query: {'take': take}, allowNetworkWhenLocked: true);
          rows = _extractList(payload)
              .whereType<Map>()
              .map((row) => row.map((k, v) => MapEntry(k.toString(), v)))
              .toList(growable: false);
          if (rows.isNotEmpty) break;
        }
      }

      if (rows.isEmpty) {
        throw StateError(
          'Sync failed: /api/files returned 0 files. '
          'Check backend URL, WiFi, login token, and that FileRecords exist in MSSQL.',
        );
      }

      final totalChanged = await _storage.saveSystemCatalog(rows, clearBeforeInsert: true);
      if (totalChanged == 0) {
        throw StateError(
          'Sync failed: downloaded ${rows.length} file(s) from API but SQLite save wrote 0 rows. '
          'Check device storage / app DB permissions.',
        );
      }

      // 3. Always resolve locations from catalog when master list was empty.
      if (discoveredLocations.isEmpty) {
        discoveredLocations = _deriveLocationsFromFiles(rows);
      }
      if (discoveredLocations.isEmpty) {
        discoveredLocations = await _storage.deriveLocationsFromInventory();
      }
      if (discoveredLocations.isNotEmpty) {
        await _storage.saveLocations(discoveredLocations);
      }

      await _storage.saveLastSyncTime('MASTER', DateTime.now());

      final progress = SyncProgressInfo(
        page: page,
        inserted: totalChanged,
        updated: 0,
        unchanged: 0,
      );
      onProgress?.call(progress);
      return progress;
    } on TimeoutException {
      throw StateError(
        'Sync timed out while downloading files. '
        'Confirm handheld is on same WiFi and backend URL (e.g. http://192.168.1.49:81) is reachable.',
      );
    } on ApiException catch (error) {
      final code = error.statusCode == null ? '' : ' (HTTP ${error.statusCode})';
      throw StateError('Sync API failed$code: ${error.message}');
    }
  }

  Future<Map<String, dynamic>?> findMislocatedByToken({
    required String normalizedToken,
    required String currentLocationCode,
  }) async {
    return await _storage.findMislocatedByToken(
      normalizedToken: normalizedToken,
      currentLocationCode: currentLocationCode,
    );
  }

  Future<void> persistInventorySessionReport({
    required String locationId,
    required List<MappedFile> mappedFiles,
    required Set<int> foundIndexes,
    required Set<String> extraEpcSet,
    required List<MislocatedFile> mislocatedFiles,
  }) async {
    for (final index in foundIndexes) {
      if (index >= 0 && index < mappedFiles.length) {
        final file = mappedFiles[index];
        await _storage.logActivity(
          activityType: 'INVENTORY_FOUND',
          armyNumber: file.armyNumber,
          epc: file.tagId,
          srName: file.fileTitle,
          location: file.locationCode,
          status: 'VERIFIED',
        );
      }
    }
  }

  Future<int> bulkRemapMislocatedFiles({
    required List<MislocatedFile> mislocatedFiles,
    required LocationItem targetLocation,
  }) async {
    if (mislocatedFiles.isEmpty) return 0;
    var successCount = 0;

    for (final item in mislocatedFiles) {
      try {
        final ok = await _storage.remapFileLocationByToken(
          scannedToken: item.armyNumber.isNotEmpty ? item.armyNumber : item.tagId,
          targetLocationCode: targetLocation.locationCode,
          targetLocationName: targetLocation.locationName,
        );

        if (!ok) {
          continue;
        }

        await _storage.logActivity(
          activityType: 'LOCATION_REMAP',
          armyNumber: item.armyNumber,
          epc: item.tagId,
          srName: item.fileTitle,
          location: targetLocation.locationCode,
          status: 'REMAPPED',
        );

        successCount++;
      } catch (_) {}
    }

    return successCount;
  }

  List<dynamic> _extractList(dynamic payload) {
    if (payload is List) return payload;
    if (payload is Map) {
      for (final entry in payload.entries) {
        if (entry.key.toString().toLowerCase() == 'data' && entry.value is List) {
          return entry.value as List;
        }
      }
    }
    return [];
  }

  Future<DateTime?> getLastSyncTime(String key) {
    return _storage.getLastSyncTime(key);
  }

  Future<List<Map<String, dynamic>>> _fetchFullCatalogForSync() async {
    final authPayload = await _apiClient
        .get('/api/files', query: {'take': 500000}, allowNetworkWhenLocked: true);

    final authRows = _extractList(authPayload)
        .whereType<Map>()
        .map((row) => row.map((k, v) => MapEntry(k.toString(), v)))
        .toList(growable: false);

    if (authRows.isNotEmpty) {
      return authRows;
    }

    for (final route in [
      '/api/files/location/__all__',
      '/api/files/by-location/__all__',
      '/api/files/location/${Uri.encodeComponent(' ')}',
      '/api/files/by-location/${Uri.encodeComponent(' ')}',
    ]) {
      try {
        final payload = await _apiClient
            .get(route, allowNetworkWhenLocked: true);

        final rows = _extractList(payload)
            .whereType<Map>()
            .map((row) => row.map((k, v) => MapEntry(k.toString(), v)))
            .toList(growable: false);

        if (rows.isNotEmpty) {
          return rows;
        }
      } catch (_) {}
    }

    return const [];
  }

  List<LocationItem> _deriveLocationsFromFiles(List<Map<String, dynamic>> rows) {
    final byKey = <String, LocationItem>{};

    String? pick(Map<String, dynamic> row, List<String> keys) {
      for (final key in keys) {
        final value = row[key]?.toString().trim() ?? '';
        if (value.isNotEmpty && value.toLowerCase() != 'null') {
          return value;
        }
      }
      return null;
    }

    for (final row in rows) {
      final code = pick(row, const ['LocationCode', 'locationCode', 'Location', 'location']) ?? '';
      final name = pick(row, const ['LocationName', 'locationName', 'Location', 'location']) ?? code;
      if (code.isEmpty && name.isEmpty) continue;

      final item = LocationItem(
        locationCode: code,
        locationName: name,
        department: (pick(row, const ['Department', 'department']) ?? 'General'),
      );

      final key = (item.locationCode.isNotEmpty ? item.locationCode : item.locationName).trim().toLowerCase();
      if (key.isEmpty) continue;
      byKey.putIfAbsent(key, () => item);
    }

    final result = byKey.values.toList()
      ..sort((a, b) => a.displayName.toLowerCase().compareTo(b.displayName.toLowerCase()));
    return result;
  }
}
