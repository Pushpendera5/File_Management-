import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/app_config.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/secure_storage_service.dart';
import '../data/auth_repository.dart';
import '../domain/auth_state.dart';

final secureStorageProvider = Provider<SecureStorageService>((ref) {
  return SecureStorageService();
});

final apiClientProvider = Provider<ApiClient>((ref) {
  final storage = ref.watch(secureStorageProvider);
  return ApiClient(baseUrl: AppConfig.apiBaseUrl, storage: storage);
});

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(
    apiClient: ref.watch(apiClientProvider),
    storage: ref.watch(secureStorageProvider),
  );
});

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>(
  (ref) {
    return AuthController(
      repository: ref.watch(authRepositoryProvider),
      storage: ref.watch(secureStorageProvider),
    );
  },
);

class AuthController extends StateNotifier<AuthState> {
  AuthController({required this.repository, required this.storage})
    : super(AuthState.checking) {
    _startFreshSession();
  }

  final AuthRepository repository;
  final SecureStorageService storage;

  Future<void> _startFreshSession() async {
    // A handheld must authenticate again after every app launch.
    await storage.clearAuth();
    state = AuthState.unauthenticated;
  }

  Future<bool> login({
    required String username,
    required String password,
  }) async {
    state = state.copyWith(status: AuthStatus.checking, errorMessage: null);
    // Login only authenticates. Data sync is triggered explicitly from the dashboard.
    await storage.setOfflineOnlyMode(false);
    try {
      final user = await repository.login(
        username: username,
        password: password,
      );

      await storage.setBootstrapSynced(false);
      state = AuthState(status: AuthStatus.authenticated, user: user);

      return true;
    } catch (error) {
      final message = await _resolveLoginErrorMessage(error);
      state = AuthState(
        status: AuthStatus.unauthenticated,
        errorMessage: message,
      );
      return false;
    }
  }

  Future<void> logout() async {
    await repository.logout();
    await storage.clearAuth();
    await storage.setBootstrapSynced(false);
    await storage.setOfflineOnlyMode(false);
    state = AuthState.unauthenticated;
  }

  Future<String> _resolveLoginErrorMessage(Object error) async {
    if (error is ApiException) {
      if (error.statusCode == 401) {
        return 'Invalid username or password.';
      }

      if (error.statusCode == 403) {
        return 'Access denied for this account.';
      }

      if (error.statusCode == 429) {
        return 'Too many login attempts. Please wait a few seconds and try again.';
      }

      if (error.statusCode != null) {
        return 'Login failed (HTTP ${error.statusCode}). Please try again.';
      }

      final override = await storage.readBackendUrl();
      final backendUrl = override == null || override.trim().isEmpty
          ? AppConfig.apiBaseUrl
          : override.trim();
      return 'Unable to reach backend server at $backendUrl. Please check Wi-Fi / IP.';
    }

    final text = error.toString();
    if (text.contains('429')) {
      return 'Too many login attempts. Please wait a few seconds and try again.';
    }
    if (text.startsWith('Exception: ')) {
      return text.substring('Exception: '.length);
    }
    return 'Unable to log in. Please check Wi-Fi / Backend connection.';
  }
}
