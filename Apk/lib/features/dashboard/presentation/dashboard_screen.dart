import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_routes.dart';
import '../../../app/app_theme.dart';
import '../../../core/database/database_service.dart';
import '../../auth/presentation/auth_controller.dart';
import '../../inventory/data/inventory_repository.dart';
import '../../inventory/data/inventory_repository.dart' as inventory_repo;

class DashboardScreen extends ConsumerStatefulWidget {
  const DashboardScreen({super.key});

  @override
  ConsumerState<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends ConsumerState<DashboardScreen> {
  @override
  void initState() {
    super.initState();
    // Open SQLite once in background so first card open isn't cold-start lag.
    unawaited(_warmLocalDb());
  }

  Future<void> _warmLocalDb() async {
    try {
      final db = await DatabaseService().database;
      await db.rawQuery('SELECT 1 AS ok');
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: Image.asset(
                'assets/images/army_logo.jpeg',
                width: 32, height: 32, fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => const Icon(Icons.shield_rounded, color: AppTheme.tacticalGold, size: 28),
              ),
            ),
            const SizedBox(width: 10),
            const Text('FILE TRACK'),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.sync_rounded),
            tooltip: 'Sync Data',
            onPressed: () => _syncData(context, ref),
          ),
          IconButton(
            icon: const Icon(Icons.logout_rounded),
            tooltip: 'Logout',
            onPressed: () {
              ref.read(authControllerProvider.notifier).logout();
              Navigator.of(context).pushNamedAndRemoveUntil(AppRoutes.login, (_) => false);
            },
          ),
        ],
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Status Bar
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              decoration: BoxDecoration(
                color: AppTheme.armyOlive.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppTheme.armyOlive.withValues(alpha: 0.15)),
              ),
              child: Consumer(
                builder: (context, ref, _) {
                  final asyncValue = ref.watch(inventory_repo.lastSyncTimeProvider('MASTER'));
                  final syncTime = asyncValue.valueOrNull;
                  return Row(
                    children: [
                      Icon(Icons.circle, size: 10, color: syncTime != null ? Colors.green : Colors.orange),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          syncTime != null
                              ? 'Last Sync: ${syncTime.toString().split('.').first}'
                              : 'Not synced yet — Tap Sync to download data',
                          style: TextStyle(fontSize: 12, color: AppTheme.armyOlive.withValues(alpha: 0.7)),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
            const SizedBox(height: 20),

            // Module Cards Grid
            Expanded(
              child: GridView.count(
                crossAxisCount: 2,
                mainAxisSpacing: 14,
                crossAxisSpacing: 14,
                childAspectRatio: 1.15,
                children: [
                  _ModuleCard(
                    icon: Icons.inventory_2_rounded,
                    label: 'Inventory',
                    subtitle: 'RFID Audit',
                    color: AppTheme.armyOlive,
                    onTap: () => Navigator.pushNamed(context, AppRoutes.inventory),
                  ),
                  _ModuleCard(
                    icon: Icons.search_rounded,
                    label: 'Asset Found',
                    subtitle: 'Locate File',
                    color: const Color(0xFF1565C0),
                    onTap: () => Navigator.pushNamed(context, AppRoutes.fileLocator),
                  ),
                  _ModuleCard(
                    icon: Icons.qr_code_scanner_rounded,
                    label: 'Data Scan',
                    subtitle: 'Tag Lookup',
                    color: const Color(0xFF6A1B9A),
                    onTap: () => Navigator.pushNamed(context, AppRoutes.fileScanInfo),
                  ),
                  _ModuleCard(
                    icon: Icons.assessment_rounded,
                    label: 'Reports',
                    subtitle: 'Activity Log',
                    color: const Color(0xFFE65100),
                    onTap: () => Navigator.pushNamed(context, AppRoutes.reports),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _syncData(BuildContext context, WidgetRef ref) async {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(
        child: Card(
          child: Padding(
            padding: EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircularProgressIndicator(color: AppTheme.armyOlive),
                SizedBox(height: 16),
                Text('Syncing master database…', style: TextStyle(fontWeight: FontWeight.w600)),
              ],
            ),
          ),
        ),
      ),
    );

    try {
      final repo = ref.read(inventoryRepositoryProvider);
      final stats = await repo.syncMasterDatabaseToSqlite();
      if (context.mounted) {
        Navigator.of(context).pop();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('✅ Sync complete: ${stats.inserted} records saved'),
            backgroundColor: AppTheme.armyOlive,
          ),
        );
      }
    } catch (e) {
      if (context.mounted) {
        Navigator.of(context).pop();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Sync failed: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }
}

class _ModuleCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String subtitle;
  final Color color;
  final VoidCallback onTap;

  const _ModuleCard({
    required this.icon,
    required this.label,
    required this.subtitle,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(14),
      elevation: 3,
      shadowColor: color.withValues(alpha: 0.2),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: color.withValues(alpha: 0.15)),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.1),
                  shape: BoxShape.circle,
                ),
                child: Icon(icon, size: 32, color: color),
              ),
              const SizedBox(height: 10),
              Text(label, style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: color)),
              const SizedBox(height: 2),
              Text(subtitle, style: TextStyle(fontSize: 11, color: Colors.grey.shade600)),
            ],
          ),
        ),
      ),
    );
  }
}
