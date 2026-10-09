import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/auth/domain/auth_state.dart';
import '../features/auth/presentation/auth_controller.dart';
import '../features/auth/presentation/login_screen.dart';
import '../features/dashboard/presentation/dashboard_screen.dart';
import '../features/file_info/presentation/file_info_screen.dart';
import '../features/file_locator/presentation/file_locator_screen.dart';
import '../features/inventory/presentation/inventory_screen.dart';
import '../features/location_mapping/presentation/location_mapping_screen.dart';
import '../features/reports/presentation/reports_screen.dart';
import 'app_routes.dart';
import 'app_theme.dart';

class FileTrackApp extends ConsumerWidget {
  const FileTrackApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authControllerProvider);

    return MaterialApp(
      title: 'File_track',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      onGenerateRoute: (settings) {
        final isAuthenticated = authState.status == AuthStatus.authenticated;
        if (settings.name != AppRoutes.login && !isAuthenticated) {
          return MaterialPageRoute<void>(builder: (_) => const LoginScreen());
        }

        switch (settings.name) {
          case AppRoutes.login:
            return MaterialPageRoute<void>(builder: (_) => const LoginScreen());
          case AppRoutes.dashboard:
            return MaterialPageRoute<void>(builder: (_) => const DashboardScreen());
          case AppRoutes.inventory:
            return MaterialPageRoute<void>(builder: (_) => const InventoryScreen());
          case AppRoutes.locationMapping:
            return MaterialPageRoute<void>(builder: (_) => const LocationMappingScreen());
          case AppRoutes.fileLocator:
            return MaterialPageRoute<void>(builder: (_) => const FileLocatorScreen());
          case AppRoutes.fileScanInfo:
            return MaterialPageRoute<void>(builder: (_) => const FileInfoScreen());
          case AppRoutes.reports:
            return MaterialPageRoute<void>(builder: (_) => const ReportsScreen());
          default:
            return MaterialPageRoute<void>(
              builder: (_) => isAuthenticated
                  ? const DashboardScreen()
                  : const LoginScreen(),
            );
        }
      },
      home: _SplashGate(
        child: switch (authState.status) {
          AuthStatus.checking => const SizedBox.shrink(),
          AuthStatus.authenticated => const DashboardScreen(),
          AuthStatus.unauthenticated => const LoginScreen(),
        },
      ),
    );
  }
}

class _SplashGate extends StatefulWidget {
  final Widget child;
  const _SplashGate({required this.child});

  @override
  State<_SplashGate> createState() => _SplashGateState();
}

class _SplashGateState extends State<_SplashGate> {
  bool _showSplash = true;

  @override
  void initState() {
    super.initState();
    Timer(const Duration(seconds: 1), () {
      if (mounted) {
        setState(() => _showSplash = false);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!_showSplash) {
      return widget.child;
    }

    return Scaffold(
      backgroundColor: const Color(0xFF0F150D),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 120,
              height: 120,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0xFFD4AF37), width: 3),
                boxShadow: const [
                  BoxShadow(
                    color: Color(0x66D4AF37),
                    blurRadius: 16,
                    spreadRadius: 2,
                  ),
                ],
              ),
              child: ClipOval(
                child: Image.asset(
                  'assets/images/app_logo.jpeg',
                  width: 120,
                  height: 120,
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) => const Icon(
                    Icons.shield_rounded,
                    color: Color(0xFFD4AF37),
                    size: 80,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 24),
            const Text(
              'File_track',
              style: TextStyle(
                color: Color(0xFFE5C887),
                fontSize: 26,
                fontWeight: FontWeight.w900,
                letterSpacing: 2,
              ),
            ),
            const SizedBox(height: 24),
            const SizedBox(
              width: 24,
              height: 24,
              child: CircularProgressIndicator(
                color: Color(0xFFD4AF37),
                strokeWidth: 2.5,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
