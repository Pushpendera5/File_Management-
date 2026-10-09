import React from 'react';
import ApiReportPage from './ApiReportPage';

const ISSUE_DEPOSIT_HIDDEN_COLUMNS = ['locationName', 'compactorName', 'rackName', 'shelfName'];
const ISSUE_DEPOSIT_SEARCH_PLACEHOLDER = 'File no., employee, action, location…';

export default function IssueDepositReport() {
  return (
    <ApiReportPage
      reportName="issue-deposit-report"
      title="Issue / Deposit Report"
      icon="bi-arrow-repeat"
      hiddenColumnKeys={ISSUE_DEPOSIT_HIDDEN_COLUMNS}
      searchPlaceholder={ISSUE_DEPOSIT_SEARCH_PLACEHOLDER}
    />
  );
}
