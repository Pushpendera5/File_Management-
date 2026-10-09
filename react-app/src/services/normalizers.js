export const get = (row, ...keys) => {
  for (const key of keys) {
    if (row?.[key] !== undefined && row?.[key] !== null) return row[key];
  }
  return '';
};

export const normalizeMaster = (row, codeKey, nameKey) => ({
  id: get(row, 'id', 'Id'),
  code: get(row, codeKey, capitalize(codeKey)),
  name: get(row, nameKey, capitalize(nameKey)),
  desc: get(row, 'description', 'Description', 'desc'),
  status: get(row, 'status', 'Status'),
  createdOn: get(row, 'createdAt', 'CreatedAt')
});

export const normalizeFile = (row) => ({
  id: get(row, 'id', 'Id'),
  fileNumber: get(row, 'fileNumber', 'FileNumber'),
  armyNumber: get(row, 'armyNumber', 'ArmyNumber'),
  srName: get(row, 'srName', 'SrName'),
  rank: get(row, 'rankName', 'RankName', 'rank'),
  location: get(row, 'locationCode', 'LocationCode', 'location'),
  compactor: get(row, 'compactorCode', 'CompactorCode', 'compactor'),
  rack: get(row, 'rackCode', 'RackCode', 'rack'),
  shelf: get(row, 'shelfCode', 'ShelfCode', 'shelf'),
  rfid: get(row, 'rfidTagId', 'RfidTagId', 'rfid'),
  epc: get(row, 'epcNumber', 'EpcNumber', 'epc'),
  status: get(row, 'status', 'Status'),
  createdOn: get(row, 'createdOn', 'CreatedOn', 'createdAt', 'CreatedAt'),
  remarks: get(row, 'remarks', 'Remarks')
});

export const normalizeInventoryFile = (row) => ({
  id: get(row, 'id', 'Id'),
  armyNumber: get(row, 'armyNumber', 'ArmyNumber'),
  fileNumber: get(row, 'fileNumber', 'FileNumber'),
  rfid: get(row, 'rfidTagId', 'RfidTagId'),
  epc: get(row, 'epcNumber', 'EpcNumber'),
  location: get(row, 'locationCode', 'LocationCode'),
  readerId: get(row, 'readerId', 'ReaderId'),
  signal: get(row, 'signalStrength', 'SignalStrength'),
  status: get(row, 'status', 'Status'),
  date: get(row, 'auditDate', 'AuditDate', 'createdAt', 'CreatedAt'),
  remarks: get(row, 'remarks', 'Remarks'),
  expectedLocation: get(row, 'expectedLocation', 'ExpectedLocation'),
  actualLocation: get(row, 'actualLocation', 'ActualLocation')
});

export const normalizeReader = (row) => ({
  id: get(row, 'id', 'Id'),
  readerId: get(row, 'readerId', 'ReaderId'),
  readerName: get(row, 'readerName', 'ReaderName', 'deviceName', 'DeviceName'),
  readerType: get(row, 'readerType', 'ReaderType'),
  location: get(row, 'locationCode', 'LocationCode'),
  ipAddress: get(row, 'ipAddress', 'IpAddress'),
  status: get(row, 'status', 'Status'),
  lastHeartbeatAt: get(row, 'lastHeartbeatAt', 'LastHeartbeatAt', 'lastCheckedAt', 'LastCheckedAt'),
  cpu: get(row, 'cpuUsage', 'CpuUsage'),
  temperature: get(row, 'temperature', 'Temperature'),
  battery: get(row, 'batteryLevel', 'BatteryLevel'),
  remarks: get(row, 'remarks', 'Remarks')
});

const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1);
