import React from 'react';
import ApiReportPage from './ApiReportPage';

const USER_MASTER_HIDDEN_COLUMNS = [
  'locationName',
  'compactorName',
  'rackName',
  'shelfName',
  'password',
  'passwordHash'
];

export default function UserMasterReport() {
  return (
    <ApiReportPage
      reportName="user-master-report"
      title="User Master Report"
      icon="bi-people"
      hiddenColumnKeys={USER_MASTER_HIDDEN_COLUMNS}
    />
  );
}
