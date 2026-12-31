import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_theme.dart';
import '../../../core/widgets/tactical_data_table.dart';
import '../../inventory/data/excel_export_service.dart';
import '../../inventory/data/local_inventory_storage.dart';
import '../../inventory/domain/inventory_models.dart';

class ReportsScreen extends ConsumerStatefulWidget {
  const ReportsScreen({super.key});

  @override
  ConsumerState<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends ConsumerState<ReportsScreen> {
  final _searchController = TextEditingController();
  String _selectedDateFilter = 'All';
  DateTimeRange? _customRange;
  List<ActivityLog> _logs = [];
  List<ActivityLog> _filteredLogs = [];
  bool _isLoading = true;
  Timer? _searchDebounce;

  final _dateFilters = const ['All', 'Today', 'Yesterday', 'Last 7 Days', 'Last 30 Days', 'Custom'];

  @override
  void initState() {
    super.initState();
    _loadLogs();
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadLogs() async {
    setState(() => _isLoading = true);
    try {
      final logs = await LocalInventoryStorage().getActivityLogs();
      setState(() {
        _logs = logs;
        _isLoading = false;
      });
      _applyFilters();
    } catch (e) {
      setState(() => _isLoading = false);
    }
  }

  void _applyFilters() {
    final searchTerm = _searchController.text.trim().toLowerCase();
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);

    DateTime? fromDate;
    DateTime? toDate;

    switch (_selectedDateFilter) {
      case 'Today':
        fromDate = today;
        toDate = today.add(const Duration(days: 1));
        break;
      case 'Yesterday':
        fromDate = today.subtract(const Duration(days: 1));
        toDate = today;
        break;
      case 'Last 7 Days':
        fromDate = today.subtract(const Duration(days: 7));
        toDate = today.add(const Duration(days: 1));
        break;
      case 'Last 30 Days':
        fromDate = today.subtract(const Duration(days: 30));
        toDate = today.add(const Duration(days: 1));
        break;
      case 'Custom':
        if (_customRange != null) {
          fromDate = _customRange!.start;
          toDate = _customRange!.end.add(const Duration(days: 1));
        }
        break;
    }

    var filtered = _logs;

    if (fromDate != null && toDate != null) {
      filtered = filtered.where((log) {
        final ts = DateTime.tryParse(log.timestamp);
        if (ts == null) return false;
        return ts.isAfter(fromDate!) && ts.isBefore(toDate!);
      }).toList();
    }

    if (searchTerm.isNotEmpty) {
      filtered = filtered.where((log) {
        return log.armyNumber.toLowerCase().contains(searchTerm) ||
            log.srName.toLowerCase().contains(searchTerm) ||
            log.location.toLowerCase().contains(searchTerm) ||
            log.status.toLowerCase().contains(searchTerm) ||
            log.activityType.toLowerCase().contains(searchTerm);
      }).toList();
    }

    setState(() => _filteredLogs = filtered);
  }

  Future<void> _pickCustomDateRange() async {
    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2024),
      lastDate: DateTime.now().add(const Duration(days: 1)),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: Theme.of(context).colorScheme.copyWith(primary: AppTheme.armyOlive),
          ),
          child: child!,
        );
      },
    );

    if (picked != null) {
      setState(() {
        _customRange = picked;
        _selectedDateFilter = 'Custom';
      });
      _applyFilters();
    }
  }

  Future<void> _exportExcel() async {
    final rows = _filteredLogs.map((l) => [
      l.activityType,
      l.armyNumber,
      l.epc,
      l.srName,
      l.location,
      l.status,
      l.timestamp,
    ]).toList();

    final file = await ExcelExportService.generateCustomReport(
      moduleName: 'Activity_Report',
      headers: ['ACTIVITY', 'ARMY NUMBER', 'EPC', 'SR NAME', 'LOCATION', 'STATUS', 'TIMESTAMP'],
      rows: rows,
    );

    if (file != null && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            file.path.contains('/Download')
                ? ' Report saved in Downloads: ${file.path.split('/').last}'
                : ' Report exported: ${file.path}',
          ),
          backgroundColor: AppTheme.armyOlive,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final tableRows = _filteredLogs.map((log) {
      final timeStr = log.timestamp.length >= 16 ? log.timestamp.substring(0, 16) : log.timestamp;
      final army = log.armyNumber.isNotEmpty ? log.armyNumber : '-';
      final epc = log.epc.isNotEmpty ? log.epc : '-';
      final loc = log.location.isNotEmpty ? log.location : '-';

      return [
        Text(timeStr, style: const TextStyle(fontSize: 10, color: Colors.white70)),
        Text(log.activityType, style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Color(0xFFD4AF37))),
        Text(army, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.white)),
        Text(epc, style: const TextStyle(fontSize: 10, fontFamily: 'monospace', color: Colors.white70)),
        Text(loc, style: const TextStyle(fontSize: 10, color: Colors.white)),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          decoration: BoxDecoration(
            color: Colors.green.withValues(alpha: 0.2),
            borderRadius: BorderRadius.circular(4),
          ),
          child: Text(log.status, style: const TextStyle(fontSize: 9, fontWeight: FontWeight.bold, color: Colors.greenAccent)),
        ),
      ];
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('REPORTS & LOGS'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh_rounded), onPressed: _loadLogs),
          IconButton(icon: const Icon(Icons.file_download_rounded), onPressed: _exportExcel, tooltip: 'Export Excel'),
        ],
      ),
      body: Column(
        children: [
          // Smart Search Bar
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
            child: TextField(
              controller: _searchController,
              decoration: InputDecoration(
                labelText: 'Smart Search',
                hintText: 'Army Number, SR Name, Location, Status…',
                prefixIcon: const Icon(Icons.search_rounded, color: AppTheme.armyOlive),
                suffixIcon: _searchController.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear_rounded, size: 18),
                        onPressed: () {
                          _searchController.clear();
                          _applyFilters();
                        },
                      )
                    : null,
                contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              ),
              onChanged: (_) {
                _searchDebounce?.cancel();
                _searchDebounce = Timer(const Duration(milliseconds: 300), _applyFilters);
              },
            ),
          ),

          // Date Filter Chips
          SizedBox(
            height: 42,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              children: _dateFilters.map((label) {
                final isActive = label == _selectedDateFilter;
                return Padding(
                  padding: const EdgeInsets.only(right: 6),
                  child: GestureDetector(
                    onTap: () {
                      if (label == 'Custom') {
                        _pickCustomDateRange();
                      } else {
                        setState(() => _selectedDateFilter = label);
                        _applyFilters();
                      }
                    },
                    child: Chip(
                      label: Text(
                        label == 'Custom' && _customRange != null
                            ? '${_customRange!.start.day}/${_customRange!.start.month} - ${_customRange!.end.day}/${_customRange!.end.month}'
                            : label,
                        style: TextStyle(fontSize: 11, color: isActive ? Colors.white : AppTheme.armyOlive),
                      ),
                      backgroundColor: isActive ? AppTheme.armyOlive : AppTheme.armyOlive.withValues(alpha: 0.08),
                      padding: EdgeInsets.zero,
                      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      visualDensity: VisualDensity.compact,
                    ),
                  ),
                );
              }).toList(),
            ),
          ),

          // Count Badge
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('${_filteredLogs.length} records matching filter', style: TextStyle(fontSize: 11, color: Colors.grey.shade600, fontWeight: FontWeight.bold)),
                Text('Total: ${_logs.length}', style: TextStyle(fontSize: 11, color: Colors.grey.shade500)),
              ],
            ),
          ),

          // Paginated Tactical Data Table (10 rows per page)
          Expanded(
            child: _isLoading
                ? const Center(child: CircularProgressIndicator(color: AppTheme.armyOlive))
                : Padding(
                    padding: const EdgeInsets.all(12),
                    child: TacticalDataTable(
                      columns: const ['TIME', 'ACTIVITY', 'ARMY NUMBER', 'TAG / EPC', 'LOCATION', 'STATUS'],
                      rows: tableRows,
                      itemsPerPage: 6,
                      emptyText: 'No activity logs found for selected filter.',
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
