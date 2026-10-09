import React from 'react';
import ApiReportPage from './ApiReportPage';

const FILE_RENEWAL_HIDDEN_COLUMNS = ['locationName', 'compactorName', 'rackName', 'shelfName'];

export default function FileRenewalReport() {
  return (
    <ApiReportPage
      reportName="file-renewal-report"
      title="File Renewal Report"
      icon="bi-arrow-clockwise"
      hiddenColumnKeys={FILE_RENEWAL_HIDDEN_COLUMNS}
      includeFileName
    />
  );
}
