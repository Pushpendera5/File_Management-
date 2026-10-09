import axios from 'axios';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

const isLoopbackHost = (host) => LOOPBACK_HOSTS.has(String(host || '').toLowerCase());

const trimTrailingSlash = (value) => String(value || '').trim().replace(/\/$/, '');

const resolveApiBaseUrl = () => {
  const browserOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const browserHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const runtimeApiBaseUrl =
    typeof window !== 'undefined' && window.__APP_CONFIG__
      ? window.__APP_CONFIG__.apiBaseUrl
      : '';

  const configuredCandidates = [runtimeApiBaseUrl, import.meta.env.VITE_API_BASE_URL];

  for (const candidate of configuredCandidates) {
    const raw = String(candidate ?? '').trim();
    if (!raw) continue;

    // Support relative API base such as '/'.
    if (raw.startsWith('/')) {
      return trimTrailingSlash(`${browserOrigin}${raw}`);
    }

    try {
      const parsed = new URL(raw);
      // Ignore localhost/loopback API target when UI is opened from another host.
      if (typeof window !== 'undefined' && isLoopbackHost(parsed.hostname) && !isLoopbackHost(browserHost)) {
        continue;
      }

      return trimTrailingSlash(raw);
    } catch {
      // Ignore invalid candidate and try next option.
    }
  }

  if (browserOrigin) {
    return trimTrailingSlash(browserOrigin);
  }

  return 'http://localhost:5263';
};

const API_BASE_URL = resolveApiBaseUrl();

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

const clearAuthStorage = () => {
  sessionStorage.removeItem('ftims_token');
  localStorage.removeItem('ftims_token');
  localStorage.removeItem('ftims_user');
  sessionStorage.removeItem('ftims_session_authenticated');
};

client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('ftims_token') || localStorage.getItem('ftims_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url || '');
    const isAuthLoginCall = requestUrl.includes('/api/auth/login');

    if (status === 401 && !isAuthLoginCall) {
      clearAuthStorage();
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }

    return Promise.reject(error);
  }
);

const unwrap = (response) => response.data?.data ?? response.data;

const query = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''));

const resource = (path) => ({
  list: (params) => client.get(path, { params: query(params) }).then(unwrap),
  get: (id) => client.get(`${path}/${id}`).then(unwrap),
  create: (payload) => client.post(path, payload).then(unwrap),
  update: (id, payload) => client.put(`${path}/${id}`, payload).then(unwrap),
  remove: (id) => client.delete(`${path}/${id}`).then(unwrap)
});

export const api = {
  health: () => client.get('/api/health').then(unwrap),
  initializeDatabase: () => client.post('/api/database/initialize').then(unwrap),
  auth: {
    login: (payload) => client.post('/api/auth/login', payload).then(unwrap)
  },
  dashboard: {
    summary: () => client.get('/api/dashboard/summary').then(unwrap),
    modules: () => client.get('/api/dashboard/modules').then(unwrap)
  },
  hub: {
    commanderPortrait: () => client.get('/api/hub/commander-portrait').then(unwrap),
    updateCommanderPortrait: (payload) => client.post('/api/hub/commander-portrait', payload).then(unwrap),
    clearCommanderPortrait: () => client.delete('/api/hub/commander-portrait').then(unwrap),
    globalQuote: () => client.get('/api/hub/quote').then(unwrap),
    updateGlobalQuote: (payload) => client.post('/api/hub/quote', payload).then(unwrap)
  },
  files: {
    ...resource('/api/files'),
    tagged: (params) => client.get('/api/files/tagged', { params: query(params) }).then(unwrap),
    tag: (armyNumber, payload) => client.post(`/api/files/${armyNumber}/tag`, payload).then(unwrap)
  },
  masters: {
    departments: resource('/api/masters/departments'),
    locations: resource('/api/masters/locations'),
    compactors: resource('/api/masters/compactors'),
    racks: resource('/api/masters/racks'),
    shelves: resource('/api/masters/shelves'),
    ranks: resource('/api/masters/ranks'),
    readers: resource('/api/masters/readers')
  },
  circulation: {
    search: (params) => client.get('/api/circulation/search', { params: query(params) }).then(unwrap),
    issue: (payload) => client.post('/api/circulation/issue', payload).then(unwrap),
    deposit: (payload) => client.post('/api/circulation/deposit', payload).then(unwrap),
    transfer: (payload) => client.post('/api/circulation/transfer', payload).then(unwrap),
    transferFile: (payload) => client.post('/api/circulation/transfer-file', payload).then(unwrap),
    history: (params) => client.get('/api/circulation/history', { params: query(params) }).then(unwrap)
  },
  inventory: {
    dashboard: () => client.get('/api/inventory/dashboard').then(unwrap),
    startSession: (payload) => client.post('/api/inventory/sessions/start', payload).then(unwrap),
    stopSession: (id) => client.post(`/api/inventory/sessions/${id}/stop`).then(unwrap),
    auditedFiles: resource('/api/inventory/audited-files'),
    missingFiles: resource('/api/inventory/missing-files'),
    mislocatedFiles: resource('/api/inventory/mislocated-files'),
    fileSearch: (params) => client.get('/api/inventory/file-search', { params: query(params) }).then(unwrap),
    history: (params) => client.get('/api/inventory/history', { params: query(params) }).then(unwrap)
  },
  rfid: {
    dashboard: () => client.get('/api/rfid/dashboard').then(unwrap),
    readers: resource('/api/rfid/readers'),
    desktopMappings: resource('/api/rfid/desktop-reader-mappings'),
    fixedMappings: resource('/api/rfid/fixed-reader-mappings'),
    handheldMappings: resource('/api/rfid/handheld-reader-mappings'),
    fixedReaderRuntimeStatus: () => client.get('/api/rfid/fixed-readers/runtime-status').then(unwrap),
    activateFixedReader: (readerId) => client.post(`/api/rfid/fixed-readers/${readerId}/activate`).then(unwrap),
    deactivateFixedReader: (readerId) => client.post(`/api/rfid/fixed-readers/${readerId}/deactivate`).then(unwrap),
    readerMonitoring: (params) => client.get('/api/rfid/reader-monitoring', { params: query(params) }).then(unwrap),
    readerStatus: () => client.get('/api/rfid/reader-status').then(unwrap),
    healthMonitoring: (params) => client.get('/api/rfid/health-monitoring', { params: query(params) }).then(unwrap),
    communicationLogs: (params) => client.get('/api/rfid/communication-logs', { params: query(params) }).then(unwrap),
    locationLookup: () => client.get('/api/rfid/location-lookup').then(unwrap),
    readEvents: (params) => client.get('/api/rfid/read-events', { params: query(params) }).then(unwrap),
    fileMovementSummary: (params) => client.get('/api/rfid/file-movement-summary', { params: query(params) }).then(unwrap),
    readerIngressDiagnostics: (params) => client.get('/api/rfid/readers/ingress-diagnostics', { params: query(params) }).then(unwrap),
    scanEvent: (payload) => client.post('/api/rfid/read-events/scan', payload).then(unwrap),
    diagnostics: (params) => client.get('/api/rfid/device-diagnostics', { params: query(params) }).then(unwrap),
    diagnosticRescan: () => client.post('/api/rfid/diagnostic-rescan').then(unwrap)
  },
  lifecycle: {
    search: (params) => client.get('/api/lifecycle/search', { params: query(params) }).then(unwrap),
    renewals: resource('/api/lifecycle/renewals'),
    destructions: resource('/api/lifecycle/destructions'),
    approveRenewal: (payload) => client.post('/api/lifecycle/renewals/approve', payload).then(unwrap),
    approveDestruction: (payload) => client.post('/api/lifecycle/destructions/approve', payload).then(unwrap)
  },
  security: {
    unauthorizedMovements: resource('/api/security/unauthorized-movement-log'),
    acknowledgeUnauthorizedMovement: (id, payload) => client.post(`/api/security/unauthorized-movement-log/${id}/acknowledge`, payload).then(unwrap),
    closeUnauthorizedMovement: (id, payload) => client.post(`/api/security/unauthorized-movement-log/${id}/close`, payload).then(unwrap),
    userActivity: (params) => client.get('/api/security/user-activity-tracker', { params: query(params) }).then(unwrap)
  },
  activity: {
    track: (payload) => client.post('/api/activity/track', payload).then(unwrap)
  },
  users: resource('/api/users'),
  roles: resource('/api/roles'),
  rolePermissions: {
    ...resource('/api/role-permissions'),
    bulkSave: (payload) => client.post('/api/role-permissions/bulk-save', payload).then(unwrap)
  },
  userPermissions: resource('/api/user-permissions'),
  approvalRequests: {
    ...resource('/api/approval-requests'),
    approve: (id) => client.post(`/api/approval-requests/${id}/approve`).then(unwrap)
  },
  settings: {
    application: resource('/api/settings/application'),
    system: resource('/api/settings/system-configuration'),
    dashboardImage: resource('/api/settings/dashboard-image')
  },
  reports: {
    get: (name, params) => client.get(`/api/reports/${name}`, { params: query(params) }).then(unwrap),
    employeeActivity: (params) => client.get('/api/reports/employee-activity-report', { params: query(params) }).then(unwrap)
  }
};

export default client;
