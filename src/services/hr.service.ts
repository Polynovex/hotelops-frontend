import { api, isDemoMode } from './api';

/** HR & Payroll (Part 4). */

export type StaffStatus = 'ACTIVE' | 'INACTIVE' | 'TERMINATED' | 'ON_LEAVE';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'CASUAL';
export type SalaryType = 'MONTHLY' | 'WEEKLY' | 'HOURLY';
export type LeaveType = 'ANNUAL' | 'SICK' | 'PERSONAL' | 'MATERNITY' | 'OTHER';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type PayrollStatus = 'DRAFT' | 'PROCESSED' | 'PAID';

export type StaffHistoryType = 'HIRED' | 'PROMOTION' | 'TRANSFER' | 'SALARY_CHANGE' | 'TITLE_CHANGE' | 'TERMINATED' | 'REINSTATED';

export interface StaffHistoryEntry {
  id: string;
  type: StaffHistoryType;
  staffName: string;
  fromTitle: string | null;
  toTitle: string | null;
  fromDepartment: string | null;
  toDepartment: string | null;
  fromSalary: number | null;
  toSalary: number | null;
  salaryType: string | null;
  effectiveDate: string;
  endedAt: string | null;
  reason: string | null;
  recordedByName: string | null;
}

export interface StaffProfile {
  staff: StaffMember & { hasClockPin: boolean; address?: string | null; emergencyContact?: string | null; emergencyPhone?: string | null; hireDate?: string | null; dateOfBirth?: string | null; createdAt?: string };
  account: { email: string; role: string; isActive: boolean } | null;
  history: StaffHistoryEntry[];
  attendance: {
    days: number;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
    overtimeHours: number;
    hours: number;
    recent: Array<{ id: string; date: string; clockIn: string | null; clockOut: string | null; status: string; lateMinutes: number; totalHours: number; overtimeHours: number; approvalStatus: string }>;
  };
  leave: Array<{ id: string; type?: string; leaveType?: string; startDate: string; endDate: string; status: string }>;
  payslips: Array<{ id: string; periodStart: string; periodEnd: string; netPay: number; status: string }>;
  upcomingShifts: Array<{ id: string; date: string; startsAt: string; endsAt: string; position: string | null; status: string }>;
  /** POS staff only; empty for everyone else. */
  assignedOutlets?: Array<{ id: string; name: string; type: string; isActive: boolean; assignedAt: string }>;
}

export interface ShiftAccess {
  state: 'OPEN' | 'TOO_EARLY' | 'OFF_DUTY' | 'END_SHIFT_REQUIRED' | 'OVERTIME_PENDING';
  reason?: string;
  message?: string;
  shiftId?: string;
  endsAt?: string;
  opensAt?: string;
  overrideUntil?: string;
  /** When access closes, for the countdown. */
  accessEndsAt?: string;
  shift?: { id: string; startsAt: string; endsAt: string; position: string | null; overtimeStatus: string } | null;
  attendance?: { id: string; clockIn: string | null; clockOut: string | null } | null;
}

export interface StaffMember {
  id: string;
  staffNumber: string | null;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  department: string | null;
  hireDate: string | null;
  /** For birthday wishes. */
  dateOfBirth?: string | null;
  employmentType: EmploymentType;
  status: StaffStatus;
  bankName: string | null;
  accountNumber: string | null;
  taxId: string | null;
  salaryType: SalaryType;
  baseSalary: number;
  hourlyRate: number | null;
  overtimeRate: number | null;
  allowance: number;
  userId: string | null;
  accessLevel: StaffAccessLevel;
}

/**
 * How much of the platform a staff member can sign in to.
 * NONE          - no login at all
 * SELF_SERVICE  - HR portal only (own payslips, leave, attendance)
 * OPERATIONAL   - full role-based access to the operational modules
 */
export type StaffAccessLevel = 'NONE' | 'SELF_SERVICE' | 'OPERATIONAL';

/** Departments whose staff do not operate the platform. Mirrors the server. */
export const NON_OPERATIONAL_DEPARTMENTS = [
  'SECURITY', 'LAUNDRY', 'GROUNDS', 'MAINTENANCE', 'TRANSPORT'
];

export const defaultAccessLevelFor = (department?: string | null): StaffAccessLevel => {
  if (!department) return 'NONE';
  return NON_OPERATIONAL_DEPARTMENTS.includes(department) ? 'SELF_SERVICE' : 'OPERATIONAL';
};

/**
 * The login a department's staff get with full access. Mirrors the server's
 * OPERATIONAL_ROLE_BY_DEPARTMENT, so the form can say what will be created.
 */
const ROLE_BY_DEPARTMENT: Record<string, string> = {
  FRONT_DESK: 'Receptionist',
  CONCIERGE: 'Receptionist',
  HOUSEKEEPING: 'Housekeeping',
  FOOD_BEVERAGE: 'POS staff',
  KITCHEN: 'POS staff',
  POS: 'POS staff',
  SPA_WELLNESS: 'POS staff',
  EVENTS: 'POS staff',
  FINANCE: 'Accountant',
  INVENTORY: 'Accountant',
  MANAGEMENT: 'Manager',
  HR: 'HR'
};

export const loginRoleLabel = (department: string | null | undefined, accessLevel: StaffAccessLevel | string | undefined) => {
  if (!accessLevel || accessLevel === 'NONE') return null;
  if (accessLevel === 'SELF_SERVICE') return 'Self-service only';
  return (department && ROLE_BY_DEPARTMENT[department]) || 'Self-service only';
};

export interface StaffAccount {
  userId: string;
  email: string;
  role: string;
  accessLevel: StaffAccessLevel;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  clockIn: string | null;
  clockOut: string | null;
  totalHours: number;
  overtimeHours: number;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'HOLIDAY';
  lateMinutes?: number;
  lateReason?: string | null;
  /** HR sign-off on the day. Payroll counts only APPROVED hours. */
  approvalStatus?: ApprovalStatus;
  /** Overtime is paid only once APPROVED; NONE means none accrued. */
  overtimeStatus?: 'NONE' | ApprovalStatus;
  overtimeReason?: string | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  editedAt?: string | null;
  notes?: string | null;
  staff?: { id: string; firstName: string; lastName: string; staffNumber: string | null };
}

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** The hotel's working day, used for lateness and overtime. */
export interface WorkPeriod {
  startTime: string;
  endTime: string;
  graceMinutes: number;
  standardHours: number;
  timeZone?: string;
}

export interface LeaveRequestRecord {
  id: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: LeaveStatus;
  /** What the staff member asked for; startDate/endDate are what was approved. */
  requestedStartDate?: string | null;
  requestedEndDate?: string | null;
  requestedDays?: number | null;
  balanceOverrideReason?: string | null;
  /** The hotel's leave type; absent on requests from before leave types. */
  leaveTypeId?: string | null;
  leaveType?: { id: string; name: string } | null;
  staff?: { id: string; firstName: string; lastName: string; staffNumber: string | null };
}

/** A kind of leave the hotel gives and its yearly days. */
export interface LeaveTypeConfig {
  id: string;
  name: string;
  baseType: LeaveType;
  daysPerYear: number;
  isPaid: boolean;
  isActive: boolean;
}

/** One staff member's days of one leave type this year. */
export interface LeaveTypeBalance {
  leaveTypeId: string;
  name: string;
  baseType: LeaveType;
  isPaid: boolean;
  isActive: boolean;
  daysPerYear: number;
  used: number;
  pending: number;
  remaining: number;
}

export const leaveTypeName = (request: Pick<LeaveRequestRecord, 'type' | 'leaveType'>) =>
  request.leaveType?.name ?? `${request.type.charAt(0)}${request.type.slice(1).toLowerCase()} leave`;

export interface PayrollRecord {
  id: string;
  periodStart: string;
  periodEnd: string;
  status: PayrollStatus;
  /** Set while the line is in a payment awaiting approval (and after). */
  paymentRecordId?: string | null;
  basePay: number;
  allowances: number;
  bonuses: number;
  overtimePay: number;
  deductions: number;
  tax: number;
  netPay: number;
  staff?: { id: string; firstName: string; lastName: string; staffNumber: string | null };
}

export interface Payslip {
  payslipNumber: string;
  business: { name: string; address: string | null; logoUrl: string | null };
  currency: string;
  employee: {
    name: string;
    staffNumber: string | null;
    jobTitle: string | null;
    department: string | null;
    bankName: string | null;
    accountNumber: string | null;
    taxId: string | null;
  };
  period: { start: string; end: string };
  status: PayrollStatus;
  earnings: Array<{ label: string; amount: number }>;
  deductions: Array<{ label: string; amount: number }>;
  grossPay: number;
  totalDeductions: number;
  netPay: number;
}

export interface HrDashboardData {
  staff: { total: number; active: number; onLeave: number; inactive: number; terminated: number };
  attendance: { presentToday: number };
  leave: { pending: number };
  payroll: { draftCount: number; draftNetTotal: number };
}

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

export const hrService = {
  async getDashboard(): Promise<HrDashboardData> {
    const { data } = await api.get('/hr/dashboard');
    return data as HrDashboardData;
  },

  async listStaff(params?: { search?: string; status?: StaffStatus }): Promise<StaffMember[]> {
    const { data } = await api.get('/hr/staff', { params });
    return list<StaffMember>(data);
  },

  /** Grants a login to a staff member who was onboarded without one. */
  async grantAccount(
    staffId: string,
    payload: { accessLevel?: StaffAccessLevel; role?: string; email?: string }
  ): Promise<StaffAccount> {
    const { data } = await api.post(`/hr/staff/${staffId}/account`, payload);
    return data;
  },

  /** Removes platform access. The person stays on the HR roster. */
  async revokeAccount(staffId: string): Promise<void> {
    await api.delete(`/hr/staff/${staffId}/account`);
  },

  // ─── Rota, shift access, overtime ───
  async generateRota(payload: {
    from: string;
    to: string;
    departments: Array<{ department: string; shifts: Array<{ name: string; start: string; end: string; minStaff: number }> }>;
    replace?: boolean;
    saveTemplate?: boolean;
  }) {
    const { data } = await api.post('/hr/rota/generate', payload);
    return data as { created: number; skipped: number; warnings: string[] };
  },
  async rotaTemplate() {
    const { data } = await api.get('/hr/rota/template');
    return (Array.isArray(data) ? data : []) as Array<{ department: string; shifts: Array<{ name: string; start: string; end: string; minStaff: number }> }>;
  },
  async attendanceCalendar(month: string) {
    const { data } = await api.get('/hr/attendance/calendar', { params: { month } });
    return data as { month: string; days: Record<string, { onTime: number; late: number; onLeave: number; overtime: number; rostered: number }> };
  },
  async cancelShift(id: string, reason: string) {
    return (await api.post(`/hr/shifts/${id}/cancel`, { reason })).data;
  },
  async decideShiftOvertime(id: string, action: 'approve' | 'reject' | 'cancel') {
    return (await api.post(`/hr/shifts/${id}/overtime/${action}`, {})).data;
  },
  async grantAccess(staffId: string, minutes: number, reason: string) {
    return (await api.post(`/hr/staff/${staffId}/access-override`, { minutes, reason })).data as { until: string };
  },
  async shiftAccessPolicy() {
    return (await api.get('/hr/shift-access-policy')).data as { enabled: boolean; earlyMinutes: number; afterMinutes: number };
  },
  async saveShiftAccessPolicy(policy: { enabled?: boolean; earlyMinutes?: number; afterMinutes?: number }) {
    return (await api.put('/hr/shift-access-policy', policy)).data as { enabled: boolean; earlyMinutes: number; afterMinutes: number };
  },
  async overtimeMatrix() {
    return (await api.get('/hr/overtime-matrix')).data as { defaultRate: number | null; rates: Array<{ department?: string | null; jobTitle?: string | null; hourlyRate: number }> };
  },
  async saveOvertimeMatrix(matrix: { defaultRate: number | null; rates: Array<{ department?: string | null; jobTitle?: string | null; hourlyRate: number }> }) {
    return (await api.put('/hr/overtime-matrix', matrix)).data;
  },
  async myShiftAccess() {
    return (await api.get('/hr/me/shift-access')).data as ShiftAccess;
  },
  async requestShiftOvertime(reason: string) {
    return (await api.post('/hr/me/shift-overtime', { reason })).data as { status: string; message: string };
  },

  async getStaffProfile(id: string) {
    const { data } = await api.get(`/hr/staff/${id}/profile`);
    return data as StaffProfile;
  },

  async promoteStaff(id: string, payload: { jobTitle?: string; department?: string; baseSalary?: number; hourlyRate?: number; effectiveDate?: string; reason: string }) {
    const { data } = await api.post(`/hr/staff/${id}/promote`, payload);
    return data as { staff: StaffMember; history: StaffHistoryEntry };
  },

  async getStaff(id: string) {
    const { data } = await api.get(`/hr/staff/${id}`);
    return data as StaffMember & { hasClockPin: boolean };
  },

  async createStaff(payload: Partial<StaffMember> & { clockPin?: string }) {
    const { data } = await api.post('/hr/staff', payload);
    return data as StaffMember;
  },

  async updateStaff(id: string, payload: Partial<StaffMember> & { clockPin?: string; password?: string }) {
    const { data } = await api.put(`/hr/staff/${id}`, payload);
    return data as StaffMember;
  },

  /**
   * Marks a staff member TERMINATED. Their record and history are kept —
   * attendance, payslips and shift history all still resolve — so this is a
   * status change, not an erasure.
   */
  /** Removes a person from HR and the staff accounts; their history is kept. Needs your own password. */
  async removeStaff(id: string, password: string) {
    const { data } = await api.delete(`/hr/staff/${id}`, { data: { password } });
    return data as { message: string; id: string; kept: boolean };
  },

  async terminateStaff(id: string) {
    const { data } = await api.put(`/hr/staff/${id}/terminate`);
    return data;
  },

  /** Puts a terminated staff member back on the active roster. */
  async reinstateStaff(id: string) {
    const { data } = await api.put(`/hr/staff/${id}`, { status: 'ACTIVE' });
    return data as StaffMember;
  },

  /**
   * Takes away the ability to sign in, keeping the staff record.
   *
   * The user row is deactivated and unlinked rather than deleted, so audit
   * logs, shifts and orders they touched still resolve to a person.
   */
  async revokeStaffAccess(id: string) {
    const { data } = await api.delete(`/hr/staff/${id}/account`);
    return data;
  },

  /**
   * Gives platform access back — used both for a new account and to undo a
   * revocation, since the server reclaims the dormant user rather than
   * creating a second identity for the same person.
   */
  async grantStaffAccess(id: string, payload: { email: string; accessLevel: string; role?: string }) {
    const { data } = await api.post(`/hr/staff/${id}/account`, payload);
    return data;
  },

  async listAttendance(params?: { from?: string; to?: string; staffId?: string; pending?: boolean }) {
    const { data } = await api.get('/hr/attendance', { params });
    return list<AttendanceRecord>(data);
  },

  async clockIn(payload: { staffId?: string; pin?: string; method?: string; lat?: number; lng?: number; lateReason?: string }) {
    const { data } = await api.post('/hr/attendance/clock-in', payload);
    return data as AttendanceRecord;
  },

  async clockOut(payload: { staffId?: string; pin?: string; method?: string; lat?: number; lng?: number; overtimeReason?: string }) {
    const { data } = await api.post('/hr/attendance/clock-out', payload);
    return data as AttendanceRecord;
  },

  /** HR decision on a day, its overtime, or both. A rejection needs a note. */
  async reviewAttendance(
    id: string,
    payload: { decision: 'APPROVE' | 'REJECT'; scope?: 'ATTENDANCE' | 'OVERTIME' | 'ALL'; note?: string }
  ) {
    const { data } = await api.put(`/hr/attendance/${id}/review`, payload);
    return data as AttendanceRecord;
  },

  /** HR correction of recorded times; hours are recomputed server-side. */
  async updateAttendance(
    id: string,
    payload: { clockIn?: string | null; clockOut?: string | null; lateReason?: string | null; notes?: string | null; approve?: boolean }
  ) {
    const { data } = await api.put(`/hr/attendance/${id}`, payload);
    return data as AttendanceRecord;
  },

  async getWorkPeriod(): Promise<WorkPeriod> {
    const { data } = await api.get('/hr/work-period');
    return data as WorkPeriod;
  },

  async updateWorkPeriod(payload: Partial<WorkPeriod>): Promise<WorkPeriod> {
    const { data } = await api.put('/hr/work-period', payload);
    return data as WorkPeriod;
  },

  async listLeave(params?: { status?: LeaveStatus; staffId?: string }) {
    const { data } = await api.get('/hr/leave', { params });
    return list<LeaveRequestRecord>(data);
  },

  async requestLeave(payload: {
    staffId: string;
    type: LeaveType;
    startDate: string;
    endDate: string;
    reason?: string;
  }) {
    const { data } = await api.post('/hr/leave/request', payload);
    return data as LeaveRequestRecord;
  },

  /** Approves, optionally with changed dates; over the balance needs the owner's reason. */
  async approveLeave(id: string, payload: { startDate?: string; endDate?: string; notes?: string; balanceOverrideReason?: string } = {}) {
    const { data } = await api.put(`/hr/leave/${id}/approve`, payload);
    return data as LeaveRequestRecord;
  },

  async listLeaveTypes() {
    const { data } = await api.get('/hr/leave-types');
    return data as LeaveTypeConfig[];
  },

  async createLeaveType(payload: { name: string; daysPerYear: number; isPaid?: boolean }) {
    const { data } = await api.post('/hr/leave-types', payload);
    return data as LeaveTypeConfig;
  },

  async updateLeaveType(id: string, payload: Partial<Pick<LeaveTypeConfig, 'name' | 'daysPerYear' | 'isPaid' | 'isActive'>>) {
    const { data } = await api.put(`/hr/leave-types/${id}`, payload);
    return data as LeaveTypeConfig;
  },

  async rejectLeave(id: string, notes?: string) {
    const { data } = await api.put(`/hr/leave/${id}/reject`, { notes });
    return data as LeaveRequestRecord;
  },

  async getLeaveBalance(staffId: string, year?: number) {
    const { data } = await api.get(`/hr/leave/balance/${staffId}`, { params: year ? { year } : undefined });
    return data as { entitled: number; used: number; remaining: number; annual: number; sick: number };
  },

  async listPayrolls(params?: { status?: PayrollStatus; staffId?: string }) {
    const { data } = await api.get('/hr/payroll', { params });
    return {
      payrolls: list<PayrollRecord>(data?.payrolls),
      totals: (data?.totals as { gross: number; net: number; tax: number }) || { gross: 0, net: 0, tax: 0 }
    };
  },

  async generatePayroll(payload: { periodStart: string; periodEnd: string; staffIds?: string[] }) {
    const { data } = await api.post('/hr/payroll/generate', payload);
    return data as { created: number; skipped: Array<{ staffId: string; reason: string }> };
  },

  async processPayroll(id: string) {
    const { data } = await api.post(`/hr/payroll/${id}/process`);
    return data as PayrollRecord;
  },

  async markPaid(id: string) {
    const { data } = await api.post(`/hr/payroll/${id}/pay`);
    return data as PayrollRecord;
  },

  async getPayslip(id: string) {
    const { data } = await api.get(`/hr/payroll/${id}/payslip`);
    return data as Payslip;
  }
};

/** Naira formatting used across every HR screen. */
export const formatNaira = (value: number) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0
  }).format(Number(value) || 0);

export const STAFF_STATUS_COLOR: Record<StaffStatus, 'success' | 'default' | 'error' | 'warning'> = {
  ACTIVE: 'success',
  INACTIVE: 'default',
  TERMINATED: 'error',
  ON_LEAVE: 'warning'
};

export const PAYROLL_STATUS_COLOR: Record<PayrollStatus, 'default' | 'info' | 'success'> = {
  DRAFT: 'default',
  PROCESSED: 'info',
  PAID: 'success'
};

export const LEAVE_STATUS_COLOR: Record<LeaveStatus, 'warning' | 'success' | 'error' | 'default'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error',
  CANCELLED: 'default'
};

// ---------------------------------------------------------------------------
// Employee self-service
// ---------------------------------------------------------------------------

export interface MyStaffProfile {
  id: string;
  firstName: string;
  lastName: string;
  staffNumber: string | null;
  jobTitle: string | null;
  department: string | null;
  hireDate: string | null;
  employmentType: EmploymentType;
  status: StaffStatus;
  salaryType: SalaryType;
  baseSalary: number;
  allowance: number;
  bankName: string | null;
  accountNumber: string | null;
}

export interface MyAttendance {
  records: AttendanceRecord[];
  totals: { days: number; hours: number; overtime: number; byStatus: Record<string, number> };
  today: { clockedIn: boolean; clockedOut: boolean; clockIn: string | null; clockOut: string | null };
}

export interface MyLeave {
  requests: LeaveRequestRecord[];
  balance: { entitled: number; used: number; remaining: number; annual: number; sick: number };
  balances?: LeaveTypeBalance[];
}

export const myHrService = {
  async getProfile(): Promise<MyStaffProfile> {
    const { data } = await api.get('/hr/me');
    return data as MyStaffProfile;
  },
  async getAttendance(): Promise<MyAttendance> {
    const { data } = await api.get('/hr/me/attendance');
    return data as MyAttendance;
  },
  async getLeave(): Promise<MyLeave> {
    const { data } = await api.get('/hr/me/leave');
    return data as MyLeave;
  },
  async requestLeave(payload: { leaveTypeId: string; startDate: string; endDate: string; reason?: string }) {
    const { data } = await api.post('/hr/me/leave', payload);
    return data as LeaveRequestRecord;
  },
  async cancelLeave(id: string) {
    const { data } = await api.put(`/hr/me/leave/${id}/cancel`);
    return data as LeaveRequestRecord;
  },
  /** Explains overtime on one of the user's own days and sends it to HR. */
  async requestOvertime(attendanceId: string, reason: string) {
    const { data } = await api.post(`/hr/me/attendance/${attendanceId}/overtime`, { reason });
    return data as AttendanceRecord;
  },
  async getPayslips(): Promise<PayrollRecord[]> {
    const { data } = await api.get('/hr/me/payslips');
    return Array.isArray(data) ? data : [];
  },
  async getSchedule() {
    const { data } = await api.get('/hr/me/schedule');
    return Array.isArray(data) ? data : [];
  }
};

// ---------------------------------------------------------------------------
// Hotel performance (Occupancy / ADR / RevPAR)
// ---------------------------------------------------------------------------

export interface PerformanceMetrics {
  roomNightsSold: number;
  roomNightsAvailable: number;
  roomRevenue: number;
  occupancyRate: number;
  adr: number;
  revpar: number;
  nightsInPeriod: number;
  roomsInInventory: number;
}

export interface PerformanceResponse {
  /** Occupied rooms out of the rooms the hotel has created, right now. */
  today?: { occupiedRooms: number; totalRooms: number; occupancyRate: number };
  period: { from: string; to: string; nights: number };
  current: PerformanceMetrics;
  previous: PerformanceMetrics;
  change: {
    occupancyRate: number | null;
    adr: number | null;
    revpar: number | null;
    roomRevenue: number | null;
  };
}

/**
 * Sample month for demo mode.
 *
 * Every other dashboard call has a demo branch; this one did not, so a demo
 * session showed "Could not load performance metrics" in the middle of an
 * otherwise working screen — the one place a prospective customer is most
 * likely to be looking. Figures are a plausible 50-room property, consistent
 * with the occupancy the rest of the demo data reports.
 */
const DEMO_PERFORMANCE = (): PerformanceResponse => {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  const nights = Math.max(
    1,
    Math.round((now.getTime() - from.getTime()) / (24 * 60 * 60 * 1000))
  );
  const rooms = 50;
  const available = rooms * nights;
  const sold = Math.round(available * 0.76);
  const adr = 82500;

  const previousSold = Math.round(available * 0.71);
  const previousAdr = 79200;

  const build = (soldNights: number, rate: number): PerformanceMetrics => ({
    roomNightsSold: soldNights,
    roomNightsAvailable: available,
    roomRevenue: soldNights * rate,
    occupancyRate: (soldNights / available) * 100,
    adr: rate,
    revpar: (soldNights * rate) / available,
    nightsInPeriod: nights,
    roomsInInventory: rooms
  });

  const current = build(sold, adr);
  const previous = build(previousSold, previousAdr);
  const delta = (a: number, b: number) => (b === 0 ? null : ((a - b) / b) * 100);

  return {
    today: { occupiedRooms: 38, totalRooms: rooms, occupancyRate: 76 },
    period: { from: from.toISOString(), to: now.toISOString(), nights },
    current,
    previous,
    change: {
      occupancyRate: delta(current.occupancyRate, previous.occupancyRate),
      adr: delta(current.adr, previous.adr),
      revpar: delta(current.revpar, previous.revpar),
      roomRevenue: delta(current.roomRevenue, previous.roomRevenue)
    }
  };
};

export const performanceService = {
  async get(params?: { from?: string; to?: string }): Promise<PerformanceResponse> {
    if (isDemoMode()) {
      return DEMO_PERFORMANCE();
    }
    const { data } = await api.get('/dashboard/performance', { params });
    return data as PerformanceResponse;
  }
};
