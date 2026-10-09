import React from 'react';
import ApiReportPage from './ApiReportPage';

const DESTROYED_FILES_HIDDEN_COLUMNS = ['locationName', 'compactorName', 'rackName', 'shelfName'];

export default function DestroyedFilesReport() {
  return (
    <ApiReportPage
      reportName="destroyed-files-report"
      title="Destroyed Files Report"
      icon="bi-trash3"
      hiddenColumnKeys={DESTROYED_FILES_HIDDEN_COLUMNS}
    />
  );
}
