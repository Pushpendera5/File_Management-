import React, { useEffect, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import { api } from '../../services/api';
import { exportToPDF } from '../../utils/exportUtils';
import {
  PieChart, Pie,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell, AreaChart, Area
} from 'recharts';
import { formatDate } from '../../utils/dateTimeUtils';

const COLORS = ['#4f46e5', '#06b6d4', '#ef4444', '#f59e0b', '#10b981'];

const asText = (value) => String(value ?? '').trim();

const KpiCard = ({ title, value, icon, color, subtitle }) => (
  <div className="col-md-6 col-xl-3 mb-4">
    <div
      className={`card h-100 border-0 shadow-sm kpi-card-hover kpi-glow-${color}`}
      style={{
        background: 'var(--card-bg)',
        borderRadius: '16px',
        transition: 'transform 0.3s ease, box-shadow 0.3s ease'
      }}
    >
      <div className="card-body p-4 d-flex flex-column justify-content-center">
        <div className="d-flex align-items-center mb-3">
          <div
            className={`bg-${color} bg-opacity-10 text-${color === 'primary' ? 'indigo' : color} rounded-circle d-flex align-items-center justify-content-center me-3`}
            style={{
              width: '46px',
              height: '46px',
              color: color === 'primary' ? '#4f46e5' : color === 'success' ? '#10b981' : color === 'danger' ? '#ef4444' : color === 'warning' ? '#f59e0b' : '#0ea5e9'
            }}
          >
            <i className={`bi ${icon}`} style={{ fontSize: '1.25rem' }}></i>
          </div>
          <div>
            <h6 className="text-muted fw-bold mb-0 text-uppercase" style={{ letterSpacing: '0.7px', fontSize: '11px' }}>{title}</h6>
            {subtitle && <small className="text-muted opacity-75" style={{ fontSize: '10px' }}>{subtitle}</small>}
          </div>
        </div>
        <div className="ms-1 mt-1">
          <h3 className="fw-bolder mb-0" style={{ color: 'var(--text-main)', fontSize: '1.8rem', letterSpacing: '-0.5px' }}>{value}</h3>
        </div>
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [liveAlertMessage, setLiveAlertMessage] = useState('');

  useEffect(() => {
    api.dashboard.summary()
      .then(setSummary)
      .catch(() => setSummary({
        totals: {},
        movementTrend: [],
        statusBreakup: [],
        fileMovement: [],
        unauthorizedAlerts: []
      }));
  }, []);

  useEffect(() => {
    const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5263').replace(/^http/i, 'ws');
    const socket = new WebSocket(`${base}/ws/alerts`);

    socket.onmessage = () => {
      setLiveAlertMessage('New unauthorized movement alert detected. Dashboard refreshed.');
      api.dashboard.summary().then(setSummary).catch(() => {});
      setTimeout(() => setLiveAlertMessage(''), 4000);
    };

    return () => socket.close();
  }, []);

  const totals = summary?.totals || {};

  const movementData = (summary?.movementTrend || []).map((row) => ({
    name: formatDate(row.transactionDate || row.TransactionDate || row.createdAt || row.CreatedAt || row.id || row.Id, '-'),
    In: row.actionType === 'Deposited' || row.ActionType === 'Deposited' ? 1 : 0,
    Out: row.actionType === 'Issued' || row.ActionType === 'Issued' ? 1 : 0
  }));

  const movementRowCount = Array.isArray(summary?.fileMovement) ? summary.fileMovement.length : 0;

  const unauthorizedAlertsCount = Array.isArray(summary?.unauthorizedAlerts) ? summary.unauthorizedAlerts.length : 0;

  const statusData = (summary?.statusBreakup || []).map((row) => ({
    name: row.name ?? row.Name,
    value: row.value ?? row.Value
  }));

  const handleExportCommandSummary = () => {
    const rows = [
      { metric: 'Total Registered Files', value: totals.files ?? 0 },
      { metric: 'Active Files', value: totals.activeFiles ?? 0 },
      { metric: 'Currently Issued Files', value: totals.inCirculation ?? 0 },
      { metric: 'Active Readers', value: totals.readersOnline ?? 0 },
      { metric: 'Open Alarms', value: totals.openAlarms ?? 0 }
    ];

    const columns = [
      { name: 'Metric', selector: (row) => row.metric },
      { name: 'Value', selector: (row) => row.value }
    ];

    exportToPDF(rows, columns, 'Command Dashboard Summary', {
      MovementRows: movementRowCount,
      UnauthorizedAlerts: unauthorizedAlertsCount
    });
  };

  return (
    <>
      <Breadcrumb items={[
        { label: 'Dashboard', link: '#' },
        { label: 'Command Dashboard' }
      ]} />

      <div className="page-title-box d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h4><i className="bi bi-speedometer2 me-2"></i> COMMAND ANALYTUES DASHBOARD</h4>
          <p className="text-muted small mb-0">Live status feed of defense records and active RFID security movement updates.</p>
        </div>
        <div className="d-flex gap-2 mt-2 mt-sm-0">
          <button className="btn btn-sm btn-outline-secondary px-3 py-2 bg-white text-dark border" onClick={() => api.dashboard.summary().then(setSummary).catch(() => {})}>
            <i className="bi bi-arrow-clockwise me-1"></i> Sync Gateway
          </button>
          <button className="btn btn-sm btn-outline-danger px-3 py-2 rounded-0" onClick={handleExportCommandSummary}>
            <i className="bi bi-file-earmark-pdf me-1"></i> Export Command Summary
          </button>
        </div>
      </div>

      {liveAlertMessage && (
        <div className="alert alert-danger py-2 border-0 border-start border-4 border-danger rounded-0">
          <i className="bi bi-bell-fill me-2"></i>{liveAlertMessage}
        </div>
      )}

      <div className="row">
        <KpiCard title="Total Registered Files" value={totals.files ?? 0} icon="bi-folder2" color="primary" subtitle="From database" />
        <KpiCard title="Active Files" value={totals.activeFiles ?? 0} icon="bi-tags-fill" color="success" subtitle="Live status" />
        <KpiCard title="Currently Issued" value={totals.inCirculation ?? 0} icon="bi-arrow-left-right" color="info" subtitle="Circulation registry" />
        <KpiCard title="Active Readers" value={totals.readersOnline ?? 0} icon="bi-broadcast" color="warning" subtitle="Connected readers" />
      </div>

      <div className="row mb-4">
        <div className="col-md-12 col-xl-6 mb-4">
          <div className="card shadow-sm h-100 border-0" style={{ borderRadius: '16px', background: 'var(--card-bg)' }}>
            <div className="card-header bg-transparent fw-bold py-3 border-bottom-0 pt-4 px-4 d-flex justify-content-between align-items-center" style={{ color: 'var(--text-main)' }}>
              <div>
                <i className="bi bi-graph-up me-2 text-primary"></i>Daily File Movement Trends
                <small className="d-block text-muted fw-normal" style={{ fontSize: '11px' }}>Gate check-ins and check-outs over recent records</small>
              </div>
              <span className="badge bg-success bg-opacity-10 text-success border border-success-subtle">Real-time</span>
            </div>
            <div className="card-body px-4 pb-4" style={{ height: '320px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={movementData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ background: 'var(--card-bg)', borderColor: 'var(--border-color)', borderRadius: '8px', color: 'var(--text-main)' }} />
                  <Legend verticalAlign="top" height={36} iconType="circle" />
                  <Area type="monotone" name="Check-In (Returned)" dataKey="In" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorIn)" />
                  <Area type="monotone" name="Check-Out (Issued)" dataKey="Out" stroke="#06b6d4" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOut)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-md-12 col-xl-6 mb-4">
          <div className="card shadow-sm h-100 border-0" style={{ borderRadius: '16px', background: 'var(--card-bg)' }}>
            <div className="card-header bg-transparent fw-bold py-3 border-bottom-0 pt-4 px-4" style={{ color: 'var(--text-main)' }}>
              <i className="bi bi-pie-chart-fill me-2 text-primary"></i>File Status Distribution
              <small className="d-block text-muted fw-normal" style={{ fontSize: '11px' }}>Current categorization of all registry files</small>
            </div>
            <div className="card-body px-4 pb-4" style={{ height: '320px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="45%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--card-bg)', borderColor: 'var(--border-color)', borderRadius: '8px', color: 'var(--text-main)' }} />
                  <Legend layout="horizontal" verticalAlign="bottom" align="center" iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>


      </div>
    </>
  );
}
