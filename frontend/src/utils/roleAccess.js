const PORTAL_ADMIN_ROLES = new Set([
  'SYSTEM ADMIN',
  'GENERAL MANAGER',
  'ZONAL PLACEMENT HEAD',
  'TECHNICAL HEAD',
]);

export const isPortalAdminAccount = account => {
  const accessType = String(account?.accessType || '').trim().toLowerCase();
  const role = String(account?.role || '').trim().toUpperCase();
  return accessType === 'superadmin' || PORTAL_ADMIN_ROLES.has(role)
    || (role === 'BUSINESS HEAD' && accessType === 'view');
};

export const isArunBusinessHeadAccount = account =>
  String(account?.email || '').trim().toLowerCase() === 'arun@ipcsglobal.com'
  && String(account?.role || '').trim().toUpperCase() === 'BUSINESS HEAD';

export const isAcademicTrainerAccount = account => {
  const role = String(account?.role || '').trim().toUpperCase();
  const department = String(account?.department || '').trim().toUpperCase();
  return role.includes('TRAINER') && (!department || department === 'ACADEMIC');
};

const PLACEMENT_OFFICER_ROLE_ALIASES = new Set([
  'CORPORATE RELATIONS OFFICER',
  'SENIOR CORPORATE RELATIONS OFFICER',
  'CORPORATE RELATIONSHIP OFFICER',
  'SENIOR CORPORATE RELATIONSHIP OFFICER',
]);

export const isPlacementOfficerAccount = account => {
  const role = String(account?.role || '').trim().toUpperCase().replace(/\s+/g, ' ');
  return /\bTPO\b|\bPLACEMENT OFFICER\b/.test(role) || PLACEMENT_OFFICER_ROLE_ALIASES.has(role);
};
