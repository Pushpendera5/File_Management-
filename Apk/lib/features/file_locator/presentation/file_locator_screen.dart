import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/app_theme.dart';
import '../../../core/services/uhf_sdk_service.dart';
import '../../inventory/data/local_inventory_storage.dart';

enum _Proximity { far, mid, near, close, veryClose }

extension _ProximityExt on _Proximity {
  int get beepDurationMs => switch (this) {
        _Proximity.far => 80,
        _Proximity.mid => 60,
        _Proximity.near => 45,
        _Proximity.close => 30,
        _Proximity.veryClose => 20,
      };

  /// Beep gap: Stronger RSSI = Ultra Fast 20ms Rapid Geiger Tones.
  int get beepGapMs => switch (this) {
        _Proximity.far => 380,
        _Proximity.mid => 180,
        _Proximity.near => 85,
        _Proximity.close => 40,
        _Proximity.veryClose => 20,
      };

  /// Hardware volume 1-100.
  int get beepVolume => switch (this) {
        _Proximity.far => 40,
        _Proximity.mid => 65,
        _Proximity.near => 85,
        _Proximity.close => 95,
        _Proximity.veryClose => 100,
      };

  String get distanceText => switch (this) {
        _Proximity.far => '> 4.0 Meters (Far)',
        _Proximity.mid => '2.0 - 4.0 Meters',
        _Proximity.near => '0.8 - 2.0 Meters',
        _Proximity.close => '0.2 - 0.8 Meters (Very Close)',
        _Proximity.veryClose => '< 0.2 Meters (EXTREME PROXIMITY)',
      };

  double get percent => switch (this) {
        _Proximity.far => 0.15,
        _Proximity.mid => 0.35,
        _Proximity.near => 0.60,
        _Proximity.close => 0.85,
        _Proximity.veryClose => 1.0,
      };

  String get label => switch (this) {
        _Proximity.far => 'FAR',
        _Proximity.mid => 'CLOSER',
        _Proximity.near => 'NEARBY',
        _Proximity.close => 'VERY CLOSE',
        _Proximity.veryClose => 'FILE FOUND!',
      };

  Color get color => switch (this) {
        _Proximity.far => Colors.redAccent,
        _Proximity.mid => Colors.orangeAccent,
        _Proximity.near => Colors.amber.shade700,
        _Proximity.close => Colors.lightGreenAccent.shade700,
        _Proximity.veryClose => const Color(0xFF00E676),
      };
}

class FileLocatorScreen extends ConsumerStatefulWidget {
  const FileLocatorScreen({super.key});

  @override
  ConsumerState<FileLocatorScreen> createState() => _FileLocatorScreenState();
}

class _FileLocatorScreenState extends ConsumerState<FileLocatorScreen> {
  final _queryController = TextEditingController();
  String _targetArmyNumber = '';
  String _targetEpc = '';
  String _targetEpcDisplay = '';
  String _targetSrName = '';
  String _targetLocation = '';
  String _targetStatus = '';
  bool _isSearching = false;
  bool _isSeeking = false;
  _Proximity _proximity = _Proximity.far;
  int _readsCount = 0;
  int? _lastRssi;
  int _lastBeepEpochMs = 0;
  int _lastTargetHitEpochMs = 0;

  StreamSubscription<String>? _tagSub;
  Timer? _beepTimer;
  late final UhfSdkService _uhf;

  static String _compact(String v) =>
      v.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  @override
  void initState() {
    super.initState();
    _uhf = ref.read(uhfSdkServiceProvider);
    _tagSub = _uhf.tagStream.listen(_onTagReceived);
  }

  @override
  void dispose() {
    _tagSub?.cancel();
    _stopSeek();
    _queryController.dispose();
    super.dispose();
  }

  Future<void> _searchFile() async {
    final query = _queryController.text.trim();
    if (query.isEmpty) return;
    if (_isSearching) return;

    _stopSeek();
    setState(() => _isSearching = true);

    try {
      final result = await LocalInventoryStorage().findBestFileLocally(query);
      if (!mounted) return;

      if (result == null) {
        setState(() {
          _targetArmyNumber = '';
          _targetEpc = '';
          _targetEpcDisplay = '';
          _targetSrName = '';
          _targetLocation = '';
          _targetStatus = '';
          _isSearching = false;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Army number not found. Sync master data, then try again.'),
            backgroundColor: Colors.red,
          ),
        );
        return;
      }

      final epcRaw = (result['EPC'] ??
              result['epc'] ??
              result['RfidTagId'] ??
              result['rfidTagId'] ??
              result['EpcNumber'] ??
              result['epcNumber'] ??
              result['TagId'] ??
              result['tagId'] ??
              '')
          .toString()
          .trim();
      final epcCompact = _compact(epcRaw);

      setState(() {
        _targetArmyNumber = (result['ArmyNumber'] ?? result['armyNumber'] ?? '').toString();
        _targetEpc = epcCompact;
        _targetEpcDisplay = epcRaw.isNotEmpty ? epcRaw.toUpperCase() : (epcCompact.isNotEmpty ? epcCompact.toUpperCase() : '-');
        _targetSrName = (result['SRName'] ?? result['srName'] ?? '').toString();
        _targetLocation = (result['Location'] ?? result['location'] ?? '').toString();
        _targetStatus = (result['Status'] ?? result['status'] ?? 'Active').toString();
        _proximity = _Proximity.far;
        _readsCount = 0;
        _lastRssi = null;
        _isSearching = false;
      });

      if (epcCompact.isEmpty && _compact(_targetArmyNumber).isEmpty && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Record found, but both Tag/EPC and Army Number are empty.'),
            backgroundColor: Colors.orange,
          ),
        );
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isSearching = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Search failed: $e'), backgroundColor: Colors.red),
      );
    }
  }

  Future<void> _startSeek() async {
    if (_targetEpc.isEmpty && _compact(_targetArmyNumber).isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Search Army Number or EPC first'),
          backgroundColor: Colors.orange,
        ),
      );
      return;
    }

    setState(() {
      _isSeeking = true;
      _proximity = _Proximity.far;
      _readsCount = 0;
      _lastRssi = null;
      _lastTargetHitEpochMs = 0;
    });

    final filterTokens = <String>{
      _targetEpc,
      _compact(_targetArmyNumber),
    }.where((t) => t.isNotEmpty).toList(growable: false);

    await _uhf.clearTargetTagFilter();
    if (filterTokens.isNotEmpty) {
      await _uhf.setTargetTagFilter(filterTokens);
    }

    if (_tagSub == null) {
      _tagSub = _uhf.tagStream.listen(_onTagReceived);
    }
    await _uhf.startScan();

    _beepTimer?.cancel();
    _beepTimer = Timer.periodic(const Duration(milliseconds: 20), (_) => _tickProximityBeep());
  }

  void _stopSeek() {
    _beepTimer?.cancel();
    _beepTimer = null;
    _uhf.stopScan();
    unawaited(_uhf.clearTargetTagFilter());
    if (mounted) {
      setState(() {
        _isSeeking = false;
        _proximity = _Proximity.far;
      });
    }
  }

  bool _isTargetEpc(String rawScannedTag) {
    if (rawScannedTag.isEmpty) return false;
    final compactTag = _compact(rawScannedTag);
    if (compactTag.isEmpty) return false;

    final targetEpc = _targetEpc;
    final targetArmy = _compact(_targetArmyNumber);

    if (targetEpc.isNotEmpty && compactTag == targetEpc) return true;
    if (targetArmy.isNotEmpty && compactTag == targetArmy) return true;

    if (targetEpc.isNotEmpty && targetEpc.length >= 4) {
      if (compactTag.contains(targetEpc) || targetEpc.contains(compactTag)) return true;
    }
    if (targetArmy.isNotEmpty && targetArmy.length >= 4) {
      if (compactTag.contains(targetArmy) || targetArmy.contains(compactTag)) return true;
    }

    return false;
  }

  _Proximity _proximityFromRssi(int? rssi) {
    if (rssi == null) return _Proximity.veryClose;
    final val = rssi.abs();
    if (val == 0) return _Proximity.veryClose;

    // Handheld C72 RSSI range thresholds:
    if (val <= 62) return _Proximity.veryClose; // < 0.2m (FILE FOUND 100%)
    if (val <= 72) return _Proximity.close;     // 0.2m - 0.8m (85%)
    if (val <= 82) return _Proximity.near;      // 0.8m - 2.0m (60%)
    if (val <= 90) return _Proximity.mid;       // 2.0m - 4.0m (35%)
    return _Proximity.far;
  }

  void _onTagReceived(String rawTag) {
    if (rawTag == '__TRIGGER_KEY_DOWN__') {
      if (!_isSeeking && (_targetEpc.isNotEmpty || _compact(_targetArmyNumber).isNotEmpty)) {
        _startSeek();
      }
      return;
    }
    if (rawTag == '__TRIGGER_KEY_UP__') {
      return;
    }

    if (!_isSeeking) return;

    final pipeIdx = rawTag.indexOf('|');
    final epcRaw = pipeIdx > 0 ? rawTag.substring(0, pipeIdx) : rawTag;
    final epc = _compact(epcRaw);
    if (!_isTargetEpc(epc)) return;

    int? rssi;
    if (pipeIdx > 0) {
      final rssiPart = rawTag.substring(pipeIdx);
      final match = RegExp(r'RSSI=(-?\d+)', caseSensitive: false).firstMatch(rssiPart);
      if (match != null) rssi = int.tryParse(match.group(1)!);
    }

    final prox = _proximityFromRssi(rssi);
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    _lastTargetHitEpochMs = nowMs;
    _lastRssi = rssi;
    _readsCount++;

    if (mounted) {
      setState(() => _proximity = prox);
    }

    if ((nowMs - _lastBeepEpochMs) >= prox.beepGapMs) {
      _lastBeepEpochMs = nowMs;
      unawaited(_uhf.playLoudBeep(
        durationMs: prox.beepDurationMs,
        volume: prox.beepVolume,
      ));
      if (prox == _Proximity.veryClose || prox == _Proximity.close) {
        HapticFeedback.heavyImpact();
      } else if (prox == _Proximity.near) {
        HapticFeedback.selectionClick();
      }
    }
  }

  void _tickProximityBeep() {
    if (!_isSeeking || !mounted) return;

    final nowMs = DateTime.now().millisecondsSinceEpoch;
    if (_lastTargetHitEpochMs == 0 || (nowMs - _lastTargetHitEpochMs) > 1200) {
      if (_proximity != _Proximity.far) {
        setState(() => _proximity = _Proximity.far);
      }
      return;
    }

    final prox = _proximity;
    if ((nowMs - _lastBeepEpochMs) >= prox.beepGapMs) {
      _lastBeepEpochMs = nowMs;
      unawaited(_uhf.playLoudBeep(
        durationMs: prox.beepDurationMs,
        volume: prox.beepVolume,
      ));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('ASSET FOUND')),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            TextField(
              controller: _queryController,
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                labelText: 'Enter Army Number',
                hintText: 'e.g. AR-10705',
                prefixIcon: const Icon(Icons.search_rounded),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.arrow_forward_rounded),
                  onPressed: _searchFile,
                ),
              ),
              onSubmitted: (_) => _searchFile(),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _isSearching ? null : _searchFile,
                icon: _isSearching
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.find_in_page_rounded),
                label: Text(_isSearching ? 'SEARCHING…' : 'Find Target Tag / EPC'),
              ),
            ),
            const SizedBox(height: 12),

            if (_targetArmyNumber.isNotEmpty)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.gps_fixed_rounded, color: AppTheme.armyOlive),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              _targetArmyNumber,
                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                            decoration: BoxDecoration(
                              color: _targetEpc.isEmpty
                                  ? Colors.orange.withValues(alpha: 0.15)
                                  : Colors.green.withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              _targetEpc.isEmpty ? 'NO EPC' : 'EPC LOCKED',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                                color: _targetEpc.isEmpty ? Colors.orange.shade800 : Colors.green.shade800,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      _InfoRow(label: 'File / SR Name', value: _targetSrName.isEmpty ? '-' : _targetSrName),
                      _InfoRow(label: 'Location', value: _targetLocation.isEmpty ? '-' : _targetLocation),
                      _InfoRow(label: 'Status', value: _targetStatus.isEmpty ? '-' : _targetStatus),
                      const SizedBox(height: 6),
                      Text('Target EPC / Tag ID', style: TextStyle(fontSize: 11, color: Colors.grey.shade600)),
                      const SizedBox(height: 2),
                      SelectableText(
                        _targetEpcDisplay,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                          color: AppTheme.armyOlive,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

            const SizedBox(height: 12),

            Expanded(
              child: (_targetEpc.isEmpty && _targetArmyNumber.isEmpty)
                  ? const Center(
                      child: Text(
                        'Army number enter karein → Target EPC dikhega → Start Locate',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.grey),
                      ),
                    )
                  : Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        SizedBox(
                          width: 180,
                          height: 180,
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              SizedBox(
                                width: 180,
                                height: 180,
                                child: CircularProgressIndicator(
                                  value: _isSeeking ? _proximity.percent : 0,
                                  strokeWidth: 14,
                                  backgroundColor: Colors.grey.shade200,
                                  valueColor: AlwaysStoppedAnimation(_proximity.color),
                                ),
                              ),
                              Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    _isSeeking ? '${(_proximity.percent * 100).toInt()}%' : '--',
                                    style: TextStyle(
                                      fontSize: 36,
                                      fontWeight: FontWeight.w900,
                                      color: _proximity.color,
                                    ),
                                  ),
                                  Text(
                                    _isSeeking ? _proximity.label : 'READY',
                                    style: TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w700,
                                      color: _proximity.color,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),
                        // Prominent distance indicator banner
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                          decoration: BoxDecoration(
                            color: _isSeeking ? _proximity.color.withValues(alpha: 0.15) : Colors.grey.shade100,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: _isSeeking ? _proximity.color : Colors.grey.shade300,
                              width: 1.5,
                            ),
                          ),
                          child: Column(
                            children: [
                              Text(
                                _isSeeking ? 'DISTANCE: ${_proximity.distanceText}' : 'Distance: Ready to scan',
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w800,
                                  color: _isSeeking ? _proximity.color : Colors.grey.shade700,
                                ),
                              ),
                              if (_isSeeking)
                                Text(
                                  'RSSI: ${_lastRssi != null ? "$_lastRssi dBm" : "Searching..."}   Hits: $_readsCount',
                                  style: TextStyle(fontSize: 11, color: Colors.grey.shade800, fontWeight: FontWeight.w600),
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: List.generate(5, (i) {
                            final active = _isSeeking && i < (_proximity.percent * 5).ceil();
                            return Container(
                              width: 24,
                              height: 12 + (i * 8.0),
                              margin: const EdgeInsets.symmetric(horizontal: 3),
                              decoration: BoxDecoration(
                                color: active ? _proximity.color : Colors.grey.shade300,
                                borderRadius: BorderRadius.circular(4),
                              ),
                            );
                          }),
                        ),
                      ],
                    ),
            ),

            if (_targetArmyNumber.isNotEmpty || _targetEpc.isNotEmpty)
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  icon: Icon(_isSeeking ? Icons.stop_rounded : Icons.radar_rounded),
                  label: Text(_isSeeking ? 'STOP LOCATE' : 'START LOCATE MODE'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _isSeeking ? Colors.red.shade700 : AppTheme.armyOlive,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: _isSeeking ? _stopSeek : _startSeek,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;

  const _InfoRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 110,
            child: Text(
              label,
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}
