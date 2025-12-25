import { useState, useMemo } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useEmployees, useAttendance } from '@/hooks/useSupabaseData';
import { useAuth } from '@/context/AuthContext';
import { formatTime, formatDate, formatDuration, toInputDateTime, fromInputDateTime } from '@/lib/dateUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Play, Square, Pencil, Trash2, X, ChevronDown, ChevronUp, Eye } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Tables } from '@/integrations/supabase/types';
import { format, parseISO, startOfMonth, endOfMonth, startOfDay, endOfDay, isWithinInterval } from 'date-fns';

type AttendanceWithEmployee = Tables<'attendance_entries'> & {
  employees?: { name: string; email: string } | null;
};

interface DailySummary {
  date: string;
  employeeId: string;
  employeeName: string;
  entries: AttendanceWithEmployee[];
  totalDuration: number;
  firstClockIn: string;
  lastClockOut: string | null;
  hasActiveEntry: boolean;
}

type FilterType = 'none' | 'date' | 'month';

export default function Attendance() {
  const { employees, loading: empLoading } = useEmployees();
  const { 
    entries: attendance, 
    loading: attLoading,
    clockIn, 
    clockOut, 
    getOpenEntry,
    updateEntry,
    deleteEntry 
  } = useAttendance();
  const { isAdmin, employeeId } = useAuth();
  const { toast } = useToast();
  
  const [selectedEmployee, setSelectedEmployee] = useState<string>('all');
  const [editEntry, setEditEntry] = useState<AttendanceWithEmployee | null>(null);
  const [editForm, setEditForm] = useState({ clockIn: '', clockOut: '' });
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  
  // Filter states
  const [filterType, setFilterType] = useState<FilterType>('none');
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterMonth, setFilterMonth] = useState<string>('');

  const loading = empLoading || attLoading;

  const activeEmployees = employees.filter(e => e.status === 'active');
  
  // Filter based on admin status
  const displayEmployees = isAdmin 
    ? activeEmployees 
    : activeEmployees.filter(e => e.id === employeeId);
  
  const filteredAttendance = useMemo(() => {
    return attendance
      .filter(a => selectedEmployee === 'all' || a.employee_id === selectedEmployee)
      .filter(a => isAdmin || a.employee_id === employeeId)
      .filter(a => {
        if (!isAdmin || filterType === 'none') return true;
        
        const entryDate = new Date(a.clock_in);
        
        if (filterType === 'date' && filterDate) {
          const selectedDate = parseISO(filterDate);
          return isWithinInterval(entryDate, {
            start: startOfDay(selectedDate),
            end: endOfDay(selectedDate),
          });
        }
        
        if (filterType === 'month' && filterMonth) {
          const selectedMonth = parseISO(filterMonth + '-01');
          return isWithinInterval(entryDate, {
            start: startOfMonth(selectedMonth),
            end: endOfMonth(selectedMonth),
          });
        }
        
        return true;
      });
  }, [attendance, selectedEmployee, isAdmin, employeeId, filterType, filterDate, filterMonth]);

  // Group attendance by employee and date for admin summary view
  const dailySummaries = useMemo((): DailySummary[] => {
    if (!isAdmin) return [];
    
    const grouped = new Map<string, DailySummary>();
    
    filteredAttendance.forEach((entry) => {
      const dateKey = format(new Date(entry.clock_in), 'yyyy-MM-dd');
      const key = `${entry.employee_id}-${dateKey}`;
      const employee = (entry as any).employees;
      
      if (!grouped.has(key)) {
        grouped.set(key, {
          date: dateKey,
          employeeId: entry.employee_id,
          employeeName: employee?.name || 'Unknown',
          entries: [],
          totalDuration: 0,
          firstClockIn: entry.clock_in,
          lastClockOut: entry.clock_out,
          hasActiveEntry: !entry.clock_out,
        });
      }
      
      const summary = grouped.get(key)!;
      summary.entries.push(entry);
      summary.totalDuration += entry.worked_duration || 0;
      
      if (new Date(entry.clock_in) < new Date(summary.firstClockIn)) {
        summary.firstClockIn = entry.clock_in;
      }
      if (entry.clock_out) {
        if (!summary.lastClockOut || new Date(entry.clock_out) > new Date(summary.lastClockOut)) {
          summary.lastClockOut = entry.clock_out;
        }
      }
      if (!entry.clock_out) {
        summary.hasActiveEntry = true;
      }
    });
    
    return Array.from(grouped.values()).sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [filteredAttendance, isAdmin]);

  const toggleDayExpanded = (key: string) => {
    setExpandedDays(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const clearFilters = () => {
    setFilterType('none');
    setFilterDate('');
    setFilterMonth('');
  };

  const handleClockIn = async (empId: string) => {
    const { error } = await clockIn(empId);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Clocked in successfully" });
    }
  };

  const handleClockOut = async (entryId: string) => {
    const { error } = await clockOut(entryId);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Clocked out successfully" });
    }
  };

  const handleEdit = (entry: AttendanceWithEmployee) => {
    setEditEntry(entry);
    setEditForm({
      clockIn: toInputDateTime(entry.clock_in),
      clockOut: entry.clock_out ? toInputDateTime(entry.clock_out) : '',
    });
  };

  const handleSaveEdit = async () => {
    if (!editEntry) return;
    
    const { error } = await updateEntry(editEntry.id, {
      clock_in: fromInputDateTime(editForm.clockIn),
      clock_out: editForm.clockOut ? fromInputDateTime(editForm.clockOut) : null,
    });
    
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Entry updated successfully" });
      setEditEntry(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this entry?')) {
      const { error } = await deleteEntry(id);
      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Entry deleted" });
      }
    }
  };

  if (loading) {
    return (
      <AppLayout title="Attendance & Time Tracking">
        <div className="space-y-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Attendance & Time Tracking">
      <div className="space-y-4 sm:space-y-6">
        {/* Clock In/Out Panel */}
        <div className="bg-card border border-border p-3 sm:p-4">
          <h2 className="font-semibold text-sm sm:text-base mb-3 sm:mb-4">Quick Clock In/Out</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
            {displayEmployees.map((employee) => {
              const openEntry = getOpenEntry(employee.id);
              const isClockedIn = !!openEntry;
              
              return (
                <div 
                  key={employee.id} 
                  className="flex items-center justify-between p-2 sm:p-3 border border-border bg-background gap-2"
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                    <div className={`h-7 w-7 sm:h-8 sm:w-8 flex items-center justify-center flex-shrink-0 ${isClockedIn ? 'bg-primary' : 'bg-muted'}`}>
                      <span className={`font-mono text-[10px] sm:text-xs ${isClockedIn ? 'text-primary-foreground' : 'text-foreground'}`}>
                        {employee.name.split(' ').map(n => n[0]).join('')}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{employee.name}</p>
                      {isClockedIn && (
                        <p className="text-[10px] sm:text-xs text-muted-foreground font-mono">
                          In: {formatTime(openEntry.clock_in)}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={isClockedIn ? 'outline' : 'default'}
                    onClick={() => isClockedIn ? handleClockOut(openEntry.id) : handleClockIn(employee.id)}
                    className="flex-shrink-0 h-7 sm:h-8 px-2 sm:px-3 text-xs"
                  >
                    {isClockedIn ? (
                      <>
                        <Square className="h-3 w-3 mr-1" />
                        Out
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 mr-1" />
                        In
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Attendance Logs */}
        <div className="space-y-3 sm:space-y-4">
        <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-semibold text-sm sm:text-base">Attendance Logs</h2>
              {isAdmin && (
                <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                  <SelectTrigger className="w-full sm:w-48">
                    <SelectValue placeholder="Filter by employee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Employees</SelectItem>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>{emp.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            
            {/* Date/Month Filters for Admin */}
            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <Select value={filterType} onValueChange={(v) => setFilterType(v as FilterType)}>
                  <SelectTrigger className="w-32 sm:w-36">
                    <SelectValue placeholder="Filter type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Filter</SelectItem>
                    <SelectItem value="date">By Date</SelectItem>
                    <SelectItem value="month">By Month</SelectItem>
                  </SelectContent>
                </Select>
                
                {filterType === 'date' && (
                  <Input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="w-40"
                  />
                )}
                
                {filterType === 'month' && (
                  <Input
                    type="month"
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    className="w-40"
                  />
                )}
                
                {filterType !== 'none' && (
                  <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 px-2">
                    <X className="h-4 w-4 mr-1" />
                    Clear
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Admin Summary View - One entry per employee per day */}
          {isAdmin && (
            <div className="space-y-2">
              {dailySummaries.map((summary) => {
                const key = `${summary.employeeId}-${summary.date}`;
                const isExpanded = expandedDays.has(key);
                const hasMultipleEntries = summary.entries.length > 1;
                
                return (
                  <div key={key} className="bg-card border border-border">
                    {/* Summary Row */}
                    <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-8 w-8 flex items-center justify-center bg-muted flex-shrink-0">
                          <span className="font-mono text-xs">
                            {summary.employeeName.split(' ').map(n => n[0]).join('')}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{summary.employeeName}</p>
                          <p className="text-xs text-muted-foreground font-mono">{format(parseISO(summary.date), 'MMM dd, yyyy')}</p>
                        </div>
                      </div>
                      
                      <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                        <div className="text-xs font-mono text-muted-foreground">
                          {formatTime(summary.firstClockIn)} — {summary.lastClockOut ? formatTime(summary.lastClockOut) : '--:--'}
                        </div>
                        <div className="flex items-center gap-2">
                          {summary.hasActiveEntry ? (
                            <span className="status-badge status-active text-[10px]">Active</span>
                          ) : (
                            <span className="text-sm font-mono font-medium">{formatDuration(summary.totalDuration)}</span>
                          )}
                          {hasMultipleEntries && (
                            <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5">
                              {summary.entries.length} entries
                            </span>
                          )}
                        </div>
                        {hasMultipleEntries && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleDayExpanded(key)}
                            className="h-7 px-2 text-xs"
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            {isExpanded ? 'Hide' : 'View All'}
                            {isExpanded ? <ChevronUp className="h-3 w-3 ml-1" /> : <ChevronDown className="h-3 w-3 ml-1" />}
                          </Button>
                        )}
                        {!hasMultipleEntries && (
                          <div className="flex items-center gap-1">
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleEdit(summary.entries[0])}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleDelete(summary.entries[0].id)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Expanded Entries */}
                    {isExpanded && hasMultipleEntries && (
                      <div className="border-t border-border bg-muted/30">
                        <div className="p-2 sm:p-3 space-y-2">
                          {summary.entries.map((entry, idx) => (
                            <div key={entry.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 bg-background border border-border">
                              <div className="flex items-center gap-3">
                                <span className="text-xs text-muted-foreground font-mono w-6">#{idx + 1}</span>
                                <span className="text-xs font-mono">
                                  {formatTime(entry.clock_in)} — {entry.clock_out ? formatTime(entry.clock_out) : '--:--'}
                                </span>
                                {!entry.clock_out && (
                                  <span className="status-badge status-active text-[10px]">Active</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 justify-end">
                                <span className="text-xs font-mono">{formatDuration(entry.worked_duration || 0)}</span>
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => handleEdit(entry)}>
                                    <Pencil className="h-3 w-3" />
                                  </Button>
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => handleDelete(entry.id)}>
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {dailySummaries.length === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">No attendance records found</div>
              )}
            </div>
          )}

          {/* Employee View - All entries (non-admin) */}
          {!isAdmin && (
            <>
              {/* Mobile Cards View */}
              <div className="block md:hidden space-y-2">
                {filteredAttendance.map((entry) => {
                  const employee = (entry as any).employees;
                  return (
                    <div key={entry.id} className="bg-card border border-border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{employee?.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{formatDate(entry.clock_in)}</p>
                        </div>
                        {entry.clock_out ? (
                          <span className="text-xs font-mono font-medium">{formatDuration(entry.worked_duration || 0)}</span>
                        ) : (
                          <span className="status-badge status-active text-[10px]">Active</span>
                        )}
                      </div>
                      <div className="mt-2 text-xs font-mono text-muted-foreground">
                        {formatTime(entry.clock_in)} — {formatTime(entry.clock_out)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block bg-card border border-border overflow-x-auto">
                <table className="w-full min-w-[600px]">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="table-header text-left px-4 py-3">Employee</th>
                      <th className="table-header text-left px-4 py-3">Date</th>
                      <th className="table-header text-left px-4 py-3">Clock In</th>
                      <th className="table-header text-left px-4 py-3">Clock Out</th>
                      <th className="table-header text-left px-4 py-3">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredAttendance.map((entry) => {
                      const employee = (entry as any).employees;
                      return (
                        <tr key={entry.id} className="hover:bg-muted/50">
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium">{employee?.name}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm font-mono">{formatDate(entry.clock_in)}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm font-mono">{formatTime(entry.clock_in)}</span>
                          </td>
                          <td className="px-4 py-3">
                            {entry.clock_out ? (
                              <span className="text-sm font-mono">{formatTime(entry.clock_out)}</span>
                            ) : (
                              <span className="status-badge status-active">Active</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm font-mono">{formatDuration(entry.worked_duration || 0)}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Edit Dialog */}
        <Dialog open={!!editEntry} onOpenChange={() => setEditEntry(null)}>
          <DialogContent className="max-w-[95vw] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Edit Time Entry</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Clock In</Label>
                <Input
                  type="datetime-local"
                  value={editForm.clockIn}
                  onChange={(e) => setEditForm(prev => ({ ...prev, clockIn: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Clock Out</Label>
                <Input
                  type="datetime-local"
                  value={editForm.clockOut}
                  onChange={(e) => setEditForm(prev => ({ ...prev, clockOut: e.target.value }))}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setEditEntry(null)}>Cancel</Button>
                <Button onClick={handleSaveEdit}>Save</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
