import '../domain/inventory_models.dart';

class InventoryState {
  final List<LocationItem> locations;
  final LocationItem? selectedLocation;
  final List<MappedFile> mappedFiles;
  final int totalMappedCount;
  final int verifiedCount;
  final int extraCount;
  final List<MislocatedFile> mislocatedFiles;
  final Set<String> selectedMislocatedArmyNumbers;
  final bool isSyncing;
  final bool isScanning;
  final bool isPreparingScan;
  final bool isRemapping;
  final bool isOfflineMode;
  final String activeTab;
  final String? errorMessage;
  final String? successMessage;
  final DateTime? lastSyncedAt;

  const InventoryState({
    this.locations = const [],
    this.selectedLocation,
    this.mappedFiles = const [],
    this.totalMappedCount = 0,
    this.verifiedCount = 0,
    this.extraCount = 0,
    this.mislocatedFiles = const [],
    this.selectedMislocatedArmyNumbers = const {},
    this.isSyncing = false,
    this.isScanning = false,
    this.isPreparingScan = false,
    this.isRemapping = false,
    this.isOfflineMode = false,
    this.activeTab = 'Total',
    this.errorMessage,
    this.successMessage,
    this.lastSyncedAt,
  });

  int get missingCount => (totalMappedCount - verifiedCount).clamp(0, totalMappedCount);
  double get inventoryPercent => totalMappedCount == 0 ? 0.0 : (verifiedCount / totalMappedCount) * 100;

  List<MappedFile> get verifiedFiles => mappedFiles.where((f) => f.isScanned).toList();
  List<MappedFile> get missingFiles => mappedFiles.where((f) => !f.isScanned).toList();

  bool get isAllMislocatedSelected =>
      mislocatedFiles.isNotEmpty &&
      selectedMislocatedArmyNumbers.length == mislocatedFiles.length;

  InventoryState copyWith({
    List<LocationItem>? locations,
    LocationItem? selectedLocation,
    List<MappedFile>? mappedFiles,
    int? totalMappedCount,
    int? verifiedCount,
    int? extraCount,
    List<MislocatedFile>? mislocatedFiles,
    Set<String>? selectedMislocatedArmyNumbers,
    bool? isSyncing,
    bool? isScanning,
    bool? isPreparingScan,
    bool? isRemapping,
    bool? isOfflineMode,
    String? activeTab,
    String? errorMessage,
    String? successMessage,
    DateTime? lastSyncedAt,
  }) {
    return InventoryState(
      locations: locations ?? this.locations,
      selectedLocation: selectedLocation ?? this.selectedLocation,
      mappedFiles: mappedFiles ?? this.mappedFiles,
      totalMappedCount: totalMappedCount ?? this.totalMappedCount,
      verifiedCount: verifiedCount ?? this.verifiedCount,
      extraCount: extraCount ?? this.extraCount,
      mislocatedFiles: mislocatedFiles ?? this.mislocatedFiles,
      selectedMislocatedArmyNumbers: selectedMislocatedArmyNumbers ?? this.selectedMislocatedArmyNumbers,
      isSyncing: isSyncing ?? this.isSyncing,
      isScanning: isScanning ?? this.isScanning,
      isPreparingScan: isPreparingScan ?? this.isPreparingScan,
      isRemapping: isRemapping ?? this.isRemapping,
      isOfflineMode: isOfflineMode ?? this.isOfflineMode,
      activeTab: activeTab ?? this.activeTab,
      errorMessage: errorMessage,
      successMessage: successMessage,
      lastSyncedAt: lastSyncedAt ?? this.lastSyncedAt,
    );
  }
}
