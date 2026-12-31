import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_theme.dart';
import '../domain/inventory_models.dart';
import 'inventory_controller.dart';

class InventoryScreen extends ConsumerWidget {
  const InventoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(inventoryControllerProvider);
    final ctrl = ref.read(inventoryControllerProvider.notifier);

    return Scaffold(
      appBar: AppBar(
        title: const Text('INVENTORY AUDIT'),
        actions: [
          IconButton(
            icon: const Icon(Icons.sync_rounded),
            tooltip: 'Sync Master Data',
            onPressed: state.isSyncing ? null : () => ctrl.syncFullMasterDatabase(),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
            child: DropdownButtonFormField<LocationItem>(
              value: state.selectedLocation,
              isExpanded: true,
              decoration: const InputDecoration(
                labelText: 'Select Location',
                prefixIcon: Icon(Icons.location_on_rounded, color: AppTheme.armyOlive),
                contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              ),
              items: state.locations.map((loc) {
                return DropdownMenuItem(
                  value: loc,
                  child: Text(loc.displayName, overflow: TextOverflow.ellipsis),
                );
              }).toList(),
              onChanged: (loc) {
                if (loc != null) ctrl.selectLocationAndSync(loc);
              },
            ),
          ),

          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: AppTheme.armyOlive.withValues(alpha: 0.06),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Inventory %',
                    style: TextStyle(fontWeight: FontWeight.w600, color: AppTheme.armyOlive),
                  ),
                  Text(
                    '${state.inventoryPercent.toStringAsFixed(1)}%',
                    style: TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 16,
                      color: AppTheme.armyOlive,
                    ),
                  ),
                ],
              ),
            ),
          ),

          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            child: SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                icon: Icon(state.isScanning ? Icons.stop_rounded : Icons.play_arrow_rounded),
                label: Text(
                  state.isPreparingScan
                      ? 'PREPARING…'
                      : (state.isScanning ? 'STOP SCAN' : 'START RFID SCAN'),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: state.isScanning ? Colors.red.shade700 : AppTheme.armyOlive,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                onPressed: (state.isSyncing || state.isPreparingScan)
                    ? null
                    : () => ctrl.toggleScanning(),
              ),
            ),
          ),

          if (state.isPreparingScan)
            const Padding(
              padding: EdgeInsets.symmetric(horizontal: 14, vertical: 4),
              child: LinearProgressIndicator(minHeight: 3),
            ),

          if (state.errorMessage != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
              child: Text(state.errorMessage!, style: const TextStyle(color: Colors.red, fontSize: 12)),
            ),
          if (state.successMessage != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
              child: Text(
                state.successMessage!,
                style: TextStyle(color: AppTheme.armyOlive, fontSize: 12),
              ),
            ),

          // Count cards only — no file table (fast location switch).
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(14, 8, 14, 16),
              children: [
                _CountExportCard(
                  label: 'Expected',
                  subtitle: 'Total files at location',
                  count: state.totalMappedCount,
                  color: AppTheme.armyOlive,
                  exportKey: 'Total',
                  onExport: () => _confirmAndExport(context, ctrl, 'Total', 'Expected'),
                ),
                const SizedBox(height: 10),
                _CountExportCard(
                  label: 'Verified',
                  subtitle: 'Found during RFID scan',
                  count: state.verifiedCount,
                  color: Colors.green.shade700,
                  exportKey: 'Verified',
                  onExport: () => _confirmAndExport(context, ctrl, 'Verified', 'Verified'),
                ),
                const SizedBox(height: 10),
                _CountExportCard(
                  label: 'Missing',
                  subtitle: 'Not scanned yet',
                  count: state.missingCount,
                  color: Colors.red.shade700,
                  exportKey: 'Missing',
                  onExport: () => _confirmAndExport(context, ctrl, 'Missing', 'Missing'),
                ),
                const SizedBox(height: 10),
                _CountExportCard(
                  label: 'Mislocated',
                  subtitle: 'Wrong location tags',
                  count: state.mislocatedFiles.length,
                  color: Colors.orange.shade800,
                  exportKey: 'Mislocated',
                  onExport: () => _confirmAndExport(context, ctrl, 'Mislocated', 'Mislocated'),
                ),
              ],
            ),
          ),

          if (state.isSyncing) const LinearProgressIndicator(color: AppTheme.armyOlive),
        ],
      ),
    );
  }

  Future<void> _confirmAndExport(
    BuildContext context,
    InventoryController ctrl,
    String exportKey,
    String label,
  ) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Download $label Excel?'),
        content: Text(
          'Excel report for "$label" download hoga. Continue?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.armyOlive),
            child: const Text('Download'),
          ),
        ],
      ),
    );

    if (ok != true) return;
    if (!context.mounted) return;

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(
        child: Card(
          child: Padding(
            padding: EdgeInsets.all(20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                CircularProgressIndicator(color: AppTheme.armyOlive),
                SizedBox(height: 12),
                Text('Preparing Excel…'),
              ],
            ),
          ),
        ),
      ),
    );

    final file = await ctrl.exportReport(exportKey);
    if (!context.mounted) return;
    Navigator.of(context).pop();

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          file != null
              ? (file.path.contains('/Download')
                  ? '✅ Excel saved in Downloads:\n${file.path.split('/').last}'
                  : '✅ Excel saved:\n${file.path}')
              : 'Excel download failed.',
        ),
        backgroundColor: file != null ? AppTheme.armyOlive : Colors.red,
        duration: const Duration(seconds: 4),
      ),
    );
  }
}

class _CountExportCard extends StatelessWidget {
  final String label;
  final String subtitle;
  final int count;
  final Color color;
  final String exportKey;
  final VoidCallback onExport;

  const _CountExportCard({
    required this.label,
    required this.subtitle,
    required this.count,
    required this.color,
    required this.exportKey,
    required this.onExport,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      elevation: 2,
      shadowColor: color.withValues(alpha: 0.2),
      borderRadius: BorderRadius.circular(12),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withValues(alpha: 0.2)),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              alignment: Alignment.center,
              child: Icon(Icons.folder_rounded, color: color, size: 24),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 15,
                      color: color,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                  ),
                ],
              ),
            ),
            Text(
              '$count',
              style: TextStyle(
                fontWeight: FontWeight.w900,
                fontSize: 26,
                color: color,
              ),
            ),
            const SizedBox(width: 8),
            IconButton(
              tooltip: 'Download $label Excel',
              onPressed: onExport,
              style: IconButton.styleFrom(
                backgroundColor: color.withValues(alpha: 0.1),
                foregroundColor: color,
              ),
              icon: const Icon(Icons.file_download_rounded),
            ),
          ],
        ),
      ),
    );
  }
}
