import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_routes.dart';
import '../../../core/config/app_config.dart';
import '../domain/auth_state.dart';
import 'auth_controller.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _showPassword = false;
  bool _rememberMe = false;
  int _secretTapCount = 0;
  Timer? _secretTapResetTimer;
  bool _isBackendDialogOpen = false;

  @override
  void initState() {
    super.initState();
    _loadRememberedCredentials();
  }

  Future<void> _loadRememberedCredentials() async {
    final storage = ref.read(secureStorageProvider);
    final creds = await storage.readSavedCredentials();
    if (creds['rememberMe'] == 'true') {
      if (mounted) {
        setState(() {
          _rememberMe = true;
          _usernameController.text = creds['username'] ?? '';
          _passwordController.text = creds['password'] ?? '';
        });
      }
    }
  }

  @override
  void dispose() {
    _secretTapResetTimer?.cancel();
    _usernameController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authControllerProvider);
    final isBusy = authState.status == AuthStatus.checking;

    return Scaffold(
      body: Container(
        width: double.infinity,
        height: double.infinity,
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF1B2416), // Dark Military Olive
              Color(0xFF0F150D),
              Color(0xFF070B06), // Deep Tactical Charcoal
            ],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(
                horizontal: 24,
                vertical: 20,
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 400),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                      // Glowing Emblem with Company Logo
                      Container(
                        width: 96,
                        height: 96,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: const LinearGradient(
                            colors: [Color(0xFF38472B), Color(0xFF1B2416)],
                          ),
                          border: Border.all(
                            color: const Color(0xFFD4AF37),
                            width: 2.5,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: const Color(
                                0xFFD4AF37,
                              ).withValues(alpha: 0.35),
                              blurRadius: 24,
                              spreadRadius: 2,
                            ),
                          ],
                        ),
                        child: ClipOval(
                          child: Image.asset(
                            'assets/images/army_logo.jpeg',
                            width: 96,
                            height: 96,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => const Center(
                              child: Icon(
                                Icons.shield_rounded,
                                size: 52,
                                color: Color(0xFFD4AF37),
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      // Title Badges
                      const Text(
                        'INDIAN ARMY',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 4.0,
                          color: Color(0xFFD4AF37),
                        ),
                      ),
                      const SizedBox(height: 4),
                      GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: _handleSecretTap,
                        child: const Text(
                          'FILE TRACK',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 26,
                            fontWeight: FontWeight.w900,
                            color: Colors.white,
                            letterSpacing: 3.0,
                          ),
                        ),
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(
                            0xFFD4AF37,
                          ).withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: const Color(
                              0xFFD4AF37,
                            ).withValues(alpha: 0.4),
                          ),
                        ),
                        child: const Text(
                          'SECURE RFID HANDHELD AUTHENTICATION',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFFE5C887),
                            letterSpacing: 1.0,
                          ),
                        ),
                      ),
                      const SizedBox(height: 28),
                      // Glassmorphic Card Container
                      Container(
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.06),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: const Color(
                              0xFFD4AF37,
                            ).withValues(alpha: 0.35),
                            width: 1.2,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.4),
                              blurRadius: 20,
                              offset: const Offset(0, 10),
                            ),
                          ],
                        ),
                        padding: const EdgeInsets.all(24),
                        child: Form(
                          key: _formKey,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // Username / Army No Field
                              TextFormField(
                                controller: _usernameController,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w600,
                                ),
                                decoration: InputDecoration(
                                  labelText: 'Army No. / Username',
                                  labelStyle: const TextStyle(
                                    color: Color(0xFFE5C887),
                                  ),
                                  prefixIcon: const Icon(
                                    Icons.badge_outlined,
                                    color: Color(0xFFD4AF37),
                                  ),
                                  filled: true,
                                  fillColor: Colors.black.withValues(
                                    alpha: 0.3,
                                  ),
                                  enabledBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    borderSide: BorderSide(
                                      color: Colors.white.withValues(
                                        alpha: 0.2,
                                      ),
                                    ),
                                  ),
                                  focusedBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    borderSide: const BorderSide(
                                      color: Color(0xFFD4AF37),
                                      width: 1.8,
                                    ),
                                  ),
                                ),
                                validator: (value) =>
                                    (value == null || value.trim().isEmpty)
                                    ? 'Username or Army Number is required'
                                    : null,
                              ),
                              const SizedBox(height: 18),
                              // Password Field
                              TextFormField(
                                controller: _passwordController,
                                obscureText: !_showPassword,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w600,
                                ),
                                decoration: InputDecoration(
                                  labelText: 'Password',
                                  labelStyle: const TextStyle(
                                    color: Color(0xFFE5C887),
                                  ),
                                  prefixIcon: const Icon(
                                    Icons.lock_outline_rounded,
                                    color: Color(0xFFD4AF37),
                                  ),
                                  suffixIcon: IconButton(
                                    onPressed: () => setState(
                                      () => _showPassword = !_showPassword,
                                    ),
                                    icon: Icon(
                                      _showPassword
                                          ? Icons.visibility_off_rounded
                                          : Icons.visibility_rounded,
                                      color: const Color(0xFFD4AF37),
                                    ),
                                  ),
                                  filled: true,
                                  fillColor: Colors.black.withValues(
                                    alpha: 0.3,
                                  ),
                                  enabledBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    borderSide: BorderSide(
                                      color: Colors.white.withValues(
                                        alpha: 0.2,
                                      ),
                                    ),
                                  ),
                                  focusedBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    borderSide: const BorderSide(
                                      color: Color(0xFFD4AF37),
                                      width: 1.8,
                                    ),
                                  ),
                                ),
                                validator: (value) =>
                                    (value == null || value.isEmpty)
                                    ? 'Password is required'
                                    : null,
                              ),
                              const SizedBox(height: 14),
                              // Save Password / Remember Credentials Toggle
                              GestureDetector(
                                onTap: () =>
                                    setState(() => _rememberMe = !_rememberMe),
                                child: Row(
                                  children: [
                                    SizedBox(
                                      height: 22,
                                      width: 22,
                                      child: Checkbox(
                                        value: _rememberMe,
                                        activeColor: const Color(0xFFD4AF37),
                                        checkColor: const Color(0xFF1B2416),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            5,
                                          ),
                                        ),
                                        side: BorderSide(
                                          color: const Color(
                                            0xFFD4AF37,
                                          ).withValues(alpha: 0.7),
                                          width: 1.5,
                                        ),
                                        onChanged: (val) => setState(
                                          () => _rememberMe = val ?? false,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 10),
                                    const Text(
                                      'Save Password / Remember Me',
                                      style: TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 20),
                              if (authState.errorMessage != null &&
                                  authState.errorMessage!.trim().isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 14),
                                  child: Text(
                                    authState.errorMessage!,
                                    style: const TextStyle(
                                      color: Color(0xFFFF5252),
                                      fontSize: 13,
                                      fontWeight: FontWeight.w700,
                                    ),
                                    textAlign: TextAlign.center,
                                  ),
                                ),
                              // Big Tactical Login Button
                              ElevatedButton.icon(
                                onPressed: isBusy ? null : _onLogin,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: const Color(0xFFD4AF37),
                                  foregroundColor: const Color(0xFF1B2416),
                                  padding: const EdgeInsets.symmetric(
                                    vertical: 16,
                                  ),
                                  elevation: 4,
                                  shadowColor: const Color(
                                    0xFFD4AF37,
                                  ).withValues(alpha: 0.4),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                ),
                                icon: isBusy
                                    ? const SizedBox(
                                        width: 20,
                                        height: 20,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2.2,
                                          color: Color(0xFF1B2416),
                                        ),
                                      )
                                    : const Icon(
                                        Icons.login_rounded,
                                        size: 22,
                                        color: Color(0xFF1B2416),
                                      ),
                                label: Text(
                                  isBusy ? 'AUTHENTICATING...' : 'ENTER PORTAL',
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: 1.0,
                                    color: Color(0xFF1B2416),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),

                      const SizedBox(height: 20),

                      // Footer Company Signature
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.shield_outlined, color: Color(0xFFD4AF37), size: 12),
                          const SizedBox(width: 6),
                          Text(
                            'Powered & Developed by Daphne Systems Private Limited',
                            style: TextStyle(
                              color: Colors.white.withValues(alpha: 0.45),
                              fontSize: 10,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 0.4,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      );
  }

  Future<void> _onLogin() async {
    if (!_formKey.currentState!.validate()) return;

    final username = _usernameController.text.trim();
    final password = _passwordController.text;
    final storage = ref.read(secureStorageProvider);

    // Save credentials immediately on login press
    await storage.saveCredentials(
      rememberMe: _rememberMe,
      username: username,
      password: password,
    );

    final ok = await ref
        .read(authControllerProvider.notifier)
        .login(username: username, password: password);

    if (!mounted) return;
    if (ok) {
      Navigator.of(context).pushReplacementNamed(AppRoutes.dashboard);
      return;
    }

    final currentState = ref.read(authControllerProvider);
    if (currentState.errorMessage == null ||
        currentState.errorMessage!.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Login failed. Please verify credentials or connection.',
          ),
        ),
      );
    }
  }

  Future<void> _handleSecretTap() async {
    if (_isBackendDialogOpen) return;
    _secretTapCount += 1;
    _secretTapResetTimer?.cancel();
    _secretTapResetTimer = Timer(const Duration(seconds: 5), () {
      _secretTapCount = 0;
    });
    if (_secretTapCount >= 3) {
      _secretTapCount = 0;
      _secretTapResetTimer?.cancel();
      await _openBackendUrlDialog();
    }
  }

  // --- STRICT 3-TAP SECRET CONFIGURATION DIALOG ---
  Future<void> _openBackendUrlDialog() async {
    if (_isBackendDialogOpen) return;
    _isBackendDialogOpen = true;

    final storage = ref.read(secureStorageProvider);
    String? current;
    try {
      current = await storage.readBackendUrl();
    } catch (_) {
      current = null;
    }
    final controller = TextEditingController(
      text: current ?? AppConfig.apiBaseUrl,
    );

    if (!mounted) {
      controller.dispose();
      _isBackendDialogOpen = false;
      return;
    }

    String? result;
    try {
      result = await showDialog<String>(
        context: context,
        builder: (dlgCtx) {
          String? validationError;
          return StatefulBuilder(
            builder: (dlgCtx, setDialogState) {
              return AlertDialog(
                backgroundColor: const Color(0xFF1B2416),
                scrollable: true,
                insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                  side: const BorderSide(color: Color(0xFFD4AF37), width: 1.5),
                ),
                title: const Row(
                  children: [
                    Icon(
                      Icons.tune_rounded,
                      color: Color(0xFFD4AF37),
                      size: 24,
                    ),
                    SizedBox(width: 10),
                    Text(
                      'Server API Configuration',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
                content: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Configure Backend Server Base URL:',
                        style: TextStyle(
                          color: Color(0xFFE5C887),
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 10),
                      TextField(
                        controller: controller,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                        decoration: InputDecoration(
                          labelText: 'Backend Base URL',
                          labelStyle: const TextStyle(color: Color(0xFFD4AF37)),
                          hintText: '192.168.1.43:81  or  http://192.168.1.43:81',
                          hintStyle: const TextStyle(color: Colors.white38),
                          helperText: 'Tip: You can type just the IP:Port — http:// will be added automatically',
                          helperStyle: const TextStyle(color: Colors.white54, fontSize: 11),
                          errorText: validationError,
                          filled: true,
                          fillColor: const Color(0xFF0F150D),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(
                              color: Color(0xFFD4AF37),
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(10),
                            borderSide: const BorderSide(
                              color: Color(0xFFD4AF37),
                              width: 2,
                            ),
                          ),
                        ),
                        keyboardType: TextInputType.url,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Default Server: ${AppConfig.apiBaseUrl}',
                        style: const TextStyle(
                          color: Colors.white70,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.of(dlgCtx).pop(),
                    child: const Text(
                      'Cancel',
                      style: TextStyle(
                        color: Colors.white70,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: () async {
                      // Capture Navigator BEFORE async gap
                      final nav = Navigator.of(dlgCtx);
                      await storage.clearBackendUrl();
                      nav.pop('__DEFAULT__');
                    },
                    child: const Text(
                      'Use Default',
                      style: TextStyle(
                        color: Color(0xFFD4AF37),
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFD4AF37),
                      foregroundColor: const Color(0xFF1B2416),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 10,
                      ),
                    ),
                    onPressed: () async {
                      var raw = controller.text.trim();
                      if (raw.isEmpty) {
                        setDialogState(() {
                          validationError = 'URL cannot be empty.';
                        });
                        return;
                      }

                      // Auto-add http:// if user typed plain IP/hostname
                      if (!raw.toLowerCase().startsWith('http://') &&
                          !raw.toLowerCase().startsWith('https://')) {
                        raw = 'http://$raw';
                      }

                      // Remove trailing slash
                      if (raw.endsWith('/')) {
                        raw = raw.substring(0, raw.length - 1);
                      }

                      final parsed = Uri.tryParse(raw);
                      if (parsed == null ||
                          parsed.host.isEmpty) {
                        setDialogState(() {
                          validationError =
                              'Invalid URL. Example: 192.168.1.43:81 or http://192.168.1.43:81';
                        });
                        return;
                      }

                      // Capture Navigator BEFORE async gap — avoids 'context after async' assertion
                      final nav = Navigator.of(dlgCtx);
                      await storage.writeBackendUrl(raw);
                      nav.pop(raw);
                    },
                    child: const Text(
                      'SAVE URL',
                      style: TextStyle(
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ),
                ],
              );
            },
          );
        },
      );
    } finally {
      controller.dispose();
      _isBackendDialogOpen = false;
    }

    if (!mounted || result == null) return;
    final message = result == '__DEFAULT__'
        ? 'Restored default backend URL'
        : 'Backend URL updated to: $result';
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: const Color(0xFF38472B),
      ),
    );
  }
}
