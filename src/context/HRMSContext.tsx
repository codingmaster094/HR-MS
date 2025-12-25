import React, { createContext, useContext, useState, useCallback } from 'react';
import { Employee, AttendanceEntry, LeaveRequest, LeaveStatus } from '@/types/hrms';
import { dummyEmployees, dummyAttendance, dummyLeaveRequests } from '@/data/dummyData';

interface HRMSContextType {
  employees: Employee[];
  attendance: AttendanceEntry[];
  leaveRequests: LeaveRequest[];
  currentUser: Employee;
  
  // Employee actions
  addEmployee: (employee: Omit<Employee, 'id' | 'createdAt'>) => void;
  updateEmployee: (id: string, updates: Partial<Employee>) => void;
  toggleEmployeeStatus: (id: string) => void;
  
  // Attendance actions
  clockIn: (employeeId: string) => void;
  clockOut: (employeeId: string) => void;
  updateAttendance: (id: string, updates: Partial<AttendanceEntry>) => void;
  deleteAttendance: (id: string) => void;
  getOpenEntry: (employeeId: string) => AttendanceEntry | undefined;
  
  // Leave actions
  submitLeaveRequest: (request: Omit<LeaveRequest, 'id' | 'status' | 'createdAt'>) => void;
  updateLeaveStatus: (id: string, status: LeaveStatus) => void;
}

const HRMSContext = createContext<HRMSContextType | undefined>(undefined);

export const HRMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [employees, setEmployees] = useState<Employee[]>(dummyEmployees);
  const [attendance, setAttendance] = useState<AttendanceEntry[]>(dummyAttendance);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(dummyLeaveRequests);
  
  // Default to admin user for demo
  const currentUser = employees.find(e => e.role === 'admin') || employees[0];

  const addEmployee = useCallback((employee: Omit<Employee, 'id' | 'createdAt'>) => {
    const newEmployee: Employee = {
      ...employee,
      id: `emp-${Date.now()}`,
      createdAt: new Date(),
    };
    setEmployees(prev => [...prev, newEmployee]);
  }, []);

  const updateEmployee = useCallback((id: string, updates: Partial<Employee>) => {
    setEmployees(prev => prev.map(emp => 
      emp.id === id ? { ...emp, ...updates } : emp
    ));
  }, []);

  const toggleEmployeeStatus = useCallback((id: string) => {
    setEmployees(prev => prev.map(emp => 
      emp.id === id ? { ...emp, status: emp.status === 'active' ? 'inactive' : 'active' } : emp
    ));
  }, []);

  const getOpenEntry = useCallback((employeeId: string) => {
    return attendance.find(a => a.employeeId === employeeId && a.clockOut === null);
  }, [attendance]);

  const clockIn = useCallback((employeeId: string) => {
    const openEntry = getOpenEntry(employeeId);
    if (openEntry) return; // Already clocked in
    
    const newEntry: AttendanceEntry = {
      id: `att-${Date.now()}`,
      employeeId,
      clockIn: new Date(),
      clockOut: null,
      workedDuration: null,
    };
    setAttendance(prev => [...prev, newEntry]);
  }, [getOpenEntry]);

  const clockOut = useCallback((employeeId: string) => {
    const openEntry = getOpenEntry(employeeId);
    if (!openEntry) return; // No open entry
    
    const clockOutTime = new Date();
    const workedDuration = Math.round((clockOutTime.getTime() - openEntry.clockIn.getTime()) / 60000);
    
    setAttendance(prev => prev.map(entry => 
      entry.id === openEntry.id 
        ? { ...entry, clockOut: clockOutTime, workedDuration }
        : entry
    ));
  }, [getOpenEntry]);

  const updateAttendance = useCallback((id: string, updates: Partial<AttendanceEntry>) => {
    setAttendance(prev => prev.map(entry => {
      if (entry.id !== id) return entry;
      
      const updated = { ...entry, ...updates };
      
      // Recalculate duration if both times are set
      if (updated.clockIn && updated.clockOut) {
        updated.workedDuration = Math.round(
          (new Date(updated.clockOut).getTime() - new Date(updated.clockIn).getTime()) / 60000
        );
      }
      
      return updated;
    }));
  }, []);

  const deleteAttendance = useCallback((id: string) => {
    setAttendance(prev => prev.filter(entry => entry.id !== id));
  }, []);

  const submitLeaveRequest = useCallback((request: Omit<LeaveRequest, 'id' | 'status' | 'createdAt'>) => {
    const newRequest: LeaveRequest = {
      ...request,
      id: `leave-${Date.now()}`,
      status: 'Pending',
      createdAt: new Date(),
    };
    setLeaveRequests(prev => [...prev, newRequest]);
  }, []);

  const updateLeaveStatus = useCallback((id: string, status: LeaveStatus) => {
    setLeaveRequests(prev => prev.map(req => 
      req.id === id ? { ...req, status } : req
    ));
  }, []);

  return (
    <HRMSContext.Provider value={{
      employees,
      attendance,
      leaveRequests,
      currentUser,
      addEmployee,
      updateEmployee,
      toggleEmployeeStatus,
      clockIn,
      clockOut,
      updateAttendance,
      deleteAttendance,
      getOpenEntry,
      submitLeaveRequest,
      updateLeaveStatus,
    }}>
      {children}
    </HRMSContext.Provider>
  );
};

export const useHRMS = () => {
  const context = useContext(HRMSContext);
  if (!context) {
    throw new Error('useHRMS must be used within HRMSProvider');
  }
  return context;
};
