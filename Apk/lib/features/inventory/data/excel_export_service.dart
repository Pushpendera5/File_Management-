import 'dart:io';
import 'package:excel/excel.dart';
import 'package:path_provider/path_provider.dart';

class ExcelExportService {
  static Future<File?> generateCustomReport({
    required String moduleName,
    required List<String> headers,
    required List<List<dynamic>> rows,
  }) async {
    try {
      final excel = Excel.createExcel();
      final sheetName = moduleName.length > 30 ? moduleName.substring(0, 30) : moduleName;
      final Sheet sheet = excel[sheetName];

      // Title Header with Date & Time
      final now = DateTime.now();
      final dateStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')} ${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}';

      sheet.appendRow([TextCellValue('ARMY RFID FILE MANAGEMENT SYSTEM - AUDIT REPORT')]);
      sheet.appendRow([TextCellValue('Report Name: $moduleName | Date: $dateStr')]);
      sheet.appendRow([TextCellValue('')]); // Empty spacing row

      // Column Headers
      sheet.appendRow(headers.map((h) => TextCellValue(h)).toList());

      // Data Rows
      for (final row in rows) {
        final List<CellValue> cellValues = row
            .map((cell) => TextCellValue(cell.toString()))
            .toList(growable: false);
        sheet.appendRow(cellValues);
      }

      // Auto-fit Column Widths
      for (var col = 0; col < headers.length; col++) {
        sheet.setColumnWidth(col, 25.0);
      }

      final dir = await getExternalStorageDirectory() ?? await getApplicationDocumentsDirectory();
      final timeStamp = DateTime.now().millisecondsSinceEpoch;
      final filePath = '${dir.path}/${moduleName}_$timeStamp.xlsx';

      final fileBytes = excel.save();
      if (fileBytes != null) {
        final file = File(filePath);
        await file.writeAsBytes(fileBytes);
        return file;
      }
      return null;
    } catch (_) {
      return null;
    }
  }
}
