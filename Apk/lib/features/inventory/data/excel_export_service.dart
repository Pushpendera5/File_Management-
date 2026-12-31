import 'dart:io';
import 'package:excel/excel.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

class ExcelExportService {
  static const MethodChannel _channel = MethodChannel('com.filetrack.mobile/uhf');

  static Future<File?> generateCustomReport({
    required String moduleName,
    required List<String> headers,
    required List<List<dynamic>> rows,
  }) async {
    try {
      final excel = Excel.createExcel();

      // Excel sheet names cannot exceed 31 chars and cannot contain: \ / ? * [ ] :
      final cleanSheetName = moduleName
          .replaceAll(RegExp(r'[\\/?*\[\]:]'), '_')
          .trim();
      final sheetName = cleanSheetName.length > 30
          ? cleanSheetName.substring(0, 30)
          : (cleanSheetName.isEmpty ? 'Report' : cleanSheetName);

      final Sheet sheet = excel[sheetName];

      // Title Header with Date & Time
      final now = DateTime.now();
      final dateStr =
          '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')} ${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';

      sheet.appendRow([TextCellValue('ARMY RFID FILE MANAGEMENT SYSTEM - AUDIT REPORT')]);
      sheet.appendRow([TextCellValue('Report Name: $moduleName | Date: $dateStr')]);
      sheet.appendRow([TextCellValue('')]); // Empty spacing row

      // Column Headers
      sheet.appendRow(headers.map((h) => TextCellValue(h)).toList());

      // Data Rows
      for (final row in rows) {
        final List<CellValue> cellValues = row
            .map((cell) => TextCellValue(cell?.toString() ?? ''))
            .toList(growable: false);
        sheet.appendRow(cellValues);
      }

      // Auto-fit Column Widths
      for (var col = 0; col < headers.length; col++) {
        sheet.setColumnWidth(col, 25.0);
      }

      final fileBytes = excel.save();
      if (fileBytes == null) return null;

      // 1. Sanitize file name to avoid invalid path crashes (e.g. Location names containing / or :)
      final safeModuleName = moduleName
          .replaceAll(RegExp(r'[\\/:*?"<>| ]'), '_')
          .replaceAll(RegExp(r'_+'), '_');
      final timeStamp = DateTime.now().millisecondsSinceEpoch;
      final fileName = '${safeModuleName}_$timeStamp.xlsx';

      // 2. Target public Download directory so user can easily see it in Downloads / File Manager
      Directory? targetDir;
      if (Platform.isAndroid) {
        final candidates = [
          Directory('/storage/emulated/0/Download'),
          Directory('/storage/emulated/0/Downloads'),
          Directory('/sdcard/Download'),
        ];

        for (final candidate in candidates) {
          try {
            if (await candidate.exists()) {
              targetDir = candidate;
              break;
            } else {
              // Try creating it if missing
              await candidate.create(recursive: true);
              targetDir = candidate;
              break;
            }
          } catch (_) {}
        }
      }

      // Fallback to app documents/external directory if public Download is inaccessible
      targetDir ??= await getExternalStorageDirectory() ?? await getApplicationDocumentsDirectory();

      File file = File('${targetDir.path}/$fileName');
      try {
        await file.writeAsBytes(fileBytes, flush: true);
      } catch (_) {
        // Fallback write if public folder threw security exception
        final fallbackDir =
            await getExternalStorageDirectory() ?? await getApplicationDocumentsDirectory();
        final fallbackPath = '${fallbackDir.path}/$fileName';
        file = File(fallbackPath);
        await file.writeAsBytes(fileBytes, flush: true);
      }

      // 3. Trigger Android MediaScanner so USB MTP & Phone File Manager immediately index the new file
      try {
        await _channel.invokeMethod('scanMediaFile', {'path': file.path});
      } catch (_) {}

      return file;
    } catch (_) {
      return null;
    }
  }
}
