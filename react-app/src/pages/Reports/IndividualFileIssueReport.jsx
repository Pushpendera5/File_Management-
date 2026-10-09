import React from 'react';
import ApiReportPage from './ApiReportPage';

const INDIVIDUAL_FILE_ISSUE_HIDDEN_COLUMNS = ['locationName', 'compactorName', 'rackName', 'shelfName'];
const INDIVIDUAL_FILE_ISSUE_LOCATION_FIELDS = ['FromLocation', 'ToLocation'];

export default function IndividualFileIssueReport() {
  return (
    <ApiReportPage
      reportName="individual-file-issue-report"
      title="Individual File Issue Report"
      icon="bi-person-lines-fill"
      hiddenColumnKeys={INDIVIDUAL_FILE_ISSUE_HIDDEN_COLUMNS}
      resolveLocationCodeFields={INDIVIDUAL_FILE_ISSUE_LOCATION_FIELDS}
      includeFileName
    />
  );
}
