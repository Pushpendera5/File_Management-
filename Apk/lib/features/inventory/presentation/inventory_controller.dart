import 'dart:async';
import 'dart:collection';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/uhf_sdk_service.dart';
import '../data/excel_export_service.dart';
import '../data/inventory_repository.dart';
import '../data/local_inventory_storage.dart';
import '../domain/inventory_models.dart';
import 'inventory_state.dart';

/// KeepAlive — avoid reloading SQLite every time Inventory card is opened.
final inventoryControllerProvider =
    StateNotifierProvider<InventoryController, InventoryState>((ref) {
  final repo = ref.watch(inventoryRepositoryProvider);
  final uhf = ref.watch(uhfSdkServiceProvider);
  return InventoryController(repo, uhf);
});

class InventoryController extends StateNotifier<InventoryState> {
  InventoryController(this._repo, this._uhf) : super(const InventoryState()) {
    _tagSubscription = _uhf.tagStream.listen(_onTagScanned);
    init();
  }

  final InventoryRepository _repo;
  final UhfSdkService _uhf;

  StreamSubscription<String>? _tagSubscription;
  Timer? _uiBatchTimer;

  // Keep scan data off the UI tree — cards only show counts.
  List<MappedFile> _sessionFiles = const [];
  final HashMap<String, int> _epcToIndex = HashMap<String, int>();
  final HashMap<String, int> _armyToIndex = HashMap<String, int>();
  final HashSet<String> _foundEpcSet = HashSet<String>();
  final HashSet<String> _seenEpcs = HashSet<String>();
  final HashSet<String> _extraEpcs = HashSet<String>();

  int _pendingVerifiedIncrement = 0;
  final List<MislocatedFile> _pendingMislocated = [];
  bool _lookupIndexReady = false;
  int _lookupBuildVersion = 0;
  bool _locationsLoaded = false;

  static String compact(String value) =>
      value.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  Future<void> init() async {
    if (_locationsLoaded && state.locations.isNotEmpty) return;

    state = state.copyWith(isSyncing: true, errorMessage: null);
    try {
      var locations = await _repo.fetchLocations();
      // Lightweight fallback only if locations master is empty.
      if (locations.isEmpty) {
        locations = await LocalInventoryStorage().deriveLocationsFromInventory();
        if (locations.isNotEmpty) {
          await LocalInventoryStorage().saveLocations(locations);
        }
      }

      _locationsLoaded = true;

      if (locations.isEmpty) {
        state = state.copyWith(
          isSyncing: false,
          locations: const [],
          errorMessage: 'No local data. Tap Sync to download inventory.',
        );
        return;
      }

      // Instant: locations only — do NOT load thousands of files yet.
      state = state.copyWith(
        locations: locations,
        isSyncing: false,
        successMessage: 'Select a location to see counts.',
      );

      // Optional first-location COUNT only (fast) — no full file list.
      await selectLocationCountsOnly(locations.first);
    } catch (e) {
      state = state.copyWith(isSyncing: false, errorMessage: 'Init error: $e');
    }
  }

  void setActiveTab(String tab) {
    state = state.copyWith(activeTab: tab);
  }

  Future<void> syncFullMasterDatabase() async {
    _stopScanning();
    state = state.copyWith(
      isSyncing: true,
      errorMessage: null,
      successMessage: 'Syncing master database to local SQLite…',
    );
    try {
      final stats = await _repo.syncMasterDatabaseToSqlite(
        onProgress: (p) {
          if (!mounted) return;
          state = state.copyWith(successMessage: 'Sync: ${p.inserted} records saved…');
        },
      );
      final locations = await _repo.fetchLocations();
      _locationsLoaded = true;
      _lookupIndexReady = false;
      _sessionFiles = const [];
      state = state.copyWith(
        locations: locations,
        isSyncing: false,
        successMessage:
            '✅ Sync complete: ${stats.inserted} records saved. Last Sync: ${DateTime.now().toString().split('.').first}',
      );
      final sel = state.selectedLocation ?? (locations.isNotEmpty ? locations.first : null);
      if (sel != null) await selectLocationCountsOnly(sel);
    } catch (e) {
      state = state.copyWith(isSyncing: false, errorMessage: 'Sync failed: $e');
    }
  }

  /// Location change: COUNT(*) only — no heavy list load (keeps UI snappy).
  Future<void> selectLocationAndSync(LocationItem loc, {bool forceSync = false}) {
    return selectLocationCountsOnly(loc);
  }

  Future<void> selectLocationCountsOnly(LocationItem loc) async {
    _stopScanning();
    _clearDataStructures();
    _lookupIndexReady = false;
    _sessionFiles = const [];
    final buildVersion = ++_lookupBuildVersion;

    final lastSync = await _repo.getLastSyncTime('MASTER');
    final count = await _repo.countLocalFiles(
      loc.locationCode,
      locationName: loc.locationName,
    );

    if (!mounted || buildVersion != _lookupBuildVersion) return;

    state = state.copyWith(
      selectedLocation: loc,
      isSyncing: false,
      isPreparingScan: false,
      isOfflineMode: true,
      lastSyncedAt: lastSync,
      mappedFiles: const [],
      totalMappedCount: count,
      verifiedCount: 0,
      extraCount: 0,
      mislocatedFiles: const [],
      selectedMislocatedArmyNumbers: const {},
      errorMessage: null,
      successMessage: count == 0
          ? 'No files at ${loc.displayName}. Sync master data if needed.'
          : '📍 ${loc.displayName}: $count file(s). Tap Start Scan when ready.',
    );
  }

  /// Heavy load — only when user starts RFID scan.
  Future<bool> _ensureScanIndexReady() async {
    final loc = state.selectedLocation;
    if (loc == null) {
      state = state.copyWith(errorMessage: 'Select a location first.');
      return false;
    }
    if (_lookupIndexReady && _sessionFiles.isNotEmpty) return true;

    final buildVersion = _lookupBuildVersion;
    state = state.copyWith(
      isPreparingScan: true,
      successMessage: 'Preparing scan index…',
      errorMessage: null,
    );

    try {
      final snapshot = await _repo.loadLocalSnapshot(
        loc.locationCode,
        locationName: loc.locationName,
      );
      if (!mounted || buildVersion != _lookupBuildVersion) return false;

      final records = snapshot.targetLocationFiles;
      _sessionFiles = records;

      if (records.length != state.totalMappedCount) {
        state = state.copyWith(totalMappedCount: records.length);
      }

      await _prepareLookupIndex(records, loc.displayName, buildVersion);
      if (!mounted || buildVersion != _lookupBuildVersion) return false;

      state = state.copyWith(isPreparingScan: false);
      return _lookupIndexReady;
    } catch (e) {
      if (mounted) {
        state = state.copyWith(
          isPreparingScan: false,
          errorMessage: 'Scan prepare failed: $e',
        );
      }
      return false;
    }
  }

  Future<void> _prepareLookupIndex(
    List<MappedFile> records,
    String locationName,
    int buildVersion,
  ) async {
    _epcToIndex.clear();
    _armyToIndex.clear();

    if (records.length > 800) {
      final maps = await compute(_buildIndexMaps, records);
      if (!mounted || buildVersion != _lookupBuildVersion) return;
      _epcToIndex.addAll(maps.epcToIndex);
      _armyToIndex.addAll(maps.armyToIndex);
    } else {
      for (var i = 0; i < records.length; i++) {
        final file = records[i];
        final epc = compact(file.tagId);
        final army = compact(file.armyNumber);
        if (epc.isNotEmpty) _epcToIndex.putIfAbsent(epc, () => i);
        if (army.isNotEmpty) _armyToIndex.putIfAbsent(army, () => i);
      }
    }

    if (!mounted || buildVersion != _lookupBuildVersion) return;
    _lookupIndexReady = true;
    state = state.copyWith(
      successMessage: '⚡ ${records.length} file(s) ready at $locationName.',
    );
  }

  void _clearDataStructures() {
    _epcToIndex.clear();
    _armyToIndex.clear();
    _foundEpcSet.clear();
    _seenEpcs.clear();
    _extraEpcs.clear();
    _pendingVerifiedIncrement = 0;
    _pendingMislocated.clear();
  }

  Future<void> toggleScanning() async {
    if (state.isScanning) {
      _stopScanning();
      return;
    }
    await _startScanning();
  }

  Future<void> _startScanning() async {
    if (state.selectedLocation == null) {
      state = state.copyWith(errorMessage: 'Select a location first.');
      return;
    }
    if (state.isPreparingScan) return;

    final ready = await _ensureScanIndexReady();
    if (!ready || !mounted) return;

    state = state.copyWith(isScanning: true, errorMessage: null);

    if (_tagSubscription == null) {
      _tagSubscription = _uhf.tagStream.listen(_onTagScanned);
    }

    _uiBatchTimer?.cancel();
    _uiBatchTimer = Timer.periodic(const Duration(milliseconds: 200), (_) {
      _flushToUI();
    });

    _uhf.startScan();
  }

  void _stopScanning() {
    _uiBatchTimer?.cancel();
    _uiBatchTimer = null;
    _uhf.stopScan();
    _flushToUI();
    if (mounted) state = state.copyWith(isScanning: false);
  }

  void _onTagScanned(String rawTag) {
    if (rawTag == '__TRIGGER_KEY_DOWN__') {
      if (!state.isScanning && state.selectedLocation != null) {
        _startScanning();
      }
      return;
    }
    if (rawTag == '__TRIGGER_KEY_UP__') {
      return;
    }

    final pipeIdx = rawTag.indexOf('|');
    final epcRaw = pipeIdx > 0 ? rawTag.substring(0, pipeIdx) : rawTag;
    final epc = compact(epcRaw);
    if (epc.isEmpty) return;

    if (!_seenEpcs.add(epc)) return;

    final hitIndex = _epcToIndex[epc] ?? _armyToIndex[epc];
    if (hitIndex != null) {
      if (_foundEpcSet.add(epc)) {
        _pendingVerifiedIncrement++;
        if (hitIndex >= 0 && hitIndex < _sessionFiles.length) {
          _sessionFiles[hitIndex].isScanned = true;
          _sessionFiles[hitIndex].scannedAt = DateTime.now();
        }
      }
      return;
    }

    _extraEpcs.add(epc);
    _lookupMislocated(epc);
  }

  Future<void> _lookupMislocated(String epc) async {
    final currentLoc = state.selectedLocation?.locationCode ?? '';
    final itemMap = await LocalInventoryStorage().findMislocatedByToken(
      normalizedToken: epc,
      currentLocationCode: currentLoc,
    );
    if (itemMap != null) {
      _pendingMislocated.add(MislocatedFile.fromJson(itemMap, currentLoc));
    }
  }

  void _flushToUI() {
    if (!mounted) return;
    if (_pendingVerifiedIncrement == 0 && _pendingMislocated.isEmpty) return;

    final newVerified = state.verifiedCount + _pendingVerifiedIncrement;
    _pendingVerifiedIncrement = 0;

    var mislocated = state.mislocatedFiles;
    if (_pendingMislocated.isNotEmpty) {
      mislocated = List.of(state.mislocatedFiles)..addAll(_pendingMislocated);
      _pendingMislocated.clear();
    }

    state = state.copyWith(
      verifiedCount: newVerified,
      extraCount: _extraEpcs.length,
      mislocatedFiles: mislocated,
    );
  }

  void toggleSelectMislocated(MislocatedFile item) {
    final set = Set<String>.from(state.selectedMislocatedArmyNumbers);
    set.contains(item.armyNumber) ? set.remove(item.armyNumber) : set.add(item.armyNumber);
    state = state.copyWith(selectedMislocatedArmyNumbers: set);
  }

  void toggleSelectAllMislocated() {
    if (state.isAllMislocatedSelected) {
      state = state.copyWith(selectedMislocatedArmyNumbers: {});
    } else {
      state = state.copyWith(
        selectedMislocatedArmyNumbers: state.mislocatedFiles.map((m) => m.armyNumber).toSet(),
      );
    }
  }

  Future<void> bulkRemapSelectedMislocated(LocationItem targetLoc) async {
    final filesToShift = state.mislocatedFiles
        .where((m) => state.selectedMislocatedArmyNumbers.contains(m.armyNumber))
        .toList();
    if (filesToShift.isEmpty) return;

    state = state.copyWith(isRemapping: true, errorMessage: null);
    final count = await _repo.bulkRemapMislocatedFiles(
      mislocatedFiles: filesToShift,
      targetLocation: targetLoc,
    );
    state = state.copyWith(
      isRemapping: false,
      selectedMislocatedArmyNumbers: {},
      successMessage: '✅ Shifted $count files to ${targetLoc.displayName}',
    );
    await selectLocationCountsOnly(state.selectedLocation ?? targetLoc);
  }

  /// Build Excel for a card. Returns saved file or null.
  Future<File?> exportReport(String cardKey) async {
    final loc = state.selectedLocation;
    final locName = loc?.displayName ?? 'Location';

    List<List<dynamic>> rows;
    List<String> headers;
    String module;

    switch (cardKey) {
      case 'Verified':
      case 'VERIFIED':
        headers = ['ARMY NUMBER', 'SR NAME', 'EPC', 'LOCATION', 'STATUS'];
        if (_sessionFiles.isEmpty && loc != null) {
          await _ensureScanIndexReady();
        }
        final verified = _sessionFiles.where((f) => f.isScanned).toList();
        rows = verified
            .map((f) => [f.armyNumber, f.fileTitle, f.tagId, f.locationCode, 'FOUND'])
            .toList();
        module = 'Found_Files_$locName';
        break;
      case 'Missed':
      case 'Missing':
      case 'MISSED':
        headers = ['ARMY NUMBER', 'SR NAME', 'EPC', 'LOCATION', 'STATUS'];
        if (_sessionFiles.isEmpty && loc != null) {
          await _ensureScanIndexReady();
        }
        final missing = _sessionFiles.where((f) => !f.isScanned).toList();
        rows = missing
            .map((f) => [f.armyNumber, f.fileTitle, f.tagId, f.locationCode, 'MISSING'])
            .toList();
        module = 'Missing_Files_$locName';
        break;
      case 'Mislocated':
      case 'MISLOCATED':
        headers = ['ARMY NUMBER', 'SR NAME', 'EPC', 'ACTUAL LOCATION', 'STATUS'];
        rows = state.mislocatedFiles
            .map((f) => [f.armyNumber, f.fileTitle, f.tagId, f.actualLocationName, 'MISLOCATED'])
            .toList();
        module = 'Mislocated_Files_$locName';
        break;
      default:
        headers = ['ARMY NUMBER', 'SR NAME', 'EPC', 'LOCATION', 'STATUS'];
        var files = _sessionFiles;
        if (files.isEmpty && loc != null) {
          final snap = await _repo.loadLocalSnapshot(
            loc.locationCode,
            locationName: loc.locationName,
          );
          files = snap.targetLocationFiles;
        }
        rows = files
            .map((f) => [
                  f.armyNumber,
                  f.fileTitle,
                  f.tagId,
                  f.locationCode,
                  f.isScanned ? 'VERIFIED' : 'PENDING',
                ])
            .toList();
        module = 'Total_Files_$locName';
    }

    if (rows.isEmpty) {
      state = state.copyWith(errorMessage: 'No rows to export for $cardKey.');
      return null;
    }

    final file = await ExcelExportService.generateCustomReport(
      moduleName: module,
      headers: headers,
      rows: rows,
    );
    if (file != null) {
      state = state.copyWith(successMessage: '📊 Excel saved: ${file.path}');
    } else {
      state = state.copyWith(errorMessage: 'Unable to save Excel file.');
    }
    return file;
  }

  @override
  void dispose() {
    _stopScanning();
    _clearDataStructures();
    _sessionFiles = const [];
    super.dispose();
  }
}

({Map<String, int> epcToIndex, Map<String, int> armyToIndex}) _buildIndexMaps(
  List<MappedFile> records,
) {
  final epcToIndex = HashMap<String, int>();
  final armyToIndex = HashMap<String, int>();
  for (var i = 0; i < records.length; i++) {
    final file = records[i];
    final epc = InventoryController.compact(file.tagId);
    final army = InventoryController.compact(file.armyNumber);
    if (epc.isNotEmpty) epcToIndex.putIfAbsent(epc, () => i);
    if (army.isNotEmpty) armyToIndex.putIfAbsent(army, () => i);
  }
  return (epcToIndex: epcToIndex, armyToIndex: armyToIndex);
}
