import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/layout/AppLayout';
import { useEmployees, useAttendance, useLeaveRequests } from '@/hooks/useSupabaseData';
import { useAuth } from '@/context/AuthContext';
import { formatDuration, isSameDay, formatTime } from '@/lib/dateUtils';
import { Users, Clock, Calendar, TrendingUp, Play, Square } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function Dashboard() {
  const { employees, loading: empLoading } = useEmployees();
  const { entries: attendance, getOpenEntry, clockIn, clockOut, loading: attLoading } = useAttendance();
  const { requests: leaveRequests, loading: leaveLoading } = useLeaveRequests();
  const { isAdmin, employeeId } = useAuth();
  const { toast } = useToast();
  const [showClockOutConfirm, setShowClockOutConfirm] = useState(false);
  const [presentTodayData, setPresentTodayData] = useState<{ employee_id: string; is_currently_active: boolean }[]>([]);
  const loading = empLoading || attLoading || leaveLoading;

  // Fetch present today data using the database function (bypasses RLS)
  useEffect(() => {
    const fetchPresentToday = async () => {
      const { data, error } = await supabase.rpc('get_present_today');
      if (!error && data) {
        setPresentTodayData(data);
      }
    };
    fetchPresentToday();
    
    // Refresh every 30 seconds
    const interval = setInterval(fetchPresentToday, 30000);
    return () => clearInterval(interval);
  }, [attendance]); // Re-fetch when attendance changes
  
  const today = new Date();
  const activeEmployees = employees.filter(e => e.status === 'active');
  const todayAttendance = attendance.filter(a => isSameDay(new Date(a.clock_in), today));
  const clockedIn = activeEmployees.filter(e => getOpenEntry(e.id));
  const pendingLeaves = leaveRequests.filter(l => l.status === 'Pending');
  
  const todayTotalMinutes = todayAttendance.reduce((sum, a) => sum + (a.worked_duration || 0), 0);

  // Admin-only stats
  const adminStats = [
    { 
      label: 'Active Employees', 
      value: activeEmployees.length, 
      total: employees.length,
      icon: Users 
    },
    { 
      label: 'Currently Clocked In', 
      value: clockedIn.length, 
      total: activeEmployees.length,
      icon: Clock 
    },
    { 
      label: 'Pending Leave Requests', 
      value: pendingLeaves.length, 
      icon: Calendar 
    },
    { 
      label: 'Hours Logged Today', 
      value: formatDuration(todayTotalMinutes), 
      icon: TrendingUp 
    },
  ];

  // Employee-only stats (their own data)
  const myTodayAttendance = todayAttendance.filter(a => a.employee_id === employeeId);
  const myTodayMinutes = myTodayAttendance.reduce((sum, a) => sum + (a.worked_duration || 0), 0);
  const myPendingLeaves = leaveRequests.filter(l => l.status === 'Pending' && l.employee_id === employeeId);

  const employeeStats = [
    { 
      label: 'Sessions', 
      value: myTodayAttendance.length, 
      icon: Clock 
    },
    { 
      label: 'Hours', 
      value: formatDuration(myTodayMinutes), 
      icon: TrendingUp 
    },
    { 
      label: 'Pending Leaves', 
      value: myPendingLeaves.length, 
      icon: Calendar 
    },
  ];

  const stats = isAdmin ? adminStats : employeeStats;

  if (loading) {
    return (
      <AppLayout title="Dashboard">
        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-20 sm:h-24" />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  const currentEmployee = employees.find(e => e.id === employeeId);
  const openEntry = employeeId ? getOpenEntry(employeeId) : null;
  const isClockedIn = !!openEntry;

  const handleClockIn = async () => {
    if (!employeeId) return;
    const { error } = await clockIn(employeeId);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Clocked in successfully" });
    }
  };

  const handleClockOut = async () => {
    if (!openEntry) return;
    const { error } = await clockOut(openEntry.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Clocked out successfully" });
    }
    setShowClockOutConfirm(false);
  };

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-4 sm:space-y-6">
        {/* Employee Clock In/Out Toggle */}
        {!isAdmin && employeeId && currentEmployee && (
          <div className="bg-card border border-border p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold text-sm sm:text-base mb-1">Your Attendance</h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {isClockedIn 
                    ? `Clocked in since ${formatTime(openEntry.clock_in)}` 
                    : 'You are currently not clocked in'}
                </p>
              </div>
              <Button
                size="lg"
                variant={isClockedIn ? 'outline' : 'default'}
                onClick={isClockedIn ? () => setShowClockOutConfirm(true) : handleClockIn}
                className="w-full sm:w-auto"
              >
                {isClockedIn ? (
                  <>
                    <Square className="h-4 w-4 mr-2" />
                    Clock Out
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    Clock In
                  </>
                )}
              </Button>

              <AlertDialog open={showClockOutConfirm} onOpenChange={setShowClockOutConfirm}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Confirm Clock Out</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to clock out? Your work session will be recorded.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleClockOut}>Clock Out</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-card border border-border p-3 sm:p-4">
              <div className="flex items-start justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs uppercase tracking-wider text-muted-foreground mb-1 truncate">
                    {stat.label}
                  </p>
                  <p className="text-lg sm:text-2xl font-mono font-semibold">
                    {stat.value}
                    {'total' in stat && typeof stat.total === 'number' && (
                      <span className="text-muted-foreground text-xs sm:text-sm">/{stat.total}</span>
                    )}
                  </p>
                </div>
                <stat.icon className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground flex-shrink-0" />
              </div>
            </div>
          ))}
        </div>

        {isAdmin ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Today's Activity - Admin Only */}
            <div className="bg-card border border-border">
              <div className="border-b border-border px-3 sm:px-4 py-3">
                <h2 className="font-semibold text-sm sm:text-base">Today's Activity</h2>
              </div>
              <div className="divide-y divide-border">
                {todayAttendance.length === 0 ? (
                  <p className="p-3 sm:p-4 text-muted-foreground text-sm">No attendance records today</p>
                ) : (
                  todayAttendance.slice(0, 5).map((entry) => {
                    const employee = entry.employees;
                    return (
                      <div key={entry.id} className="px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <div className="h-7 w-7 sm:h-8 sm:w-8 bg-muted flex items-center justify-center flex-shrink-0">
                            <span className="font-mono text-[10px] sm:text-xs">
                              {employee?.name?.split(' ').map(n => n[0]).join('') || '?'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-medium truncate">{employee?.name}</p>
                            <p className="text-[10px] sm:text-xs text-muted-foreground font-mono">
                              {formatTime(entry.clock_in)} — {formatTime(entry.clock_out)}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs sm:text-sm flex-shrink-0">
                          {entry.clock_out ? formatDuration(entry.worked_duration || 0) : (
                            <span className="status-badge status-active text-[10px] sm:text-xs">Active</span>
                          )}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Pending Leave Requests - Admin Only */}
            <div className="bg-card border border-border">
              <div className="border-b border-border px-3 sm:px-4 py-3">
                <h2 className="font-semibold text-sm sm:text-base">Pending Leave Requests</h2>
              </div>
              <div className="divide-y divide-border">
                {pendingLeaves.length === 0 ? (
                  <p className="p-3 sm:p-4 text-muted-foreground text-sm">No pending requests</p>
                ) : (
                  pendingLeaves.map((leave) => {
                    const employee = leave.employees;
                    return (
                      <div key={leave.id} className="px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium truncate">{employee?.name}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground truncate">
                            {leave.leave_type} · {leave.reason?.slice(0, 20)}...
                          </p>
                        </div>
                        <span className="status-badge status-pending text-[10px] sm:text-xs flex-shrink-0">{leave.status}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Employee's Own Activity */}
            <div className="bg-card border border-border">
              <div className="border-b border-border px-3 sm:px-4 py-3">
                <h2 className="font-semibold text-sm sm:text-base">My Activity</h2>
              </div>
              <div className="divide-y divide-border">
                {myTodayAttendance.length === 0 ? (
                  <p className="p-3 sm:p-4 text-muted-foreground text-sm">No attendance records today</p>
                ) : (
                  myTodayAttendance.map((entry) => (
                    <div key={entry.id} className="px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] sm:text-xs text-muted-foreground font-mono">
                          {formatTime(entry.clock_in)} — {formatTime(entry.clock_out)}
                        </p>
                      </div>
                      <span className="font-mono text-xs sm:text-sm flex-shrink-0">
                        {entry.clock_out ? formatDuration(entry.worked_duration || 0) : (
                          <span className="status-badge status-active text-[10px] sm:text-xs">Active</span>
                        )}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Who's Present Today - visible to employees */}
            <div className="bg-card border border-border">
              <div className="border-b border-border px-3 sm:px-4 py-3">
                <h2 className="font-semibold text-sm sm:text-base">Who's Present</h2>
              </div>
              <div className="p-3 sm:p-4">
                {(() => {
                  const presentToday = activeEmployees.filter(e => 
                    presentTodayData.some(p => p.employee_id === e.id)
                  );
                  return presentToday.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No one has clocked in</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {presentToday.map((employee) => {
                        const presenceData = presentTodayData.find(p => p.employee_id === employee.id);
                        const isCurrentlyActive = presenceData?.is_currently_active || false;
                        return (
                          <div key={employee.id} className="flex items-center gap-2 bg-muted px-2 sm:px-3 py-1.5 sm:py-2">
                            <div className="h-6 w-6 sm:h-7 sm:w-7 bg-primary flex items-center justify-center">
                              <span className="text-primary-foreground font-mono text-[10px] sm:text-xs">
                                {employee.name.split(' ').map(n => n[0]).join('')}
                              </span>
                            </div>
                            <span className="text-xs sm:text-sm font-medium truncate flex-1 min-w-0">{employee.name}</span>
                            {isCurrentlyActive && (
                              <span className="status-badge status-active text-[10px] sm:text-xs">Active</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* Currently Clocked In - Admin Only */}
        {isAdmin && (
          <div className="bg-card border border-border">
            <div className="border-b border-border px-3 sm:px-4 py-3">
              <h2 className="font-semibold text-sm sm:text-base">Currently Working</h2>
            </div>
            <div className="p-3 sm:p-4">
              {clockedIn.length === 0 ? (
                <p className="text-muted-foreground text-sm">No employees currently clocked in</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {clockedIn.map((employee) => {
                    const entry = getOpenEntry(employee.id);
                    return (
                      <div key={employee.id} className="flex items-center gap-2 bg-muted px-2 sm:px-3 py-1.5 sm:py-2">
                        <div className="h-5 w-5 sm:h-6 sm:w-6 bg-primary flex items-center justify-center">
                          <span className="text-primary-foreground font-mono text-[10px] sm:text-xs">
                            {employee.name.split(' ').map(n => n[0]).join('')}
                          </span>
                        </div>
                        <span className="text-xs sm:text-sm font-medium">{employee.name}</span>
                        <span className="text-[10px] sm:text-xs text-muted-foreground font-mono hidden xs:inline">
                          since {formatTime(entry?.clock_in || null)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
