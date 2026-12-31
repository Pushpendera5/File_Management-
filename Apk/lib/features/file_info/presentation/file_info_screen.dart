import 'dart:async';
import 'dart:collection';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_theme.dart';
import '../../../core/services/uhf_sdk_service.dart';
import '../../inventory/data/local_inventory_storage.dart';
import '../../inventory/data/excel_export_service.dart';

class FileInfoScreen extends ConsumerStatefulWidget {
  const FileInfoScreen({super.key});

  @override
  ConsumerState<FileInfoScreen> createState() => _FileInfoScreenState();
}

class _FileInfoScreenState extends ConsumerState<FileInfoScreen> {
  bool _isScanning = false;
  StreamSubscription<String>? _tagSub;
  Timer? _uiTimer;
  late final UhfSdkService _uhf;

  final List<Map<String, dynamic>> _scannedFiles = [];
  final HashSet<String> _seenEpcs = HashSet<String>();
  final List<Map<String, dynamic>> _pendingBatch = [];

  static String _compact(String v) =>
      v.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  @override
  void initState() {
    super.initState();
    _uhf = ref.read(uhfSdkServiceProvider);
  }

  @override
  void dispose() {
    _stopScan();
    super.dispose();
  }

  void _startScan() {
    setState(() {
      _isScanning = true;
      _scannedFiles.clear();
      _seenEpcs.clear();
      _pendingBatch.clear();
    });

    _tagSub = _uhf.tagStream.listen(_onTag);

    _uiTimer?.cancel();
    _uiTimer = Timer.periodic(const Duration(milliseconds: 200), (_) {
      if (_pendingBatch.isNotEmpty && mounted) {
        setState(() {
          _scannedFiles.addAll(_pendingBatch);
          _pendingBatch.clear();
        });
      }
    });

    _uhf.startScan();
  }

  void _stopScan() {
    _tagSub?.cancel();
    _tagSub = null;
    _uiTimer?.cancel();
    _uiTimer = null;
    _uhf.stopScan();

    if (_pendingBatch.isNotEmpty && mounted) {
      setState(() {
        _scannedFiles.addAll(_pendingBatch);
        _pendingBatch.clear();
      });
    }

    if (mounted) setState(() => _isScanning = false);
  }

  Future<void> _onTag(String rawTag) async {
    final pipeIdx = rawTag.indexOf('|');
    final epcRaw = pipeIdx > 0 ? rawTag.substring(0, pipeIdx) : rawTag;
    final epc = _compact(epcRaw);
    if (epc.isEmpty) return;

    // Ignore duplicates
    if (!_seenEpcs.add(epc)) return;

    // Only registered tags — skip unknown / unregistered EPCs
    final result = await LocalInventoryStorage().findBestFileLocally(epc);
    if (result == null) return;

    final army = (result['ArmyNumber'] ?? '').toString().trim();
    if (army.isEmpty || army.toUpperCase() == 'UNKNOWN') return;

    _pendingBatch.add(result);

    await LocalInventoryStorage().logActivity(
      activityType: 'DATA_SCAN',
      armyNumber: army,
      epc: epc,
      srName: (result['SRName'] ?? '').toString(),
      location: (result['Location'] ?? '').toString(),
      status: (result['Status'] ?? 'Active').toString(),
    );
  }

  Future<void> _exportExcel() async {
    final rows = _scannedFiles
        .map((f) => [
              (f['ArmyNumber'] ?? '').toString(),
              (f['SRName'] ?? '').toString(),
              (f['Status'] ?? '').toString(),
            ])
        .toList();

    final file = await ExcelExportService.generateCustomReport(
      moduleName: 'Data_Scan',
      headers: ['ARMY NUMBER', 'FILE / SR NAME', 'STATUS'],
      rows: rows,
    );

    if (file != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            file.path.contains('/Download')
                ? '✅ Saved in Downloads: ${file.path.split('/').last}'
                : '✅ Exported: ${file.path}',
          ),
          backgroundColor: AppTheme.armyOlive,
        ),
      );
    }
  }

  Color _statusColor(String status) {
    final s = status.toLowerCase();
    if (s.contains('missing') || s.contains('inactive') || s.contains('lost')) {
      return Colors.red.shade700;
    }
    if (s.contains('misloc')) return Colors.orange.shade800;
    return AppTheme.armyOlive;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('DATA SCAN'),
        actions: [
          if (_scannedFiles.isNotEmpty)
            IconButton(
              icon: const Icon(Icons.file_download_rounded),
              onPressed: _exportExcel,
              tooltip: 'Export Excel',
            ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    icon: Icon(
                      _isScanning
                          ? Icons.stop_rounded
                          : Icons.qr_code_scanner_rounded,
                    ),
                    label: Text(_isScanning ? 'STOP SCAN' : 'START SCAN'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor:
                          _isScanning ? Colors.red.shade700 : AppTheme.armyOlive,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                    ),
                    onPressed: _isScanning ? _stopScan : _startScan,
                  ),
                ),
                const SizedBox(width: 14),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  decoration: BoxDecoration(
                    color: AppTheme.armyOlive.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    '${_scannedFiles.length}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 18,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'Only registered tags shown',
                style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Expanded(
            child: _scannedFiles.isEmpty
                ? Center(
                    child: Text(
                      _isScanning
                          ? 'Scanning… registered tags will appear here'
                          : 'Start scan — only registered tag data will show',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: Colors.grey),
                    ),
                  )
                : SingleChildScrollView(
                    scrollDirection: Axis.vertical,
                    child: SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
                      child: DataTable(
                        headingRowColor: WidgetStatePropertyAll(
                          AppTheme.armyOlive.withValues(alpha: 0.12),
                        ),
                        headingTextStyle: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                          color: AppTheme.armyOlive,
                        ),
                        dataTextStyle: const TextStyle(fontSize: 12),
                        columnSpacing: 20,
                        horizontalMargin: 12,
                        columns: const [
                          DataColumn(label: Text('ARMY NUMBER')),
                          DataColumn(label: Text('FILE / SR NAME')),
                          DataColumn(label: Text('STATUS')),
                        ],
                        rows: [
                          for (final f in _scannedFiles)
                            DataRow(
                              cells: [
                                DataCell(
                                  Text(
                                    (f['ArmyNumber'] ?? '').toString(),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                DataCell(
                                  SizedBox(
                                    width: 160,
                                    child: Text(
                                      (f['SRName'] ?? '').toString(),
                                      overflow: TextOverflow.ellipsis,
                                      maxLines: 2,
                                    ),
                                  ),
                                ),
                                DataCell(
                                  Text(
                                    (f['Status'] ?? 'Active').toString(),
                                    style: TextStyle(
                                      fontWeight: FontWeight.w600,
                                      color: _statusColor(
                                        (f['Status'] ?? '').toString(),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                        ],
                      ),
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
