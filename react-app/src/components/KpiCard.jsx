import React from 'react';

function KpiCard({ title, value, iconClass, colorClass = 'primary', valueClass = '' }) {
  return (
    <div className={`card kpi-card ${colorClass ? `kpi-${colorClass}` : ''}`}>
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center">
          <div>
            <div className={`kpi-label ${valueClass}`}>{title}</div>
            <div className={`kpi-value ${valueClass}`}>{value}</div>
          </div>
          <i className={`${iconClass} fs-1 opacity-25`}></i>
        </div>
      </div>
    </div>
  );
}

export default KpiCard;
