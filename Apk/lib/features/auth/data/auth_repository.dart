import 'dart:convert';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/secure_storage_service.dart';

class AuthRepository {
  AuthRepository({required this.apiClient, required this.storage});

  final ApiClient apiClient;
  final SecureStorageService storage;

  Future<Map<String, dynamic>> login({
    required String username,
    required String password,
  }) async {
    final response = await apiClient.post(
      '/api/auth/login',
      data: {'username': username, 'password': password},
      allowNetworkWhenLocked: true,
    );

    if (response is! Map<String, dynamic>) {
      throw ApiException(message: 'Invalid login response from server.');
    }

    final token = response['token']?.toString() ?? '';
    final user = response['user'];

    if (token.trim().isEmpty || user is! Map<String, dynamic>) {
      throw ApiException(message: 'Login token/user payload missing.');
    }

    await storage.writeToken(token);
    await storage.writeUserJson(jsonEncode(user));
    return user;
  }

  Future<void> logout() => storage.clearAuth();
}
