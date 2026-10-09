import 'package:flutter/material.dart';

class TacticalDataTable extends StatefulWidget {
  final List<String> columns;
  final List<List<Widget>> rows;
  final int? totalRowCount;
  final List<Widget> Function(int index)? rowBuilder;
  final String emptyText;
  final int itemsPerPage;

  const TacticalDataTable({
    super.key,
    required this.columns,
    this.rows = const [],
    this.totalRowCount,
    this.rowBuilder,
    this.emptyText = 'No records found.',
    this.itemsPerPage = 10,
  }) : assert(
         rowBuilder != null || rows.length >= 0,
         'Provide either rowBuilder+totalRowCount or rows.',
       );

  @override
  State<TacticalDataTable> createState() => _TacticalDataTableState();
}

class _TacticalDataTableState extends State<TacticalDataTable> {
  int _currentPage = 1;

  List<Widget> _buildPageNumberButtons(int totalPages) {
    if (totalPages <= 1) return [];

    int startPage = (_currentPage - 2).clamp(1, totalPages);
    int endPage = (startPage + 4).clamp(1, totalPages);
    if (endPage - startPage < 4) {
      startPage = (endPage - 4).clamp(1, totalPages);
    }

    final List<Widget> buttons = [];
    for (int p = startPage; p <= endPage; p++) {
      final isSelected = p == _currentPage;
      buttons.add(
        InkWell(
          onTap: () => setState(() => _currentPage = p),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            margin: const EdgeInsets.symmetric(horizontal: 3),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: isSelected ? const Color(0xFFD4AF37) : const Color(0xFF1B2416),
              borderRadius: BorderRadius.circular(6),
              border: Border.all(
                color: isSelected ? const Color(0xFFD4AF37) : Colors.white30,
                width: 1.2,
              ),
              boxShadow: isSelected
                  ? [
                      BoxShadow(
                        color: const Color(0xFFD4AF37).withOpacity(0.3),
                        blurRadius: 4,
                      ),
                    ]
                  : null,
            ),
            child: Text(
              '$p',
              style: TextStyle(
                color: isSelected ? const Color(0xFF1B2416) : Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
        ),
      );
    }
    return buttons;
  }

  @override
  Widget build(BuildContext context) {
    final usesLazyBuilder = widget.rowBuilder != null;
    final totalRows = usesLazyBuilder
        ? (widget.totalRowCount ?? 0)
        : widget.rows.length;

    if (totalRows == 0) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: const Color(0xFF1B2416).withOpacity(0.6),
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: Colors.white12),
        ),
        child: Text(
          widget.emptyText,
          style: const TextStyle(color: Colors.white54, fontSize: 12),
          textAlign: TextAlign.center,
        ),
      );
    }

    final totalPages = (totalRows / widget.itemsPerPage).ceil();
    if (_currentPage > totalPages) {
      _currentPage = totalPages;
    }

    final startIndex = (_currentPage - 1) * widget.itemsPerPage;
    final endIndex = (startIndex + widget.itemsPerPage > totalRows)
        ? totalRows
        : startIndex + widget.itemsPerPage;

    final pageRows = usesLazyBuilder
        ? List<List<Widget>>.generate(
            endIndex - startIndex,
            (i) => widget.rowBuilder!(startIndex + i),
            growable: false,
          )
        : widget.rows.sublist(startIndex, endIndex);

    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF1B2416).withOpacity(0.85),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: const Color(0xFFD4AF37).withOpacity(0.4), width: 1.2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Table Data Grid (Scrolls vertically & horizontally, leaving pagination fixed at bottom)
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.vertical,
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: DataTable(
                  headingRowColor: WidgetStateProperty.all(const Color(0xFF38472B)),
                  headingRowHeight: 34,
                  dataRowMinHeight: 32,
                  dataRowMaxHeight: 40,
                  columnSpacing: 12,
                  horizontalMargin: 8,
                  columns: widget.columns.map((col) {
                    return DataColumn(
                      label: Text(
                        col,
                        style: const TextStyle(
                          color: Color(0xFFE5C887),
                          fontWeight: FontWeight.w900,
                          fontSize: 10,
                          letterSpacing: 0.5,
                        ),
                      ),
                    );
                  }).toList(),
                  rows: pageRows.asMap().entries.map((entry) {
                    final cells = entry.value;
                    return DataRow(
                      cells: cells.map((cell) => DataCell(cell)).toList(),
                    );
                  }).toList(),
                ),
              ),
            ),
          ),

          // 10-Row Touch-Friendly Pagination Controls
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
            decoration: BoxDecoration(
              color: Colors.black.withOpacity(0.5),
              borderRadius: const BorderRadius.vertical(bottom: Radius.circular(10)),
              border: Border(top: BorderSide(color: Colors.white.withOpacity(0.1))),
            ),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Showing ${startIndex + 1}-$endIndex of $totalRows',
                      style: const TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold),
                    ),
                    Text(
                      'Page $_currentPage of $totalPages',
                      style: const TextStyle(color: Color(0xFFE5C887), fontSize: 11, fontWeight: FontWeight.w900),
                    ),
                  ],
                ),
                if (totalPages > 1) ...[
                  const SizedBox(height: 8),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        // PREV BUTTON
                        ElevatedButton.icon(
                          onPressed: _currentPage > 1 ? () => setState(() => _currentPage--) : null,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF38472B),
                            disabledBackgroundColor: Colors.black26,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            minimumSize: const Size(60, 32),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
                          ),
                          icon: const Icon(Icons.chevron_left_rounded, size: 16),
                          label: const Text('PREV', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                        ),
                        const SizedBox(width: 6),

                        // PAGE NUMBERS [1] [2] [3]
                        ..._buildPageNumberButtons(totalPages),

                        const SizedBox(width: 6),
                        // NEXT BUTTON
                        ElevatedButton.icon(
                          onPressed: _currentPage < totalPages ? () => setState(() => _currentPage++) : null,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF38472B),
                            disabledBackgroundColor: Colors.black26,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            minimumSize: const Size(60, 32),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
                          ),
                          label: const Text('NEXT', style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                          icon: const Icon(Icons.chevron_right_rounded, size: 16),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
