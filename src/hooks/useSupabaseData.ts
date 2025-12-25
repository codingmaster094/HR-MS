import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

type Employee = Tables<'employees'>;
type AttendanceEntry = Tables<'attendance_entries'>;
type LeaveRequest = Tables<'leave_requests'>;

export const useEmployees = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('employees')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (!error && data) {
      setEmployees(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const addEmployee = async (employee: TablesInsert<'employees'>) => {
    const { data, error } = await supabase
      .from('employees')
      .insert(employee)
      .select()
      .single();
    
    if (!error && data) {
      setEmployees(prev => [data, ...prev]);
    }
    return { data, error };
  };

  const updateEmployee = async (id: string, updates: TablesUpdate<'employees'>) => {
    const { data, error } = await supabase
      .from('employees')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (!error && data) {
      setEmployees(prev => prev.map(e => e.id === id ? data : e));
    }
    return { data, error };
  };

  const deleteEmployee = async (id: string) => {
    const { error } = await supabase
      .from('employees')
      .delete()
      .eq('id', id);
    
    if (!error) {
      setEmployees(prev => prev.filter(e => e.id !== id));
    }
    return { error };
  };

  return { employees, loading, fetchEmployees, addEmployee, updateEmployee, deleteEmployee };
};

export const useAttendance = () => {
  const [entries, setEntries] = useState<(AttendanceEntry & { employees?: Employee })[]>([]);
  const [loading, setLoading] = useState(true);
  const { isAdmin, employeeId } = useAuth();

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    const query = supabase
      .from('attendance_entries')
      .select('*, employees(*)')
      .order('clock_in', { ascending: false });
    
    const { data, error } = await query;
    
    if (!error && data) {
      setEntries(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const clockIn = async (empId: string) => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Block clock-in before 9:15 AM
    if (currentHour < 9 || (currentHour === 9 && currentMinute < 15)) {
      return { data: null, error: new Error('Clock-in is not allowed before 9:15 AM') };
    }
    
    const { data, error } = await supabase
      .from('attendance_entries')
      .insert({
        employee_id: empId,
        clock_in: now.toISOString(),
        worked_duration: 0
      })
      .select('*, employees(*)')
      .single();
    
    if (!error && data) {
      setEntries(prev => [data, ...prev]);
    }
    return { data, error };
  };

  const clockOut = async (entryId: string, autoClockOut = false) => {
    const entry = entries.find(e => e.id === entryId);
    if (!entry) return { error: new Error('Entry not found') };

    let clockOutTime = new Date();
    
    // For auto clock-out, set time to 9:15 PM of the clock-in day
    if (autoClockOut) {
      const clockInDate = new Date(entry.clock_in);
      clockOutTime = new Date(clockInDate);
      clockOutTime.setHours(21, 15, 0, 0); // 9:15 PM
    }
    
    const clockInTime = new Date(entry.clock_in);
    const workedMinutes = Math.round((clockOutTime.getTime() - clockInTime.getTime()) / 60000);

    const { data, error } = await supabase
      .from('attendance_entries')
      .update({
        clock_out: clockOutTime.toISOString(),
        worked_duration: workedMinutes
      })
      .eq('id', entryId)
      .select('*, employees(*)')
      .single();
    
    if (!error && data) {
      setEntries(prev => prev.map(e => e.id === entryId ? data : e));
    }
    return { data, error };
  };

  // Auto clock-out entries after 9:15 PM
  const autoClockOutExpiredEntries = useCallback(async () => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // Only run after 9:15 PM
    if (currentHour < 21 || (currentHour === 21 && currentMinute < 15)) return;
    
    const openEntries = entries.filter(e => !e.clock_out);
    
    for (const entry of openEntries) {
      const clockInDate = new Date(entry.clock_in);
      // Only auto clock-out if clocked in today or earlier
      if (clockInDate.toDateString() === now.toDateString() || clockInDate < now) {
        await clockOut(entry.id, true);
      }
    }
  }, [entries]);

  useEffect(() => {
    autoClockOutExpiredEntries();
    
    // Check every minute for auto clock-out
    const interval = setInterval(autoClockOutExpiredEntries, 60000);
    return () => clearInterval(interval);
  }, [autoClockOutExpiredEntries]);

  const updateEntry = async (id: string, updates: TablesUpdate<'attendance_entries'>) => {
    // Recalculate worked duration if times changed
    let workedDuration = updates.worked_duration;
    if (updates.clock_in || updates.clock_out) {
      const entry = entries.find(e => e.id === id);
      const clockIn = new Date(updates.clock_in || entry?.clock_in || '');
      const clockOut = updates.clock_out ? new Date(updates.clock_out) : null;
      if (clockOut) {
        workedDuration = Math.round((clockOut.getTime() - clockIn.getTime()) / 60000);
      }
    }

    const { data, error } = await supabase
      .from('attendance_entries')
      .update({ ...updates, worked_duration: workedDuration })
      .eq('id', id)
      .select('*, employees(*)')
      .single();
    
    if (!error && data) {
      setEntries(prev => prev.map(e => e.id === id ? data : e));
    }
    return { data, error };
  };

  const deleteEntry = async (id: string) => {
    const { error } = await supabase
      .from('attendance_entries')
      .delete()
      .eq('id', id);
    
    if (!error) {
      setEntries(prev => prev.filter(e => e.id !== id));
    }
    return { error };
  };

  const getOpenEntry = (empId: string) => {
    return entries.find(e => e.employee_id === empId && !e.clock_out);
  };

  return { entries, loading, fetchEntries, clockIn, clockOut, updateEntry, deleteEntry, getOpenEntry };
};

export const useLeaveRequests = () => {
  const [requests, setRequests] = useState<(LeaveRequest & { employees?: Employee })[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('leave_requests')
      .select('*, employees(*)')
      .order('created_at', { ascending: false });
    
    if (!error && data) {
      setRequests(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const addRequest = async (request: TablesInsert<'leave_requests'>) => {
    const { data, error } = await supabase
      .from('leave_requests')
      .insert(request)
      .select('*, employees(*)')
      .single();
    
    if (!error && data) {
      setRequests(prev => [data, ...prev]);
    }
    return { data, error };
  };

  const updateRequest = async (id: string, updates: TablesUpdate<'leave_requests'>) => {
    const { data, error } = await supabase
      .from('leave_requests')
      .update(updates)
      .eq('id', id)
      .select('*, employees(*)')
      .single();
    
    if (!error && data) {
      setRequests(prev => prev.map(r => r.id === id ? data : r));
    }
    return { data, error };
  };

  return { requests, loading, fetchRequests, addRequest, updateRequest };
};
