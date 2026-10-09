const APPROVER_KEYWORDS = ['admin', 'administrator', 'super', 'approver', 'manager', 'officer', 'system'];

const normalizeText = (value) => String(value ?? '').trim();
const normalizeLower = (value) => normalizeText(value).toLowerCase();

const resolveRole = (user) => normalizeLower(user?.roleName ?? user?.RoleName ?? user?.userType ?? user?.UserType);
const resolveStatus = (user) => normalizeLower(user?.status ?? user?.Status);

const resolveIdentifier = (user) => {
  const username = normalizeText(user?.username ?? user?.Username);
  if (username) return username;

  const army = normalizeText(user?.armyNumber ?? user?.ArmyNumber);
  if (army) return army;

  const email = normalizeText(user?.email ?? user?.Email);
  return email;
};

const resolveDisplayName = (user, fallback) => {
  const name = normalizeText(user?.employeeName ?? user?.EmployeeName ?? user?.name ?? user?.Name);
  return name || fallback;
};

export const isApproverUser = (user) => {
  const role = resolveRole(user);
  if (!role) return false;
  return APPROVER_KEYWORDS.some((kw) => role.includes(kw));
};

export const isActiveUser = (user) => {
  const status = resolveStatus(user);
  if (!status) return true;
  return !['inactive', 'disabled', 'blocked', 'deleted'].includes(status);
};

export const buildApproverOptions = (users) => {
  const safeUsers = Array.isArray(users) ? users : [];
  let filtered = safeUsers.filter((user) => isApproverUser(user) && isActiveUser(user));

  // FALLBACK: If no user matches keyword filters, return all active users so selection is never blocked
  if (filtered.length === 0) {
    filtered = safeUsers.filter(isActiveUser);
  }

  const seen = new Set();

  return filtered
    .map((user) => {
      const value = resolveIdentifier(user);
      if (!value) return null;

      const dedupeKey = value.toLowerCase();
      if (seen.has(dedupeKey)) return null;
      seen.add(dedupeKey);

      const labelName = resolveDisplayName(user, value);
      const label = labelName.toLowerCase() === value.toLowerCase() ? value : `${labelName} (${value})`;

      return { value, label };
    })
    .filter(Boolean)
    .sort((a, b) => a.label.localeCompare(b.label));
};

export const getUserTargetIdentifiers = (user) => {
  const identifiers = [
    normalizeLower(user?.username ?? user?.Username),
    normalizeLower(user?.armyNumber ?? user?.ArmyNumber),
    normalizeLower(user?.email ?? user?.Email)
  ].filter(Boolean);

  return new Set(identifiers);
};
