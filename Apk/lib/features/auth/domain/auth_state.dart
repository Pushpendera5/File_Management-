enum AuthStatus { checking, authenticated, unauthenticated }

class AuthState {
  const AuthState({required this.status, this.user, this.errorMessage});

  final AuthStatus status;
  final Map<String, dynamic>? user;
  final String? errorMessage;

  AuthState copyWith({
    AuthStatus? status,
    Map<String, dynamic>? user,
    String? errorMessage,
  }) {
    return AuthState(
      status: status ?? this.status,
      user: user ?? this.user,
      errorMessage: errorMessage,
    );
  }

  static const checking = AuthState(status: AuthStatus.checking);
  static const unauthenticated = AuthState(status: AuthStatus.unauthenticated);
}
