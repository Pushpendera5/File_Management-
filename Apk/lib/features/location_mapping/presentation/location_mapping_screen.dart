import 'dart:async';
import 'dart:collection';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_theme.dart';
import '../../../core/services/uhf_sdk_service.dart';
import '../../inventory/data/local_inventory_storage.dart';
import '../../inventory/data/inventory_repository.dart';
import '../../inventory/domain/inventory_models.dart';

class LocationMappingScreen extends ConsumerStatefulWidget {
  const LocationMappingScreen({super.key});

  @override
  ConsumerState<LocationMappingScreen> createState() => _LocationMappingScreenState();
}

class _LocationMappingScreenState extends ConsumerState<LocationMappingScreen> {
  List<LocationItem> _locations = [];
  LocationItem? _selectedLocation;
  bool _isScanning = false;
  bool _isLoading = true;
  bool _isRemapping = false;
  StreamSubscription<String>? _tagSub;
  Timer? _uiTimer;
  late final UhfSdkService _uhf;

  final List<Map<String, dynamic>> _scannedItems = [];
  final HashSet<String> _seenEpcs = HashSet<String>();
  final List<Map<String, dynamic>> _pendingBatch = [];

  static String _compact(String v) => v.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  @override
  void initState() {
    super.initState();
    _uhf = ref.read(uhfSdkServiceProvider);
    _loadLocations();
  }

  @override
  void dispose() {
    _stopScan();
    super.dispose();
  }

  Future<void> _loadLocations() async {
    setState(() => _isLoading = true);
    final repo = ref.read(inventoryRepositoryProvider);
    final locs = await repo.fetchLocations();
    setState(() {
      _locations = locs;
      _isLoading = false;
    });
  }

  void _startScan() {
    if (_selectedLocation == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Select a target location first'), backgroundColor: Colors.orange),
      );
      return;
    }

    setState(() {
      _isScanning = true;
      _scannedItems.clear();
      _seenEpcs.clear();
      _pendingBatch.clear();
    });

    _tagSub = _uhf.tagStream.listen(_onTag);
    _uiTimer?.cancel();
    _uiTimer = Timer.periodic(const Duration(milliseconds: 200), (_) {
      if (_pendingBatch.isNotEmpty && mounted) {
        setState(() {
          _scannedItems.addAll(_pendingBatch);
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
        _scannedItems.addAll(_pendingBatch);
        _pendingBatch.clear();
      });
    }

    if (mounted) setState(() => _isScanning = false);
  }

  Future<void> _onTag(String rawTag) async {
    final pipeIdx = rawTag.indexOf('|');
    final epcRaw = pipeIdx > 0 ? rawTag.substring(0, pipeIdx) : rawTag;
    final epc = _compact(epcRaw);
    if (epc.isEmpty || !_seenEpcs.add(epc)) return;

    final result = await LocalInventoryStorage().findBestFileLocally(epc);
    if (result != null) {
      _pendingBatch.add(result);
    } else {
      _pendingBatch.add({
        'ArmyNumber': 'UNREGISTERED',
        'SRName': '-',
        'Location': '-',
        'EPC': epc,
      });
    }
  }

  Future<void> _remapAll() async {
    if (_selectedLocation == null || _scannedItems.isEmpty) return;

    setState(() => _isRemapping = true);
    final storage = LocalInventoryStorage();
    var count = 0;

    for (final item in _scannedItems) {
      final epc = (item['EPC'] ?? item['epc'] ?? '').toString();
      final army = (item['ArmyNumber'] ?? '').toString();
      final token = army.isNotEmpty && army != 'UNREGISTERED' ? army : epc;

      final ok = await storage.remapFileLocationByToken(
        scannedToken: token,
        targetLocationCode: _selectedLocation!.locationCode,
        targetLocationName: _selectedLocation!.locationName,
      );
      if (ok) count++;

      await storage.logActivity(
        activityType: 'REMAP',
        armyNumber: army,
        epc: epc,
        srName: (item['SRName'] ?? '').toString(),
        location: _selectedLocation!.locationCode,
        status: 'REMAPPED',
      );
    }

    setState(() => _isRemapping = false);

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('✅ Remapped $count files to ${_selectedLocation!.displayName}'),
          backgroundColor: AppTheme.armyOlive,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('LOCATION MAPPING')),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: AppTheme.armyOlive))
          : Column(
              children: [
                // Target Location Dropdown
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
                  child: DropdownButtonFormField<LocationItem>(
                    value: _selectedLocation,
                    isExpanded: true,
                    decoration: const InputDecoration(
                      labelText: 'Target Location',
                      prefixIcon: Icon(Icons.location_on_rounded, color: AppTheme.armyOlive),
                    ),
                    items: _locations.map((loc) {
                      return DropdownMenuItem(value: loc, child: Text(loc.displayName, overflow: TextOverflow.ellipsis));
                    }).toList(),
                    onChanged: (loc) => setState(() => _selectedLocation = loc),
                  ),
                ),

                // Controls
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: ElevatedButton.icon(
                          icon: Icon(_isScanning ? Icons.stop_rounded : Icons.play_arrow_rounded),
                          label: Text(_isScanning ? 'STOP' : 'SCAN TAGS'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: _isScanning ? Colors.red.shade700 : AppTheme.armyOlive,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          onPressed: _isScanning ? _stopScan : _startScan,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton.icon(
                          icon: _isRemapping
                              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                              : const Icon(Icons.swap_horiz_rounded),
                          label: Text('REMAP (${_scannedItems.length})'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppTheme.tacticalGold,
                            foregroundColor: Colors.black87,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          onPressed: _isRemapping || _scannedItems.isEmpty ? null : _remapAll,
                        ),
                      ),
                    ],
                  ),
                ),

                // Scanned Items
                Expanded(
                  child: _scannedItems.isEmpty
                      ? const Center(child: Text('Scan RFID tags to map to location', style: TextStyle(color: Colors.grey)))
                      : ListView.builder(
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                          itemCount: _scannedItems.length,
                          itemBuilder: (context, index) {
                            final f = _scannedItems[index];
                            final army = (f['ArmyNumber'] ?? '').toString();
                            final srName = (f['SRName'] ?? '').toString();
                            final currentLoc = (f['Location'] ?? '').toString();

                            return Card(
                              child: ListTile(
                                dense: true,
                                leading: Icon(
                                  army == 'UNREGISTERED' ? Icons.help_outline_rounded : Icons.folder_rounded,
                                  color: army == 'UNREGISTERED' ? Colors.orange : AppTheme.armyOlive,
                                  size: 22,
                                ),
                                title: Text(army, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
                                subtitle: Text('$srName • Now: $currentLoc', style: const TextStyle(fontSize: 11)),
                                trailing: const Icon(Icons.arrow_forward_rounded, size: 16, color: Colors.grey),
                              ),
                            );
                          },
                        ),
                ),
              ],
            ),
    );
  }
}
