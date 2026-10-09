import 'dart:convert';
import 'dart:io';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path_provider/path_provider.dart';

class SecureStorageService {
  SecureStorageService()
    : _storage = const FlutterSecureStorage(
        aOptions: AndroidOptions(
          encryptedSharedPreferences: false,
          resetOnError: true,
        ),
      );

  final FlutterSecureStorage _storage;

  static const _tokenKey = 'ftims_token';
  static const _userKey = 'ftims_user';
  static const _backendUrlKey = 'ftims_backend_url';
  static const _rememberMeKey = 'ftims_remember_me';
  static const _savedUsernameKey = 'ftims_saved_username';
  static const _savedPasswordKey = 'ftims_saved_password';
  static const _credsFileName = 'saved_credentials.json';
  static const _offlineOnlyModeKey = 'ftims_offline_only_mode';
  static const _bootstrapSyncedKey = 'ftims_bootstrap_synced';

  Future<Directory> get _storageDir async {
    return await getApplicationDocumentsDirectory();
  }

  Future<void> writeToken(String token) async {
    try {
      await _storage.write(key: _tokenKey, value: token);
    } catch (_) {}
  }

  Future<String?> readToken() async {
    try {
      return await _storage.read(key: _tokenKey);
    } catch (_) {
      return null;
    }
  }

  Future<void> writeUserJson(String json) async {
    try {
      await _storage.write(key: _userKey, value: json);
    } catch (_) {}
  }

  Future<String?> readUserJson() async {
    try {
      return await _storage.read(key: _userKey);
    } catch (_) {
      return null;
    }
  }

  Future<void> writeBackendUrl(String url) async {
    try {
      await _storage.write(key: _backendUrlKey, value: url);
    } catch (_) {}
  }

  Future<String?> readBackendUrl() async {
    try {
      return await _storage.read(key: _backendUrlKey);
    } catch (_) {
      return null;
    }
  }

  Future<void> clearBackendUrl() async {
    try {
      await _storage.delete(key: _backendUrlKey);
    } catch (_) {}
  }

  // ── Remember Credentials (Dual Storage: SecureStorage + Persistent File Fallback) ──
  Future<void> saveCredentials({
    required bool rememberMe,
    required String username,
    required String password,
  }) async {
    try {
      if (rememberMe) {
        await _storage.write(key: _rememberMeKey, value: 'true');
        await _storage.write(key: _savedUsernameKey, value: username);
        await _storage.write(key: _savedPasswordKey, value: password);

        // Backup file store to guarantee persistence across all Android devices
        final dir = await _storageDir;
        final file = File('${dir.path}/$_credsFileName');
        await file.writeAsString(jsonEncode({
          'rememberMe': 'true',
          'username': username,
          'password': password,
        }));
      } else {
        await _storage.delete(key: _rememberMeKey);
        await _storage.delete(key: _savedUsernameKey);
        await _storage.delete(key: _savedPasswordKey);

        final dir = await _storageDir;
        final file = File('${dir.path}/$_credsFileName');
        if (await file.exists()) {
          await file.delete();
        }
      }
    } catch (_) {
      // Fallback file save
      try {
        final dir = await _storageDir;
        final file = File('${dir.path}/$_credsFileName');
        if (rememberMe) {
          await file.writeAsString(jsonEncode({
            'rememberMe': 'true',
            'username': username,
            'password': password,
          }));
        } else if (await file.exists()) {
          await file.delete();
        }
      } catch (_) {}
    }
  }

  Future<Map<String, String>> readSavedCredentials() async {
    try {
      final rememberMeStr = await _storage.read(key: _rememberMeKey);
      if (rememberMeStr == 'true') {
        final username = await _storage.read(key: _savedUsernameKey) ?? '';
        final password = await _storage.read(key: _savedPasswordKey) ?? '';
        if (username.isNotEmpty || password.isNotEmpty) {
          return {'rememberMe': 'true', 'username': username, 'password': password};
        }
      }
    } catch (_) {}

    // Fallback file read
    try {
      final dir = await _storageDir;
      final file = File('${dir.path}/$_credsFileName');
      if (await file.exists()) {
        final content = await file.readAsString();
        final Map<String, dynamic> data = jsonDecode(content);
        if (data['rememberMe'] == 'true') {
          return {
            'rememberMe': 'true',
            'username': data['username']?.toString() ?? '',
            'password': data['password']?.toString() ?? '',
          };
        }
      }
    } catch (_) {}

    return {'rememberMe': 'false', 'username': '', 'password': ''};
  }

  Future<void> clearAuth() async {
    try {
      await _storage.delete(key: _tokenKey);
      await _storage.delete(key: _userKey);
      await _storage.write(key: _offlineOnlyModeKey, value: 'false');
    } catch (_) {}
  }

  Future<void> setOfflineOnlyMode(bool enabled) async {
    try {
      await _storage.write(key: _offlineOnlyModeKey, value: enabled ? 'true' : 'false');
    } catch (_) {}
  }

  Future<bool> isOfflineOnlyMode() async {
    try {
      final value = await _storage.read(key: _offlineOnlyModeKey);
      return value == 'true';
    } catch (_) {
      return false;
    }
  }

  Future<void> setBootstrapSynced(bool synced) async {
    try {
      await _storage.write(key: _bootstrapSyncedKey, value: synced ? 'true' : 'false');
    } catch (_) {}
  }

  Future<bool> isBootstrapSynced() async {
    try {
      final value = await _storage.read(key: _bootstrapSyncedKey);
      return value == 'true';
    } catch (_) {
      return false;
    }
  }
}
