import 'package:sqflite/sqflite.dart';
import 'package:flutter/foundation.dart';
import '../../../core/database/database_service.dart';
import '../domain/inventory_models.dart';

class LocalInventoryStorage {
  static final LocalInventoryStorage _instance = LocalInventoryStorage._internal();
  factory LocalInventoryStorage() => _instance;
  LocalInventoryStorage._internal();

  final DatabaseService _dbService = DatabaseService();

  /// Public getter for direct SQL access (Reports screen)
  Future<Database> get database => _dbService.database;

  static String compact(String val) =>
      val.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');

  // ── Locations Master ──────────────────────────────────────────────────────
  Future<void> saveLocations(List<LocationItem> locations) async {
    try {
      final db = await _dbService.database;
      await db.transaction((txn) async {
        await txn.delete('locations');
        final batch = txn.batch();
        for (final loc in locations) {
          final code = loc.locationCode.trim().isNotEmpty
              ? loc.locationCode.trim()
              : loc.locationName.trim();
          if (code.isEmpty) continue;
          batch.insert(
            'locations',
            {
              'location_code': code,
              'location_name': loc.locationName.trim().isNotEmpty ? loc.locationName.trim() : code,
              'department': loc.department.trim().isNotEmpty ? loc.department.trim() : 'General',
            },
            conflictAlgorithm: ConflictAlgorithm.replace,
          );
        }
        await batch.commit(noResult: true);
      });
    } catch (_) {}
  }

  Future<List<LocationItem>> loadLocations() async {
    try {
      final db = await _dbService.database;
      final rows = await db.query('locations', orderBy: 'location_name ASC');
      return rows
          .map((j) => LocationItem.fromJson({
                'LocationCode': j['location_code'],
                'LocationName': j['location_name'],
                'Department': j['department'],
              }))
          .toList();
    } catch (_) {
      return [];
    }
  }

  // ── Chunked Upsert for 500k Catalog (memory-safe, index-first) ──────────
  Future<int> saveSystemCatalog(List<Map<String, dynamic>> rawFiles, {bool clearBeforeInsert = true}) async {
    if (rawFiles.isEmpty) return 0;

    final normalizedRows = <_InventoryItemRow>[];
    for (final raw in rawFiles) {
      final row = _normalizeRow(raw);
      normalizedRows.add(row);
    }

    if (normalizedRows.isEmpty) {
      return 0;
    }

    try {
      final db = await _dbService.database;
      await db.transaction((txn) async {
        if (clearBeforeInsert) {
          await txn.delete('inventory_items');
        }

        const chunkSize = 1200;
        for (var offset = 0; offset < normalizedRows.length; offset += chunkSize) {
          final end = (offset + chunkSize > normalizedRows.length)
              ? normalizedRows.length
              : offset + chunkSize;
          final chunk = normalizedRows.sublist(offset, end);

          final batch = txn.batch();
          for (final row in chunk) {
            batch.insert('inventory_items', row.toDbMap());
          }

          await batch.commit(noResult: true);
        }
      });

      await saveLastSyncTime('MASTER', DateTime.now());
      return normalizedRows.length;
    } catch (error) {
      // Surface real cause to Sync UI instead of silent 0.
      throw StateError('SQLite catalog save error: $error');
    }
  }

  /// Build locations list from already-synced inventory rows (offline-safe).
  Future<List<LocationItem>> deriveLocationsFromInventory() async {
    try {
      final db = await _dbService.database;
      final rows = await db.rawQuery('''
        SELECT DISTINCT Location, LocationKey
        FROM inventory_items
        WHERE Location IS NOT NULL AND TRIM(Location) <> ''
        ORDER BY Location ASC
      ''');

      final byKey = <String, LocationItem>{};
      for (final row in rows) {
        final location = (row['Location'] ?? '').toString().trim();
        final key = (row['LocationKey'] ?? '').toString().trim();
        if (location.isEmpty && key.isEmpty) continue;
        final code = key.isNotEmpty ? key : compact(location);
        final item = LocationItem(
          locationCode: location,
          locationName: location,
          department: 'General',
        );
        byKey.putIfAbsent(code, () => item);
      }
      return byKey.values.toList();
    } catch (_) {
      return const [];
    }
  }

  // ── Fast COUNT for location (no row materialization = no UI delay) ────────
  Future<int> countLocationFiles(String locCode, {String? locationName}) async {
    try {
      final db = await _dbService.database;
      final code = compact(locCode);
      final name = compact(locationName ?? '');
      final primaryKey = code.isNotEmpty ? code : name;
      if (primaryKey.isEmpty) return 0;

      Future<int> countFor(String key) async {
        final rows = await db.rawQuery(
          'SELECT COUNT(*) AS c FROM inventory_items WHERE LocationKey = ?',
          [key],
        );
        if (rows.isEmpty) return 0;
        return int.tryParse('${rows.first['c'] ?? 0}') ?? 0;
      }

      var count = await countFor(primaryKey);
      if (count == 0 && code.isNotEmpty && name.isNotEmpty && code != name) {
        count = await countFor(name);
      }
      return count;
    } catch (_) {
      return 0;
    }
  }

  // ── Query Selected Location ONLY from SQLite (Indexed Lookup) ─────────────
  Future<List<MappedFile>> loadLocationFiles(String locCode, {String? locationName}) async {
    try {
      final db = await _dbService.database;
      final code = compact(locCode);
      final name = compact(locationName ?? '');

      final primaryKey = code.isNotEmpty ? code : name;
      if (primaryKey.isEmpty) return [];

      var rows = await db.query(
        'inventory_items',
        columns: ['ArmyNumber', 'EPC', 'SRName', 'Location', 'Status'],
        where: 'LocationKey = ?',
        whereArgs: [primaryKey],
      );

      // Fallback for environments where selected location key may come as name.
      if (rows.isEmpty && code.isNotEmpty && name.isNotEmpty && code != name) {
        rows = await db.query(
          'inventory_items',
          columns: ['ArmyNumber', 'EPC', 'SRName', 'Location', 'Status'],
          where: 'LocationKey = ?',
          whereArgs: [name],
        );
      }

      final mappedRows = rows
          .map((j) => Map<String, Object?>.from(j))
          .toList(growable: false);

      if (mappedRows.length > 800) {
        return compute(_rowsToMappedFiles, mappedRows);
      }

      return _rowsToMappedFiles(mappedRows);
    } catch (_) {
      return [];
    }
  }

  // ── Search SQLite by Army Number (primary) or EPC ────────────────────────
  Future<Map<String, dynamic>?> findBestFileLocally(String query) async {
    try {
      final db = await _dbService.database;
      final cleanQuery = query.trim();
      final key = compact(cleanQuery);
      if (cleanQuery.isEmpty) return null;

      Map<String, dynamic>? mapOrNull(List<Map<String, Object?>> rows) {
        if (rows.isEmpty) return null;
        return _toMap(rows.first);
      }

      // 1) Exact ArmyKey (normalized army number) — fastest path for Asset Found.
      if (key.isNotEmpty) {
        final byArmyKey = await db.query(
          'inventory_items',
          where: 'ArmyKey = ?',
          whereArgs: [key],
          limit: 1,
        );
        final hit = mapOrNull(byArmyKey);
        if (hit != null) return hit;
      }

      // 2) Exact ArmyNumber (case-insensitive).
      final byArmyNoCase = await db.rawQuery(
        'SELECT * FROM inventory_items WHERE ArmyNumber = ? COLLATE NOCASE LIMIT 1',
        [cleanQuery],
      );
      final hitArmy = mapOrNull(byArmyNoCase);
      if (hitArmy != null) return hitArmy;

      // 3) Compact compare when ArmyKey was empty / old sync rows.
      if (key.isNotEmpty) {
        final byCompact = await db.rawQuery(
          '''
          SELECT * FROM inventory_items
          WHERE lower(replace(replace(replace(ArmyNumber,'-',''),' ',''),'/','')) = ?
             OR lower(replace(replace(replace(ifnull(EPC,''),'-',''),' ',''),'/','')) = ?
          LIMIT 1
          ''',
          [key, key],
        );
        final hitCompact = mapOrNull(byCompact);
        if (hitCompact != null) return hitCompact;
      }

      // 4) Exact EPC (compact stored value).
      if (key.isNotEmpty) {
        final epcRows = await db.query(
          'inventory_items',
          where: 'EPC = ?',
          whereArgs: [key],
          limit: 1,
        );
        final hitEpc = mapOrNull(epcRows);
        if (hitEpc != null) return hitEpc;
      }

      // 5) Prefix / contains fallback (user typed partial army number).
      if (cleanQuery.length >= 3) {
        final likeRaw = '%$cleanQuery%';
        final likeKey = key.isNotEmpty ? '$key%' : likeRaw;
        final fuzzy = await db.rawQuery(
          '''
          SELECT * FROM inventory_items
          WHERE ArmyNumber LIKE ? COLLATE NOCASE
             OR ArmyKey LIKE ?
             OR EPC LIKE ?
          ORDER BY
            CASE
              WHEN ArmyNumber = ? COLLATE NOCASE THEN 0
              WHEN ArmyKey = ? THEN 1
              WHEN ArmyNumber LIKE ? COLLATE NOCASE THEN 2
              ELSE 3
            END
          LIMIT 1
          ''',
          [likeRaw, likeKey, likeKey, cleanQuery, key, '$cleanQuery%'],
        );
        final hitFuzzy = mapOrNull(fuzzy);
        if (hitFuzzy != null) return hitFuzzy;
      }

      return null;
    } catch (_) {
      return null;
    }
  }

  // ── Find Mislocated File (Belongs to Another Location) ────────────────────
  Future<Map<String, dynamic>?> findMislocatedByToken({
    required String normalizedToken,
    required String currentLocationCode,
  }) async {
    try {
      final db = await _dbService.database;
      final token = compact(normalizedToken);
      final currentLoc = compact(currentLocationCode);
      if (token.isEmpty) return null;

      final rows = await db.query(
        'inventory_items',
        where: '(EPC = ? OR ArmyKey = ?) AND LocationKey != ?',
        whereArgs: [token, token, currentLoc],
        limit: 1,
      );

      if (rows.isEmpty) {
        final rawArmy = normalizedToken.trim();
        if (rawArmy.isEmpty) return null;
        final rawRows = await db.query(
          'inventory_items',
          where: 'ArmyNumber = ? AND LocationKey != ?',
          whereArgs: [rawArmy, currentLoc],
          limit: 1,
        );
        if (rawRows.isEmpty) return null;
        return _toMap(rawRows.first);
      }

      return _toMap(rows.first);
    } catch (_) {
      return null;
    }
  }

  // ── Remap Location in SQLite ─────────────────────────────────────────────
  Future<bool> remapFileLocationByToken({
    required String scannedToken,
    required String targetLocationCode,
    required String targetLocationName,
  }) async {
    try {
      final db = await _dbService.database;
      final token = compact(scannedToken);
      final rawToken = scannedToken.trim();
      final targetLoc = targetLocationCode.isNotEmpty ? targetLocationCode : targetLocationName;
      final targetLocKey = compact(targetLoc);

      final affected = await db.update(
        'inventory_items',
        {
          'Location': targetLoc,
          'LocationKey': targetLocKey,
          'LastUpdated': DateTime.now().toIso8601String(),
        },
        where: 'EPC = ? OR ArmyKey = ? OR ArmyNumber = ?',
        whereArgs: [token, token, rawToken],
      );
      return affected > 0;
    } catch (_) {
      return false;
    }
  }

  // ── Log Local Activity for Offline Reports ───────────────────────────────
  Future<void> logActivity({
    required String activityType,
    required String armyNumber,
    required String epc,
    required String srName,
    required String location,
    required String status,
  }) async {
    try {
      final db = await _dbService.database;
      await db.insert('activity_logs', {
        'activity_type': activityType,
        'army_number': armyNumber,
        'epc': epc,
        'sr_name': srName,
        'location': location,
        'status': status,
        'timestamp': DateTime.now().toIso8601String(),
      });
    } catch (_) {}
  }

  Future<List<ActivityLog>> getActivityLogs({String? filterDate, String? search}) async {
    try {
      final db = await _dbService.database;
      var whereClauses = <String>[];
      var args = <dynamic>[];

      if (filterDate != null && filterDate.isNotEmpty) {
        whereClauses.add('timestamp LIKE ?');
        args.add('$filterDate%');
      }

      if (search != null && search.trim().isNotEmpty) {
        final query = '%${search.trim()}%';
        whereClauses.add('(army_number LIKE ? OR sr_name LIKE ? OR location LIKE ? OR status LIKE ?)');
        args.addAll([query, query, query, query]);
      }

      final rows = await db.query(
        'activity_logs',
        where: whereClauses.isNotEmpty ? whereClauses.join(' AND ') : null,
        whereArgs: args.isNotEmpty ? args : null,
        orderBy: 'timestamp DESC',
        limit: 1000,
      );

      return rows.map((r) => ActivityLog.fromMap(r)).toList();
    } catch (_) {
      return [];
    }
  }

  /// Raw Map output for Reports screen (avoids model dependency)
  Future<List<Map<String, dynamic>>> getRecentLogs({int limit = 500}) async {
    try {
      final db = await _dbService.database;
      return await db.query(
        'activity_logs',
        orderBy: 'timestamp DESC',
        limit: limit,
      );
    } catch (_) {
      return [];
    }
  }

  // ── Sync Timestamp Tracking ──────────────────────────────────────────────
  Future<void> saveLastSyncTime(String key, DateTime time) async {
    try {
      final db = await _dbService.database;
      await db.insert(
        'sync_meta',
        {
          'key': key,
          'value': time.toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    } catch (_) {}
  }

  Future<DateTime?> getLastSyncTime(String key) async {
    try {
      final db = await _dbService.database;
      final rows = await db.query(
        'sync_meta',
        columns: ['value'],
        where: 'key = ?',
        whereArgs: [key],
        limit: 1,
      );
      if (rows.isEmpty) return null;
      return DateTime.tryParse(rows.first['value'].toString());
    } catch (_) {
      return null;
    }
  }

  Map<String, dynamic> _toMap(Map<String, dynamic> row) {
    return {
      'ArmyNumber': row['ArmyNumber'],
      'armyNumber': row['ArmyNumber'],
      'RfidTagId': row['EPC'],
      'rfidTagId': row['EPC'],
      'TagId': row['EPC'],
      'tagId': row['EPC'],
      'EPC': row['EPC'],
      'epc': row['EPC'],
      'SRName': row['SRName'],
      'srName': row['SRName'],
      'FileTitle': row['SRName'],
      'fileTitle': row['SRName'],
      'Subject': row['SRName'],
      'subject': row['SRName'],
      'Location': row['Location'],
      'location': row['Location'],
      'LocationCode': row['Location'],
      'locationCode': row['Location'],
      'LocationName': row['Location'],
      'locationName': row['Location'],
      'Status': row['Status'],
      'status': row['Status'],
      'LastUpdated': row['LastUpdated'],
    };
  }

  /// Map API/MSSQL file row → SQLite. Universal matching, zero dropped records.
  static _InventoryItemRow _normalizeRow(Map<String, dynamic> json) {
    String findValue(List<String> candidates) {
      for (final candidate in candidates) {
        final cleanCand = candidate.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
        for (final key in json.keys) {
          final cleanKey =
              key.toString().trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
          if (cleanKey != cleanCand) continue;
          final val = json[key];
          if (val == null) continue;
          final str = val.toString().trim();
          if (str.isNotEmpty && str.toLowerCase() != 'null') return str;
        }
      }
      return '';
    }

    var armyNumber = findValue(const [
      'ArmyNumber', 'armyNumber', 'ArmyNo', 'armyNo',
      'FileNumber', 'fileNumber', 'FileNo', 'fileNo',
      'Id', 'id', 'FileId', 'fileId'
    ]);

    if (armyNumber.isEmpty) {
      armyNumber = findValue(const [
        'RfidTagId', 'rfidTagId', 'EpcNumber', 'epcNumber', 'TagId', 'tagId', 'EPC', 'epc'
      ]);
    }

    if (armyNumber.isEmpty) {
      armyNumber = findValue(const [
        'SrName', 'srName', 'SRName', 'FileName', 'fileName', 'FileTitle', 'fileTitle', 'Subject', 'subject'
      ]);
    }

    if (armyNumber.isEmpty) {
      armyNumber = 'REC-${json.hashCode.abs()}';
    }

    final epc = compact(findValue(const ['RfidTagId', 'rfidTagId', 'EPC', 'epc', 'TagId', 'tagId', 'EpcNumber', 'epcNumber', 'Tag', 'tag']));
    final srName = findValue(const ['SrName', 'srName', 'SRName', 'FileName', 'fileName', 'FileTitle', 'fileTitle', 'Subject', 'subject', 'Description', 'description']);
    final location = findValue(const ['Location', 'location', 'LocationName', 'locationName', 'LocationCode', 'locationCode', 'LocCode', 'locCode', 'Room', 'room']);
    final status = findValue(const ['Status', 'status', 'State', 'state']);
    final lastUpdated = findValue(const ['LastUpdated', 'lastUpdated', 'UpdatedAt', 'updatedAt', 'CreatedOn', 'createdOn', 'CreatedAt', 'createdAt', 'Date', 'date']);

    final resolvedLocation = location.isNotEmpty ? location : 'UNASSIGNED';

    return _InventoryItemRow(
      armyNumber: armyNumber,
      armyKey: compact(armyNumber),
      epc: epc,
      srName: srName.isNotEmpty ? srName : '-',
      location: resolvedLocation,
      locationKey: compact(resolvedLocation),
      status: status.isEmpty ? 'Active' : status,
      lastUpdated: lastUpdated.isNotEmpty ? lastUpdated : DateTime.now().toIso8601String(),
    );
  }
}

class _InventoryItemRow {
  final String armyNumber;
  final String armyKey;
  final String epc;
  final String srName;
  final String location;
  final String locationKey;
  final String status;
  final String lastUpdated;

  const _InventoryItemRow({
    required this.armyNumber,
    required this.armyKey,
    required this.epc,
    required this.srName,
    required this.location,
    required this.locationKey,
    required this.status,
    required this.lastUpdated,
  });

  String get identity {
    if (armyKey.isNotEmpty) return 'army:$armyKey';
    if (armyNumber.isNotEmpty) return 'num:$armyNumber';
    if (epc.isNotEmpty) return 'epc:$epc';
    return 'row:${hashCode.abs()}';
  }

  Map<String, Object?> toDbMap() {
    return {
      'ArmyNumber': armyNumber,
      'ArmyKey': armyKey,
      'EPC': epc,
      'SRName': srName,
      'Location': location,
      'LocationKey': locationKey,
      'Status': status,
      'LastUpdated': lastUpdated,
    };
  }
}

List<MappedFile> _rowsToMappedFiles(List<Map<String, Object?>> rows) {
  return rows
      .map((j) => MappedFile(
            armyNumber: (j['ArmyNumber'] ?? '').toString(),
            fileTitle: (j['SRName'] ?? '').toString(),
            subject: '',
            department: '',
            rack: '',
            shelf: '',
            status: (j['Status'] ?? 'Active').toString(),
            tagId: (j['EPC'] ?? '').toString(),
            locationCode: (j['Location'] ?? '').toString(),
          ))
      .toList(growable: false);
}
