import 'package:path_provider/path_provider.dart';
import 'package:sqflite/sqflite.dart';

class DatabaseService {
  static final DatabaseService _instance = DatabaseService._internal();
  factory DatabaseService() => _instance;
  DatabaseService._internal();

  static const String _dbName = 'army_rfid_enterprise.db';
  static const int _dbVersion = 5;
  Database? _db;

  static String _compactKey(String value) {
    return value.trim().toLowerCase().replaceAll(RegExp(r'[^a-z0-9]'), '');
  }

  /// Handheld-safe PRAGMA runner (C72 / vendor SQLite often needs rawQuery).
  static Future<void> _safePragma(Database db, String sql) async {
    try {
      await db.rawQuery(sql);
      return;
    } catch (_) {}

    try {
      await db.execute(sql);
    } catch (_) {
      // Ignore — default journal/sync mode is acceptable for inventory cache.
    }
  }

  Future<void> _ensureColumn(
    Database db,
    String table,
    String column,
    String definition,
  ) async {
    final cols = await db.rawQuery('PRAGMA table_info($table)');
    final exists = cols.any((c) => (c['name'] ?? '').toString() == column);
    if (!exists) {
      await db.execute('ALTER TABLE $table ADD COLUMN $column $definition');
    }
  }

  Future<void> _backfillInventoryKeysAndStatus(Database db) async {
    while (true) {
      final rows = await db.query(
        'inventory_items',
        columns: const ['id', 'ArmyNumber', 'Location', 'Status'],
        where:
            'ArmyKey IS NULL OR ArmyKey = "" OR '
            'LocationKey IS NULL OR LocationKey = "" OR '
            'Status IS NULL OR Status = ""',
        limit: 2000,
      );

      if (rows.isEmpty) break;

      await db.transaction((txn) async {
        final batch = txn.batch();
        for (final row in rows) {
          final id = row['id'];
          final army = (row['ArmyNumber'] ?? '').toString();
          final location = (row['Location'] ?? '').toString();
          final status = (row['Status'] ?? '').toString().trim();

          batch.update(
            'inventory_items',
            {
              'ArmyKey': _compactKey(army),
              'LocationKey': _compactKey(location),
              'Status': status.isEmpty ? 'Active' : status,
            },
            where: 'id = ?',
            whereArgs: [id],
          );
        }
        await batch.commit(noResult: true);
      });
    }
  }

  Future<Database> get database async {
    if (_db != null && _db!.isOpen) return _db!;
    _db = await _initDatabase();
    return _db!;
  }

  Future<Database> _initDatabase() async {
    final dir = await getApplicationDocumentsDirectory();
    final path = '${dir.path}/$_dbName';

    return await openDatabase(
      path,
      version: _dbVersion,
      onConfigure: (db) async {
        // Some handheld Android SQLite wrappers reject PRAGMA via execute()
        // ("Queries can be performed using query/rawQuery only"). Prefer rawQuery
        // for PRAGMAs that return a row, and never block DB open/sync on failure.
        await _safePragma(db, 'PRAGMA journal_mode = WAL');
        await _safePragma(db, 'PRAGMA synchronous = NORMAL');
      },
      onCreate: (db, version) async {
        // Table 1: Inventory items (Master Catalog - 500,000+ Records Capacity)
        await db.execute('''
          CREATE TABLE inventory_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ArmyNumber TEXT NOT NULL,
            EPC TEXT NOT NULL,
            SRName TEXT NOT NULL,
            Location TEXT NOT NULL,
            LocationKey TEXT NOT NULL,
            ArmyKey TEXT NOT NULL,
            Status TEXT NOT NULL,
            LastUpdated TEXT NOT NULL
          )
        ''');

        // Table 2: Locations Master
        await db.execute('''
          CREATE TABLE locations (
            location_code TEXT PRIMARY KEY,
            location_name TEXT NOT NULL,
            department TEXT NOT NULL
          )
        ''');

        // Table 3: Sync Metadata
        await db.execute('''
          CREATE TABLE sync_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          )
        ''');

        // Table 4: Local Activity Logs (for Offline Reports)
        await db.execute('''
          CREATE TABLE activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            activity_type TEXT NOT NULL,
            army_number TEXT NOT NULL,
            epc TEXT NOT NULL,
            sr_name TEXT NOT NULL,
            location TEXT NOT NULL,
            status TEXT NOT NULL,
            timestamp TEXT NOT NULL
          )
        ''');

        // High-performance indexes for exact lookups at scale.
        await db.execute('CREATE INDEX idx_epc ON inventory_items(EPC)');
        await db.execute('CREATE INDEX idx_army ON inventory_items(ArmyNumber)');
        await db.execute('CREATE INDEX idx_location ON inventory_items(Location)');
        await db.execute('CREATE INDEX idx_army_key ON inventory_items(ArmyKey)');
        await db.execute('CREATE INDEX idx_location_key ON inventory_items(LocationKey)');
        await db.execute('CREATE INDEX idx_last_updated ON inventory_items(LastUpdated)');
        await db.execute('CREATE INDEX idx_location_key_army ON inventory_items(LocationKey, ArmyNumber)');
        await db.execute('CREATE INDEX idx_location_key_epc ON inventory_items(LocationKey, EPC)');
        await db.execute('CREATE INDEX idx_activity_time ON activity_logs(timestamp)');
      },
      onUpgrade: (db, oldVersion, newVersion) async {
        if (oldVersion < 3) {
          await _ensureColumn(db, 'inventory_items', 'LocationKey', 'TEXT NOT NULL DEFAULT ""');
          await _ensureColumn(db, 'inventory_items', 'ArmyKey', 'TEXT NOT NULL DEFAULT ""');
          await _ensureColumn(db, 'inventory_items', 'Status', 'TEXT NOT NULL DEFAULT "Active"');

          await _backfillInventoryKeysAndStatus(db);

          await db.execute('CREATE INDEX IF NOT EXISTS idx_epc ON inventory_items(EPC)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_army ON inventory_items(ArmyNumber)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_location ON inventory_items(Location)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_army_key ON inventory_items(ArmyKey)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_location_key ON inventory_items(LocationKey)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_last_updated ON inventory_items(LastUpdated)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_location_key_army ON inventory_items(LocationKey, ArmyNumber)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_location_key_epc ON inventory_items(LocationKey, EPC)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_activity_time ON activity_logs(timestamp)');
        }

        if (oldVersion < 4) {
          await db.execute('CREATE INDEX IF NOT EXISTS idx_location_key_army ON inventory_items(LocationKey, ArmyNumber)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_location_key_epc ON inventory_items(LocationKey, EPC)');
        }

        if (oldVersion < 5) {
          // Repair empty ArmyKey / LocationKey so Asset Found army search works.
          await _backfillInventoryKeysAndStatus(db);
          await db.execute('CREATE INDEX IF NOT EXISTS idx_army_key ON inventory_items(ArmyKey)');
          await db.execute('CREATE INDEX IF NOT EXISTS idx_epc ON inventory_items(EPC)');
        }
      },
    );
  }

  Future<void> clearAllData() async {
    final db = await database;
    await db.transaction((txn) async {
      await txn.delete('inventory_items');
      await txn.delete('locations');
      await txn.delete('sync_meta');
      await txn.delete('activity_logs');
    });
  }
}
