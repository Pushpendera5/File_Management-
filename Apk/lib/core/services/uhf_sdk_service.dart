import 'dart:async';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final uhfSdkServiceProvider = Provider<UhfSdkService>((ref) {
  return UhfSdkService();
});

class UhfSdkService {
  static const MethodChannel _methodChannel = MethodChannel('com.filetrack.mobile/uhf');
  static const EventChannel _eventChannel = EventChannel('com.filetrack.mobile/uhf_tags');

  StreamSubscription? _tagSubscription;
  Future<bool>? _initialization;
  bool _isInitialized = false;

  Future<bool> initSdk() async {
    if (_isInitialized) return true;
    final pending = _initialization;
    if (pending != null) return pending;

    _initialization = _initialize();
    final initialized = await _initialization!;
    if (!initialized) _initialization = null;
    return initialized;
  }

  Future<bool> _initialize() async {
    try {
      final bool success = await _methodChannel.invokeMethod('initSdk');
      if (success) {
        _isInitialized = true;
        await setPower(30); // Enforce Maximum 30 dBm Power
      }
      return success;
    } catch (_) {
      return false;
    }
  }

  Future<bool> setPower(int powerDbm) async {
    try {
      final bool success = await _methodChannel.invokeMethod('setPower', {
        'power': powerDbm,
      });
      return success;
    } catch (_) {
      return false;
    }
  }

  Future<bool> startScan() async {
    try {
      if (!await initSdk()) return false;
      await setPower(30); // Enforce Maximum 30 dBm Power before starting scan
      final bool success = await _methodChannel.invokeMethod('startScan');
      return success;
    } catch (_) {
      return false;
    }
  }

  Future<bool> stopScan() async {
    try {
      final bool success = await _methodChannel.invokeMethod('stopScan');
      return success;
    } catch (_) {
      return false;
    }
  }

  Future<bool> playLoudBeep({int durationMs = 120, int volume = 100}) async {
    try {
      final boundedDuration = durationMs < 30 ? 30 : (durationMs > 400 ? 400 : durationMs);
      final boundedVolume = volume < 1 ? 1 : (volume > 100 ? 100 : volume);
      final bool success = await _methodChannel.invokeMethod('beepLoud', {
        'durationMs': boundedDuration,
        'volume': boundedVolume,
      });
      return success;
    } catch (_) {
      return false;
    }
  }

  Future<bool> setTargetTagFilter(List<String> tokens) async {
    try {
      final normalized = tokens
          .map(_compactTagToken)
          .where((token) => token.isNotEmpty)
          .toSet()
          .toList(growable: false);
      final bool success = await _methodChannel.invokeMethod('setTargetTagFilter', {
        'tokens': normalized,
      });
      return success;
    } catch (_) {
      return false;
    }
  }

  Future<bool> clearTargetTagFilter() async {
    try {
      final bool success = await _methodChannel.invokeMethod('clearTargetTagFilter');
      return success;
    } catch (_) {
      return false;
    }
  }

  Stream<String> get tagStream {
    return _eventChannel.receiveBroadcastStream().map((event) => event.toString());
  }

  Future<void> freeSdk() async {
    try {
      await _methodChannel.invokeMethod('freeSdk');
      _tagSubscription?.cancel();
      _initialization = null;
      _isInitialized = false;
    } catch (_) {}
  }
}

String _compactTagToken(String value) =>
    value.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
