import React from 'react';

const StatusBadge = ({ status }) => {
  let badgeClass = 'bg-secondary';
  
  switch (status?.toLowerCase()) {
    case 'active':
    case 'audited':
    case 'online':
    case 'issued':
      badgeClass = 'bg-success';
      break;
    case 'missing':
    case 'offline':
    case 'alarm':
    case 'danger':
      badgeClass = 'bg-danger';
      break;
    case 'mis-located':
    case 'warning':
    case 'pending':
      badgeClass = 'bg-warning text-dark';
      break;
    case 'deposited':
    case 'in-room':
      badgeClass = 'bg-primary';
      break;
    default:
      badgeClass = 'bg-secondary';
  }

  return (
    <span className={`badge ${badgeClass}`}>
      {status}
    </span>
  );
};

export default StatusBadge;
