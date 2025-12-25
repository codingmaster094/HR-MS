import { Employee, AttendanceEntry, LeaveRequest } from '@/types/hrms';

// Helper to create dates
const daysAgo = (days: number, hours = 9, minutes = 0): Date => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hours, minutes, 0, 0);
  return date;
};

export const dummyEmployees: Employee[] = [
  {
    id: 'emp-001',
    name: 'Alice Chen',
    email: 'alice.chen@company.com',
    role: 'admin',
    status: 'active',
    createdAt: daysAgo(180),
  },
  {
    id: 'emp-002',
    name: 'Bob Martinez',
    email: 'bob.martinez@company.com',
    role: 'employee',
    status: 'active',
    createdAt: daysAgo(120),
  },
  {
    id: 'emp-003',
    name: 'Carol Smith',
    email: 'carol.smith@company.com',
    role: 'employee',
    status: 'active',
    createdAt: daysAgo(90),
  },
  {
    id: 'emp-004',
    name: 'David Kim',
    email: 'david.kim@company.com',
    role: 'employee',
    status: 'inactive',
    createdAt: daysAgo(200),
  },
  {
    id: 'emp-005',
    name: 'Eva Johnson',
    email: 'eva.johnson@company.com',
    role: 'employee',
    status: 'active',
    createdAt: daysAgo(60),
  },
];

export const dummyAttendance: AttendanceEntry[] = [
  // Alice - Today
  { id: 'att-001', employeeId: 'emp-001', clockIn: daysAgo(0, 8, 45), clockOut: daysAgo(0, 12, 30), workedDuration: 225 },
  { id: 'att-002', employeeId: 'emp-001', clockIn: daysAgo(0, 13, 15), clockOut: null, workedDuration: null },
  
  // Bob - Today
  { id: 'att-003', employeeId: 'emp-002', clockIn: daysAgo(0, 9, 0), clockOut: daysAgo(0, 17, 30), workedDuration: 510 },
  
  // Carol - Today
  { id: 'att-004', employeeId: 'emp-003', clockIn: daysAgo(0, 8, 30), clockOut: daysAgo(0, 12, 0), workedDuration: 210 },
  { id: 'att-005', employeeId: 'emp-003', clockIn: daysAgo(0, 13, 0), clockOut: daysAgo(0, 18, 0), workedDuration: 300 },
  
  // Eva - Today
  { id: 'att-006', employeeId: 'emp-005', clockIn: daysAgo(0, 10, 0), clockOut: null, workedDuration: null },
  
  // Yesterday entries
  { id: 'att-007', employeeId: 'emp-001', clockIn: daysAgo(1, 9, 0), clockOut: daysAgo(1, 17, 0), workedDuration: 480 },
  { id: 'att-008', employeeId: 'emp-002', clockIn: daysAgo(1, 8, 30), clockOut: daysAgo(1, 16, 30), workedDuration: 480 },
  { id: 'att-009', employeeId: 'emp-003', clockIn: daysAgo(1, 9, 15), clockOut: daysAgo(1, 18, 15), workedDuration: 540 },
  { id: 'att-010', employeeId: 'emp-005', clockIn: daysAgo(1, 9, 0), clockOut: daysAgo(1, 17, 30), workedDuration: 510 },
  
  // 2 days ago
  { id: 'att-011', employeeId: 'emp-001', clockIn: daysAgo(2, 8, 45), clockOut: daysAgo(2, 17, 45), workedDuration: 540 },
  { id: 'att-012', employeeId: 'emp-002', clockIn: daysAgo(2, 9, 30), clockOut: daysAgo(2, 18, 0), workedDuration: 510 },
  { id: 'att-013', employeeId: 'emp-003', clockIn: daysAgo(2, 8, 0), clockOut: daysAgo(2, 16, 0), workedDuration: 480 },
  
  // 3 days ago
  { id: 'att-014', employeeId: 'emp-001', clockIn: daysAgo(3, 9, 0), clockOut: daysAgo(3, 12, 0), workedDuration: 180 },
  { id: 'att-015', employeeId: 'emp-001', clockIn: daysAgo(3, 13, 0), clockOut: daysAgo(3, 17, 0), workedDuration: 240 },
];

export const dummyLeaveRequests: LeaveRequest[] = [
  {
    id: 'leave-001',
    employeeId: 'emp-002',
    leaveType: 'Vacation',
    startDate: daysAgo(-7), // Future
    endDate: daysAgo(-14),
    reason: 'Family vacation to Europe',
    status: 'Approved',
    createdAt: daysAgo(10),
  },
  {
    id: 'leave-002',
    employeeId: 'emp-003',
    leaveType: 'Sick',
    startDate: daysAgo(5),
    endDate: daysAgo(4),
    reason: 'Flu symptoms, need rest',
    status: 'Approved',
    createdAt: daysAgo(6),
  },
  {
    id: 'leave-003',
    employeeId: 'emp-005',
    leaveType: 'Personal',
    startDate: daysAgo(-3),
    endDate: daysAgo(-3),
    reason: 'Personal appointment',
    status: 'Pending',
    createdAt: daysAgo(1),
  },
  {
    id: 'leave-004',
    employeeId: 'emp-002',
    leaveType: 'Casual',
    startDate: daysAgo(15),
    endDate: daysAgo(15),
    reason: 'Moving to new apartment',
    status: 'Approved',
    createdAt: daysAgo(20),
  },
  {
    id: 'leave-005',
    employeeId: 'emp-003',
    leaveType: 'Vacation',
    startDate: daysAgo(-20),
    endDate: daysAgo(-25),
    reason: 'Annual leave for travel',
    status: 'Rejected',
    createdAt: daysAgo(2),
  },
  {
    id: 'leave-006',
    employeeId: 'emp-005',
    leaveType: 'Sick',
    startDate: daysAgo(30),
    endDate: daysAgo(28),
    reason: 'Medical procedure recovery',
    status: 'Approved',
    createdAt: daysAgo(35),
  },
];
