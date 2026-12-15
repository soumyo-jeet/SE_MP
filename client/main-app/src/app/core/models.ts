// Types mirror the Spring Boot DTOs and enums one-to-one.

export type Role = 'ADMIN' | 'USER' | 'STAFF';

export const TICKET_STATUSES = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_FOR_USER',
  'WAITING_FOR_APPROVAL',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_CATEGORIES = [
  'HARDWARE_ISSUE',
  'SOFTWARE_ISSUE',
  'NETWORK_CONNECTIVITY',
  'SECURITY_INCIDENT',
  'ACCOUNT_LOGIN_ISSUE',
  'SERVER_DATABASE_ISSUE',
  'EMAIL_COMMUNICATION',
  'PERIPHERAL_EQUIPMENT',
  'HARDWARE_REQUEST',
  'SOFTWARE_REQUEST',
  'ACCESS_PERMISSION_REQUEST',
  'EMPLOYEE_ONBOARDING',
  'EMPLOYEE_OFFBOARDING',
  'IT_CONSULTATION',
  'INFRASTRUCTURE_CHANGE',
  'DATA_BACKUP_RECOVERY',
  'GENERAL_IT_SUPPORT',
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const STAFF_DEPARTMENTS = [
  'IT_HELP_DESK',
  'HARDWARE_DESKTOP_SUPPORT',
  'NETWORK_SUPPORT',
  'SYSTEM_ADMINISTRATION',
  'APPLICATION_SOFTWARE_SUPPORT',
  'CYBERSECURITY',
  'IT_ASSET_PROCUREMENT',
  'DATABASE_SUPPORT',
  'CLOUD_INFRASTRUCTURE',
  'IT_MANAGEMENT',
] as const;
export type StaffDepartment = (typeof STAFF_DEPARTMENTS)[number];

export const STAFF_STATUSES = ['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'BUSY', 'SUSPENDED'] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

/** The server refuses to assign a ticket to a staff member who already holds this many. */
export const STAFF_TICKET_LIMIT = 3;

/** Raw ticket exactly as the server sends it (note the `catagory` spelling). */
export interface TicketDto {
  id: number;
  status: TicketStatus;
  catagory: TicketCategory;
  priority: TicketPriority;
  title: string;
  description: string;
  userId: number;
  userName: string;
  userEmail: string;
  staffId: number | null;
  staffName: string | null;
  staffEmail: string | null;
  createdAt: string | number[] | null;
}

/** Ticket as used by the UI: spelling fixed and the timestamp parsed. */
export interface Ticket {
  id: number;
  status: TicketStatus;
  category: TicketCategory;
  priority: TicketPriority;
  title: string;
  description: string;
  userId: number;
  userName: string;
  userEmail: string;
  staffId: number | null;
  staffName: string | null;
  staffEmail: string | null;
  createdAt: Date | null;
}

export interface TicketRequest {
  title: string;
  description: string;
  cat: TicketCategory;
  priority: TicketPriority;
}

export interface TicketStatusUpdate {
  ticketStatus: TicketStatus;
  emailSubject: string;
  emailBody: string;
}

export interface Staff {
  id: number;
  username: string;
  email: string;
  status: StaffStatus;
  department: StaffDepartment;
}

export interface StaffRequest {
  username: string;
  email: string;
  password: string;
  department: StaffDepartment;
}

export interface LoginResponse {
  token: string;
  userId: number;
  role: Role;
  username: string;
}

export interface SignupRequest {
  username: string;
  email: string;
  password: string;
}

// ---------- Display metadata ----------

export function labelize(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  HARDWARE_ISSUE: 'Hardware issue',
  SOFTWARE_ISSUE: 'Software issue',
  NETWORK_CONNECTIVITY: 'Network connectivity',
  SECURITY_INCIDENT: 'Security incident',
  ACCOUNT_LOGIN_ISSUE: 'Account or login issue',
  SERVER_DATABASE_ISSUE: 'Server or database issue',
  EMAIL_COMMUNICATION: 'Email and communication',
  PERIPHERAL_EQUIPMENT: 'Peripheral equipment',
  HARDWARE_REQUEST: 'Hardware request',
  SOFTWARE_REQUEST: 'Software request',
  ACCESS_PERMISSION_REQUEST: 'Access or permission request',
  EMPLOYEE_ONBOARDING: 'Employee onboarding',
  EMPLOYEE_OFFBOARDING: 'Employee offboarding',
  IT_CONSULTATION: 'IT consultation',
  INFRASTRUCTURE_CHANGE: 'Infrastructure change',
  DATA_BACKUP_RECOVERY: 'Data backup and recovery',
  GENERAL_IT_SUPPORT: 'General IT support',
};

export const CATEGORY_GROUPS: { label: string; items: TicketCategory[] }[] = [
  {
    label: 'Something is broken',
    items: [
      'HARDWARE_ISSUE',
      'SOFTWARE_ISSUE',
      'NETWORK_CONNECTIVITY',
      'SECURITY_INCIDENT',
      'ACCOUNT_LOGIN_ISSUE',
      'SERVER_DATABASE_ISSUE',
      'EMAIL_COMMUNICATION',
      'PERIPHERAL_EQUIPMENT',
    ],
  },
  {
    label: 'I need something',
    items: [
      'HARDWARE_REQUEST',
      'SOFTWARE_REQUEST',
      'ACCESS_PERMISSION_REQUEST',
      'EMPLOYEE_ONBOARDING',
      'EMPLOYEE_OFFBOARDING',
    ],
  },
  {
    label: 'Planning and advice',
    items: ['IT_CONSULTATION', 'INFRASTRUCTURE_CHANGE', 'DATA_BACKUP_RECOVERY', 'GENERAL_IT_SUPPORT'],
  },
];

export const DEPARTMENT_LABELS: Record<StaffDepartment, string> = {
  IT_HELP_DESK: 'IT help desk',
  HARDWARE_DESKTOP_SUPPORT: 'Hardware and desktop support',
  NETWORK_SUPPORT: 'Network support',
  SYSTEM_ADMINISTRATION: 'System administration',
  APPLICATION_SOFTWARE_SUPPORT: 'Application and software support',
  CYBERSECURITY: 'Cybersecurity',
  IT_ASSET_PROCUREMENT: 'IT asset procurement',
  DATABASE_SUPPORT: 'Database support',
  CLOUD_INFRASTRUCTURE: 'Cloud infrastructure',
  IT_MANAGEMENT: 'IT management',
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_USER: 'Waiting for requester',
  WAITING_FOR_APPROVAL: 'Waiting for approval',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REOPENED: 'Reopened',
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Critical',
};

export const PRIORITY_HINTS: Record<TicketPriority, string> = {
  LOW: 'Can wait. I have a workaround.',
  MEDIUM: 'Slows me down, but I can keep working.',
  HIGH: 'Blocks my work or a team’s work.',
  CRITICAL: 'Outage, data loss, or a security risk.',
};

export const STAFF_STATUS_LABELS: Record<StaffStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  ON_LEAVE: 'On leave',
  BUSY: 'Busy',
  SUSPENDED: 'Suspended',
};

/** Weight used to sort tickets: higher = more urgent. */
export const PRIORITY_WEIGHT: Record<TicketPriority, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

/** Which department usually handles which kind of ticket (pre-selected in the assign dialog). */
export const SUGGESTED_DEPARTMENT: Record<TicketCategory, StaffDepartment> = {
  HARDWARE_ISSUE: 'HARDWARE_DESKTOP_SUPPORT',
  SOFTWARE_ISSUE: 'APPLICATION_SOFTWARE_SUPPORT',
  NETWORK_CONNECTIVITY: 'NETWORK_SUPPORT',
  SECURITY_INCIDENT: 'CYBERSECURITY',
  ACCOUNT_LOGIN_ISSUE: 'SYSTEM_ADMINISTRATION',
  SERVER_DATABASE_ISSUE: 'DATABASE_SUPPORT',
  EMAIL_COMMUNICATION: 'APPLICATION_SOFTWARE_SUPPORT',
  PERIPHERAL_EQUIPMENT: 'HARDWARE_DESKTOP_SUPPORT',
  HARDWARE_REQUEST: 'IT_ASSET_PROCUREMENT',
  SOFTWARE_REQUEST: 'APPLICATION_SOFTWARE_SUPPORT',
  ACCESS_PERMISSION_REQUEST: 'SYSTEM_ADMINISTRATION',
  EMPLOYEE_ONBOARDING: 'IT_HELP_DESK',
  EMPLOYEE_OFFBOARDING: 'SYSTEM_ADMINISTRATION',
  IT_CONSULTATION: 'IT_MANAGEMENT',
  INFRASTRUCTURE_CHANGE: 'CLOUD_INFRASTRUCTURE',
  DATA_BACKUP_RECOVERY: 'DATABASE_SUPPORT',
  GENERAL_IT_SUPPORT: 'IT_HELP_DESK',
};

/** Statuses grouped the way people think about the queue. */
export type StatusGroup = 'open' | 'active' | 'waiting' | 'done';

export const STATUS_GROUPS: { id: StatusGroup; label: string; statuses: TicketStatus[] }[] = [
  { id: 'open', label: 'Open', statuses: ['OPEN', 'REOPENED'] },
  { id: 'active', label: 'In progress', statuses: ['ASSIGNED', 'IN_PROGRESS'] },
  { id: 'waiting', label: 'Waiting', statuses: ['WAITING_FOR_USER', 'WAITING_FOR_APPROVAL'] },
  { id: 'done', label: 'Done', statuses: ['RESOLVED', 'CLOSED'] },
];

export function statusGroupOf(status: TicketStatus): StatusGroup {
  return STATUS_GROUPS.find((g) => g.statuses.includes(status))?.id ?? 'open';
}

export function isFinished(status: TicketStatus): boolean {
  return status === 'RESOLVED' || status === 'CLOSED';
}
