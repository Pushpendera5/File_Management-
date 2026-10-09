import React, { useMemo, useState } from 'react';
import Breadcrumb from '../../components/Breadcrumb';
import { api } from '../../services/api';
import { formatDateTime } from '../../utils/dateTimeUtils';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

const COLORS = ['#4f46e5', '#0ea5e9', '#f59e0b', '#ef4444', '#10b981'];
const DIAGNOSTIC_ROWS_PER_PAGE = 10;

const asText = (value) => String(value ?? '').trim();

const KpiCard = ({ title, value, subtitle, icon, color }) => (
  <div className="col">
    <div className="card h-100 border-0 shadow-sm" style={{ borderRadius: '16px' }}>
      <div className="card-body p-4 d-flex flex-column justify-content-center">
        <div className="d-flex align-items-center mb-3">
          <div className={`bg-${color} bg-opacity-10 rounded-circle d-flex align-items-center justify-content-center me-3`} style={{ width: '44px', height: '44px' }}>
            <i className={`bi ${icon} fs-5 text-${color}`}></i>
          </div>
          <div>
            <h6 className="text-muted fw-bold mb-0 text-uppercase" style={{ letterSpacing: '0.5px', fontSize: '11px' }}>{title}</h6>
            <small className="text-muted opacity-75" style={{ fontSize: '10px' }}>{subtitle}</small>
          </div>
        </div>
        <div className="ms-1">
          <h3 className="fw-bolder mb-0" style={{ color: 'var(--text-main)', fontSize: '1.7rem' }}>{value}</h3>
        </div>
      </div>
    </div>
  </div>
);

export default function RFIDDashboard() {
  const [dashboard, setDashboard] = useState({
    readers: [],
    alerts: [],
    diagnostics: [],
    readEvents: [],
    communicationLogs: [],
    unauthorizedMovements: [],
    connectivityByType: [],
    statusBreakup: []
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isRescanning, setIsRescanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [diagnosticPage, setDiagnosticPage] = useState(1);

  const loadDashboard = React.useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const data = await api.rfid.dashboard();
      setDashboard(data || {});
    } catch {
      setErrorMsg('Unable to load RFID dashboard from backend.');
      setDashboard({
        readers: [],
        alerts: [],
        diagnostics: [],
        readEvents: [],
        communicationLogs: [],
        unauthorizedMovements: [],
        connectivityByType: [],
        statusBreakup: []
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRescan = async () => {
    try {
      setIsRescanning(true);
      await api.rfid.diagnosticRescan();
      await loadDashboard();
    } finally {
      setIsRescanning(false);
    }
  };

  const readers = Array.isArray(dashboard.readers) ? dashboard.readers : [];
  const diagnostics = Array.isArray(dashboard.diagnostics) ? dashboard.diagnostics : [];
    React.useEffect(() => {
      const totalPages = Math.max(1, Math.ceil(diagnostics.length / DIAGNOSTIC_ROWS_PER_PAGE));
      if (diagnosticPage > totalPages) {
        setDiagnosticPage(totalPages);
      }
    }, [diagnostics.length, diagnosticPage]);

    const diagnosticTotalPages = Math.max(1, Math.ceil(diagnostics.length / DIAGNOSTIC_ROWS_PER_PAGE));
    const currentDiagnosticPage = Math.min(diagnosticPage, diagnosticTotalPages);
    const pagedDiagnostics = useMemo(() => {
      const start = (currentDiagnosticPage - 1) * DIAGNOSTIC_ROWS_PER_PAGE;
      return diagnostics.slice(start, start + DIAGNOSTIC_ROWS_PER_PAGE);
    }, [diagnostics, currentDiagnosticPage]);

    const diagnosticPageNumbers = useMemo(
      () => Array.from({ length: diagnosticTotalPages }, (_, index) => index + 1),
      [diagnosticTotalPages]
    );

  const readEvents = Array.isArray(dashboard.readEvents) ? dashboard.readEvents : [];
  const alerts = Array.isArray(dashboard.alerts) ? dashboard.alerts : [];
  const communicationLogs = Array.isArray(dashboard.communicationLogs) ? dashboard.communicationLogs : [];
  const unauthorizedMovements = Array.isArray(dashboard.unauthorizedMovements) ? dashboard.unauthorizedMovements : [];

  const locationData = useMemo(() => {
    const bucket = {};
    readers.forEach((row) => {
      const name = asText(row.locationCode ?? row.LocationCode) || 'Unmapped';
      bucket[name] = bucket[name] || { name, value: 0 };
      bucket[name].value += 1;
    });
    return Object.values(bucket);
  }, [readers]);

  const activityTrend = useMemo(() => {
    const bucket = {};
    readEvents.forEach((row) => {
      const raw = row.readAt ?? row.ReadAt;
      const date = new Date(raw ?? '');
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getHours().toString().padStart(2, '0')}:00`;
      bucket[key] = (bucket[key] || 0) + 1;
    });

    return Object.keys(bucket)
      .sort((a, b) => Number(a.slice(0, 2)) - Number(b.slice(0, 2)))
      .map((name) => ({ name, reads: bucket[name] }));
  }, [readEvents]);

  const connectivityByType = useMemo(() => {
    const bucket = {};
    readers.forEach((row) => {
      const type = asText(row.readerType ?? row.ReaderType) || 'Unknown';
      const status = asText(row.status ?? row.Status).toLowerCase();
      if (!bucket[type]) {
        bucket[type] = { name: type, online: 0, offline: 0 };
      }
      if (status === 'online') {
        bucket[type].online += 1;
      } else {
        bucket[type].offline += 1;
      }
    });
    return Object.values(bucket);
  }, [readers]);

  const liveAlerts = useMemo(() => {
    const fromAlertTable = alerts.map((row) => ({
      id: row.id ?? row.Id,
      severity: asText(row.severity ?? row.Severity) || 'Info',
      message: asText(row.message ?? row.Message) || 'Alert',
      status: asText(row.status ?? row.Status) || '-',
      when: row.eventDate ?? row.EventDate
    }));

    if (fromAlertTable.length > 0) {
      return fromAlertTable.slice(0, 10);
    }

    const fromUnauthorized = unauthorizedMovements.map((row) => ({
      id: row.id ?? row.Id,
      severity: 'Warning',
      message: `Unauthorized movement detected for Reader ${asText(row.readerId ?? row.ReaderId) || '-'}`,
      status: asText(row.status ?? row.Status) || '-',
      when: row.eventDate ?? row.EventDate
    }));

    const fromComms = communicationLogs
      .filter((row) => {
        const status = asText(row.status ?? row.Status).toLowerCase();
        return status.includes('error') || status.includes('warning') || status.includes('fail');
      })
      .map((row) => ({
        id: row.id ?? row.Id,
        severity: 'Warning',
        message: asText(row.payload ?? row.Payload) || `Communication issue on Reader ${asText(row.readerId ?? row.ReaderId)}`,
        status: asText(row.status ?? row.Status) || '-',
        when: row.eventDate ?? row.EventDate
      }));

    return [...fromUnauthorized, ...fromComms].slice(0, 10);
  }, [alerts, unauthorizedMovements, communicationLogs]);

  const onlineCount = readers.filter((r) => asText(r.status ?? r.Status).toLowerCase() === 'online').length;
  const fixedCount = readers.filter((r) => asText(r.readerType ?? r.ReaderType).toLowerCase().includes('fixed')).length;
  const desktopCount = readers.filter((r) => asText(r.readerType ?? r.ReaderType).toLowerCase().includes('desktop')).length;
  const handheldCount = readers.filter((r) => asText(r.readerType ?? r.ReaderType).toLowerCase().includes('handheld')).length;

  return (
    <>
      <Breadcrumb items={[{ label: 'RFID Management', link: '#' }, { label: 'RFID Dashboard' }]} />

      <div className="page-title-box d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h4><i className="bi bi-broadcast-pin me-2 text-primary"></i> RFID Gateway Dashboard</h4>
          <p className="text-muted small mb-0">Live hardware telemetry, connectivity status, diagnostics, and read activity.</p>
        </div>
        <div className="d-flex gap-2 mt-2 mt-sm-0">
          <button className="btn btn-sm btn-outline-secondary bg-white text-dark border px-3 py-2" onClick={loadDashboard} disabled={isLoading}>
            <i className="bi bi-arrow-clockwise me-1"></i> {isLoading ? 'Refreshing...' : 'Refresh Data'}
          </button>
          <button className="btn btn-sm btn-primary px-3 py-2" onClick={handleRescan} disabled={isRescanning}>
            <i className="bi bi-cpu me-1"></i> {isRescanning ? 'Rescanning...' : 'Diagnostic Rescan'}
          </button>
        </div>
      </div>

      {errorMsg && <p className="small mb-2 text-danger"><i className="bi bi-exclamation-circle-fill me-1"></i>{errorMsg}</p>}

      <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-3 mb-4">
        <KpiCard title="Active Readers" value={`${onlineCount} / ${readers.length}`} subtitle="Currently Online" icon="bi-router" color="primary" />
        <KpiCard title="Desktop Readers" value={desktopCount} subtitle="Desktop Devices" icon="bi-pc-display" color="success" />
        <KpiCard title="Fixed Readers" value={fixedCount} subtitle="Gate Readers" icon="bi-diagram-3" color="info" />
        <KpiCard title="Handheld Readers" value={handheldCount} subtitle="Portable Devices" icon="bi-phone" color="warning" />
      </div>

      <div className="row mb-4">
        <div className="col-lg-4 mb-4">
          <div className="card shadow-sm h-100 border-0" style={{ borderRadius: '16px' }}>
            <div className="card-header bg-transparent fw-bold py-3 border-bottom-0 pt-4 px-4" style={{ color: 'var(--text-main)' }}>
              <i className="bi bi-geo-alt-fill me-2 text-primary"></i>Readers by Location
            </div>
            <div className="card-body px-4 pb-4" style={{ height: '270px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={locationData} cx="50%" cy="45%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                    {locationData.map((entry, index) => (
                      <Cell key={`${entry.name}-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--card-bg)', borderColor: 'var(--border-color)', borderRadius: '8px', color: 'var(--text-main)' }} />
                  <Legend verticalAlign="bottom" height={36} iconSize={10} wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-lg-4 mb-4">
          <div className="card shadow-sm h-100 border-0" style={{ borderRadius: '16px' }}>
            <div className="card-header bg-transparent fw-bold py-3 border-bottom-0 pt-4 px-4" style={{ color: 'var(--text-main)' }}>
              <i className="bi bi-graph-up me-2 text-primary"></i>Read Activity by Hour
            </div>
            <div className="card-body px-4 pb-4" style={{ height: '270px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorReads" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ background: 'var(--card-bg)', borderColor: 'var(--border-color)', borderRadius: '8px', color: 'var(--text-main)' }} />
                  <Area type="monotone" name="Tag Reads" dataKey="reads" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReads)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-lg-4 mb-4">
          <div className="card shadow-sm h-100 border-0" style={{ borderRadius: '16px' }}>
            <div className="card-header bg-transparent fw-bold py-3 border-bottom-0 pt-4 px-4" style={{ color: 'var(--text-main)' }}>
              <i className="bi bi-hdd-network-fill me-2 text-primary"></i>Connectivity by Type
            </div>
            <div className="card-body px-4 pb-4" style={{ height: '270px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={connectivityByType} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={11} />
                  <YAxis stroke="var(--text-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ background: 'var(--card-bg)', borderColor: 'var(--border-color)', borderRadius: '8px', color: 'var(--text-main)' }} />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: '11px' }} />
                  <Bar name="Online" dataKey="online" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar name="Offline" dataKey="offline" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
