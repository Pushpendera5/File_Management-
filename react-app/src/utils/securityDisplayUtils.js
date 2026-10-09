import { formatDateTime } from './dateTimeUtils';

const asText = (value) => String(value ?? '').trim();

export const parseSecurityRemarks = (remarks) => {
  const text = asText(remarks);
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { Message: text };
  }
};

export const mapSecurityMovementRow = (row) => {
  const details = parseSecurityRemarks(row?.remarks ?? row?.Remarks);
  const clean = (value, fallback = '-') => {
    const text = String(value ?? '').trim();
    return text ? text : fallback;
  };

  const departmentName = clean(row?.departmentName ?? row?.DepartmentName ?? details.Department);
  const readerName = clean(row?.readerName ?? row?.ReaderName ?? details.ReaderName);
  const detectedLocationName = clean(row?.locationName ?? row?.LocationName ?? details.DetectedLocation);
  const assignedLocationName = clean(row?.assignedLocationName ?? row?.AssignedLocationName ?? details.AssignedLocation);

  return {
    id: row?.id ?? row?.Id,
    fileNumber: clean(row?.fileNumber ?? row?.FileNumber ?? details.FileNumber),
    fileName: clean(row?.fileName ?? row?.FileName ?? details.FileName),
    epc: clean(row?.epcNumber ?? row?.EpcNumber ?? row?.rfidTagId ?? row?.RfidTagId ?? details.Epc),
    armyNumber: clean(row?.armyNumber ?? row?.ArmyNumber),
    departmentName,
    direction: clean(row?.direction ?? row?.Direction, 'GATE'),
    movementType: clean(row?.movementType ?? row?.MovementType ?? details.MovementType, 'Normal'),
    readerName,
    locationName: detectedLocationName,
    assignedLocation: assignedLocationName,
    compactorName: clean(row?.compactorName ?? row?.CompactorName),
    rackName: clean(row?.rackName ?? row?.RackName),
    shelfName: clean(row?.shelfName ?? row?.ShelfName),
    assignedEmployee: clean(details.AssignedEmployee),
    dateTime: formatDateTime(row?.eventDate ?? row?.EventDate ?? details.DetectionTime),
    status: clean(row?.status ?? row?.Status ?? details.AlertStatus, 'Normal'),
    message: clean(details.Message)
  };
};

export const mapAlarmEventRow = (row) => ({
  id: row?.id ?? row?.Id,
  eventCode: row?.eventCode ?? row?.EventCode ?? '-',
  severity: row?.severity ?? row?.Severity ?? '-',
  readerName: row?.readerName ?? row?.ReaderName ?? row?.readerId ?? row?.ReaderId ?? '-',
  message: row?.message ?? row?.Message ?? '-',
  status: row?.status ?? row?.Status ?? '-',
  eventDate: formatDateTime(row?.eventDate ?? row?.EventDate),
  acknowledgedBy: row?.acknowledgedBy ?? row?.AcknowledgedBy ?? '-',
  acknowledgedAt: formatDateTime(row?.acknowledgedAt ?? row?.AcknowledgedAt)
});
