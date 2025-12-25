export type EmployeeRole = 'employee' | 'admin';
export type EmployeeStatus = 'active' | 'inactive';
export type LeaveType = 'Sick' | 'Casual' | 'Vacation' | 'Personal';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: EmployeeRole;
  status: EmployeeStatus;
  createdAt: Date;
}

export interface AttendanceEntry {
  id: string;
  employeeId: string;
  clockIn: Date;
  clockOut: Date | null;
  workedDuration: number | null; // in minutes
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  reason: string;
  status: LeaveStatus;
  createdAt: Date;
}
