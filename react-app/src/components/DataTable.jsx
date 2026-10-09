import React, { useState } from 'react';
import ReactDataTable from 'react-data-table-component';
import { exportToExcel, exportToPDF } from '../utils/exportUtils';

const customStyles = {
  headRow: {
    style: {
      backgroundColor: '#0F2D52',
      color: '#FFFFFF',
      textTransform: 'uppercase',
      fontSize: '13px',
      fontWeight: 'bold',
      borderTop: '1px solid #CCCCCC',
      borderLeft: '1px solid #CCCCCC',
      borderRight: '1px solid #CCCCCC',
    },
  },
  rows: {
    style: {
      fontSize: '13px',
      borderLeft: '1px solid #CCCCCC',
      borderRight: '1px solid #CCCCCC',
      '&:nth-child(odd)': {
        backgroundColor: 'rgba(0,0,0,0.02)',
      },
      '&:hover': {
        backgroundColor: 'rgba(15, 45, 82, 0.05)',
      },
    },
  },
  pagination: {
    style: {
      borderTop: '1px solid #CCCCCC',
      borderLeft: '1px solid #CCCCCC',
      borderRight: '1px solid #CCCCCC',
      borderBottom: '1px solid #CCCCCC',
    },
  },
};

const DataTable = ({ columns, data, searchable = true, exportable = true, title = 'Data_Export' }) => {
  const [filterText, setFilterText] = useState('');

  const filteredItems = data.filter(
    item => JSON.stringify(item).toLowerCase().includes(filterText.toLowerCase())
  );

  const handleExportExcel = () => {
    const exportCols = columns.filter(col => 
      col.name?.toLowerCase() !== 'action' && 
      col.name?.toLowerCase() !== 'actions' && 
      !col.button
    );
    exportToExcel(filteredItems, exportCols, title, { 'Quick Filter': filterText || 'All' });
  };

  const handleExportPDF = () => {
    const exportCols = columns.filter(col => 
      col.name?.toLowerCase() !== 'action' && 
      col.name?.toLowerCase() !== 'actions' && 
      !col.button
    );
    exportToPDF(filteredItems, exportCols, title, { 'Quick Filter': filterText || 'All' });
  };

  return (
    <div className="card border-0 shadow-sm" style={{ borderRadius: '16px', overflow: 'hidden' }}>
      {(searchable || exportable) && (
        <div className="card-header bg-light d-flex justify-content-between align-items-center py-3 px-4 border-0">
          <div className="d-flex gap-2">
            {exportable && (
              <>
                <button className="btn btn-sm btn-outline-success fw-bold rounded-0" onClick={handleExportExcel}>
                  <i className="bi bi-file-earmark-excel me-1"></i> Excel
                </button>
                <button className="btn btn-sm btn-outline-danger fw-bold rounded-0" onClick={handleExportPDF}>
                  <i className="bi bi-file-earmark-pdf me-1"></i> PDF
                </button>
              </>
            )}
          </div>
          {searchable && (
            <div style={{ width: '250px' }}>
              <input 
                type="text" 
                className="form-control form-control-sm" 
                placeholder="Search table..." 
                value={filterText}
                onChange={e => setFilterText(e.target.value)}
              />
            </div>
          )}
        </div>
      )}
      <div className="card-body p-0">
        <ReactDataTable
          columns={columns}
          data={filteredItems}
          pagination
          paginationPerPage={10}
          paginationRowsPerPageOptions={[10, 25, 50, 100]}
          paginationComponentOptions={{
            rowsPerPageText: 'Showing records per page',
            noRowsPerPage: false
          }}
          customStyles={customStyles}
          striped
          highlightOnHover
          responsive
        />
      </div>
    </div>
  );
};

export default DataTable;

