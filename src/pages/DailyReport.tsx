import { useState, useMemo } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useEmployees, useAttendance } from '@/hooks/useSupabaseData';
import { useAuth } from '@/context/AuthContext';
import { 
  formatTime12h, 
  formatDate, 
  formatDuration, 
  isSameDay,
  calculateLunchOverlap,
  isWeekend,
  EXPECTED_WORK_DURATION
} from '@/lib/dateUtils';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Calendar, ChevronLeft, ChevronRight, Eye, Search, Filter, X } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import { Tables } from '@/integrations/supabase/types';

type Employee = Tables<'employees'>;
type AttendanceEntry = Tables<'attendance_entries'>;

type AttendanceStatus = 'Present' | 'Partial' | 'Absent' | 'Weekend';

interface EmployeeLog {
  type: 'IN' | 'OUT';
  timestamp: Date;
}

interface DailyReportEntry {
  employeeId: string;
  employeeName: string;
  status: AttendanceStatus;
  date: Date;
  inTime: Date | null;
  outTime: Date | null;
  totalDuration: number | null; // minutes
  workDuration: number | null; // minutes
  difference: number | null; // minutes (positive = overtime, negative = undertime)
  logs: EmployeeLog[];
}

const DailyReport = () => {
  const { isAdmin } = useAuth();
  const { employees, loading: employeesLoading } = useEmployees();
  const { entries, loading: entriesLoading } = useAttendance();
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [viewLogsEmployee, setViewLogsEmployee] = useState<DailyReportEntry | null>(null);
  
  // Filter states
  const [searchName, setSearchName] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | 'All'>('All');
  const [inTimeFrom, setInTimeFrom] = useState('');
  const [inTimeTo, setInTimeTo] = useState('');
  const [outTimeFrom, setOutTimeFrom] = useState('');
  const [outTimeTo, setOutTimeTo] = useState('');
  const [minWorkDuration, setMinWorkDuration] = useState('');
  const [maxWorkDuration, setMaxWorkDuration] = useState('');
  const [differenceFilter, setDifferenceFilter] = useState<'All' | 'Overtime' | 'Undertime' | 'OnTime'>('All');

  const loading = employeesLoading || entriesLoading;

  // Generate daily report for all employees
  const dailyReport = useMemo((): DailyReportEntry[] => {
    const reportDate = new Date(selectedDate);
    const isWeekendDay = isWeekend(reportDate);

    return employees
      .filter(emp => emp.status === 'active')
      .map(employee => {
        // Get all attendance entries for this employee on selected date
        const employeeEntries = entries.filter(entry => 
          entry.employee_id === employee.id && 
          isSameDay(entry.clock_in, selectedDate)
        );

        // Build logs array
        const logs: EmployeeLog[] = [];
        employeeEntries.forEach(entry => {
          logs.push({ type: 'IN', timestamp: new Date(entry.clock_in) });
          if (entry.clock_out) {
            logs.push({ type: 'OUT', timestamp: new Date(entry.clock_out) });
          }
        });
        
        // Sort logs by timestamp
        logs.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

        // Determine status
        let status: AttendanceStatus;
        if (isWeekendDay) {
          status = 'Weekend';
        } else if (logs.length === 0) {
          status = 'Absent';
        } else {
          const hasIn = logs.some(l => l.type === 'IN');
          const hasOut = logs.some(l => l.type === 'OUT');
          if (hasIn && hasOut) {
            status = 'Present';
          } else {
            status = 'Partial';
          }
        }

        // Calculate times
        const firstIn = logs.find(l => l.type === 'IN')?.timestamp || null;
        const lastOut = [...logs].reverse().find(l => l.type === 'OUT')?.timestamp || null;

        // Calculate durations
        let totalDuration: number | null = null;
        let workDuration: number | null = null;
        let difference: number | null = null;

        if (firstIn && lastOut) {
          totalDuration = Math.round((lastOut.getTime() - firstIn.getTime()) / 60000);
          
          // Calculate lunch overlap
          const lunchOverlap = calculateLunchOverlap(firstIn, lastOut);
          workDuration = totalDuration - lunchOverlap;
          
          difference = workDuration - EXPECTED_WORK_DURATION;
        }

        return {
          employeeId: employee.id,
          employeeName: employee.name,
          status,
          date: reportDate,
          inTime: firstIn,
          outTime: lastOut,
          totalDuration,
          workDuration,
          difference,
          logs,
        };
      })
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  }, [employees, entries, selectedDate]);

  // Apply filters to the daily report
  const filteredReport = useMemo(() => {
    return dailyReport.filter(entry => {
      // Name filter
      if (searchName && !entry.employeeName.toLowerCase().includes(searchName.toLowerCase())) {
        return false;
      }
      
      // Status filter
      if (statusFilter !== 'All' && entry.status !== statusFilter) {
        return false;
      }
      
      // In Time filter (convert to minutes from midnight for comparison)
      if (inTimeFrom && entry.inTime) {
        const filterTime = inTimeFrom.split(':').map(Number);
        const filterMinutes = filterTime[0] * 60 + filterTime[1];
        const entryMinutes = entry.inTime.getHours() * 60 + entry.inTime.getMinutes();
        if (entryMinutes < filterMinutes) return false;
      }
      if (inTimeTo && entry.inTime) {
        const filterTime = inTimeTo.split(':').map(Number);
        const filterMinutes = filterTime[0] * 60 + filterTime[1];
        const entryMinutes = entry.inTime.getHours() * 60 + entry.inTime.getMinutes();
        if (entryMinutes > filterMinutes) return false;
      }
      
      // Out Time filter
      if (outTimeFrom && entry.outTime) {
        const filterTime = outTimeFrom.split(':').map(Number);
        const filterMinutes = filterTime[0] * 60 + filterTime[1];
        const entryMinutes = entry.outTime.getHours() * 60 + entry.outTime.getMinutes();
        if (entryMinutes < filterMinutes) return false;
      }
      if (outTimeTo && entry.outTime) {
        const filterTime = outTimeTo.split(':').map(Number);
        const filterMinutes = filterTime[0] * 60 + filterTime[1];
        const entryMinutes = entry.outTime.getHours() * 60 + entry.outTime.getMinutes();
        if (entryMinutes > filterMinutes) return false;
      }
      
      // Work Duration filter (in minutes)
      if (minWorkDuration && entry.workDuration !== null) {
        const minMinutes = parseInt(minWorkDuration) * 60;
        if (entry.workDuration < minMinutes) return false;
      }
      if (maxWorkDuration && entry.workDuration !== null) {
        const maxMinutes = parseInt(maxWorkDuration) * 60;
        if (entry.workDuration > maxMinutes) return false;
      }
      
      // Difference filter
      if (differenceFilter !== 'All' && entry.difference !== null) {
        if (differenceFilter === 'Overtime' && entry.difference <= 0) return false;
        if (differenceFilter === 'Undertime' && entry.difference >= 0) return false;
        if (differenceFilter === 'OnTime' && Math.abs(entry.difference) > 15) return false; // Within 15 min tolerance
      }
      
      return true;
    });
  }, [dailyReport, searchName, statusFilter, inTimeFrom, inTimeTo, outTimeFrom, outTimeTo, minWorkDuration, maxWorkDuration, differenceFilter]);

  const clearAllFilters = () => {
    setSearchName('');
    setStatusFilter('All');
    setInTimeFrom('');
    setInTimeTo('');
    setOutTimeFrom('');
    setOutTimeTo('');
    setMinWorkDuration('');
    setMaxWorkDuration('');
    setDifferenceFilter('All');
  };

  const hasActiveFilters = searchName || statusFilter !== 'All' || inTimeFrom || inTimeTo || 
    outTimeFrom || outTimeTo || minWorkDuration || maxWorkDuration || differenceFilter !== 'All';

  const handlePreviousDay = () => {
    const date = new Date(selectedDate);
    date.setDate(date.getDate() - 1);
    setSelectedDate(format(date, 'yyyy-MM-dd'));
  };

  const handleNextDay = () => {
    const date = new Date(selectedDate);
    date.setDate(date.getDate() + 1);
    setSelectedDate(format(date, 'yyyy-MM-dd'));
  };

  const handleToday = () => {
    setSelectedDate(format(new Date(), 'yyyy-MM-dd'));
  };

  const getStatusBadge = (status: AttendanceStatus) => {
    const variants: Record<AttendanceStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      Present: 'default',
      Partial: 'secondary',
      Absent: 'destructive',
      Weekend: 'outline',
    };
    return <Badge variant={variants[status]}>{status}</Badge>;
  };

  const getDifferenceDisplay = (difference: number | null) => {
    if (difference === null) return '—';
    const formatted = formatDuration(Math.abs(difference));
    if (difference > 0) {
      return <span className="text-green-600 dark:text-green-400">+{formatted}</span>;
    } else if (difference < 0) {
      return <span className="text-red-600 dark:text-red-400">-{formatted}</span>;
    }
    return <span className="text-muted-foreground">0m</span>;
  };

  if (loading) {
    return (
      <AppLayout title="Employees Report">
        <div className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Employees Report">
      <div className="space-y-6">
        {/* Date Navigation */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" onClick={handlePreviousDay}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-auto"
                  />
                </div>
                <Button variant="outline" size="icon" onClick={handleNextDay}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex items-center gap-4">
                <Button variant="secondary" onClick={handleToday}>Today</Button>
                <div className="text-sm text-muted-foreground">
                  {formatDate(selectedDate)} • {format(new Date(selectedDate), 'EEEE')}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Present</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {dailyReport.filter(r => r.status === 'Present').length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Partial</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                {dailyReport.filter(r => r.status === 'Partial').length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Absent</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                {dailyReport.filter(r => r.status === 'Absent').length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Weekend</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-muted-foreground">
                {dailyReport.filter(r => r.status === 'Weekend').length}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Filters Section */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filters
              </CardTitle>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                  <X className="h-4 w-4 mr-1" />
                  Clear All
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Name Search */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Search Name</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search employee..."
                    value={searchName}
                    onChange={(e) => setSearchName(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              {/* Status Filter */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Status</label>
                <Select value={statusFilter} onValueChange={(val) => setStatusFilter(val as AttendanceStatus | 'All')}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Statuses</SelectItem>
                    <SelectItem value="Present">Present</SelectItem>
                    <SelectItem value="Partial">Partial</SelectItem>
                    <SelectItem value="Absent">Absent</SelectItem>
                    <SelectItem value="Weekend">Weekend</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Difference Filter */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Time Difference</label>
                <Select value={differenceFilter} onValueChange={(val) => setDifferenceFilter(val as 'All' | 'Overtime' | 'Undertime' | 'OnTime')}>
                  <SelectTrigger>
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All</SelectItem>
                    <SelectItem value="Overtime">Overtime (+)</SelectItem>
                    <SelectItem value="Undertime">Undertime (-)</SelectItem>
                    <SelectItem value="OnTime">On Time (±15m)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* In Time Range */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">In Time Range</label>
                <div className="flex gap-2">
                  <Input
                    type="time"
                    value={inTimeFrom}
                    onChange={(e) => setInTimeFrom(e.target.value)}
                    className="w-full"
                    placeholder="From"
                  />
                  <Input
                    type="time"
                    value={inTimeTo}
                    onChange={(e) => setInTimeTo(e.target.value)}
                    className="w-full"
                    placeholder="To"
                  />
                </div>
              </div>

              {/* Out Time Range */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Out Time Range</label>
                <div className="flex gap-2">
                  <Input
                    type="time"
                    value={outTimeFrom}
                    onChange={(e) => setOutTimeFrom(e.target.value)}
                    className="w-full"
                    placeholder="From"
                  />
                  <Input
                    type="time"
                    value={outTimeTo}
                    onChange={(e) => setOutTimeTo(e.target.value)}
                    className="w-full"
                    placeholder="To"
                  />
                </div>
              </div>

              {/* Work Duration Range (hours) */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Work Duration (hours)</label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    value={minWorkDuration}
                    onChange={(e) => setMinWorkDuration(e.target.value)}
                    className="w-full"
                    placeholder="Min"
                    min="0"
                    max="24"
                  />
                  <Input
                    type="number"
                    value={maxWorkDuration}
                    onChange={(e) => setMaxWorkDuration(e.target.value)}
                    className="w-full"
                    placeholder="Max"
                    min="0"
                    max="24"
                  />
                </div>
              </div>
            </div>
            
            {hasActiveFilters && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-sm text-muted-foreground">
                  Showing {filteredReport.length} of {dailyReport.length} employees
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Report Table */}
        <Card>
          <CardHeader>
            <CardTitle>Employee Attendance Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>In Time</TableHead>
                    <TableHead>Out Time</TableHead>
                    <TableHead>Total Duration</TableHead>
                    <TableHead>Work Duration</TableHead>
                    <TableHead>Difference (vs 8h 30m)</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReport.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                        {hasActiveFilters ? 'No employees match the filters' : 'No employees found'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredReport.map((entry) => (
                      <TableRow key={entry.employeeId}>
                        <TableCell className="font-medium">{entry.employeeName}</TableCell>
                        <TableCell>{getStatusBadge(entry.status)}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(entry.date)}
                        </TableCell>
                        <TableCell className="font-mono">
                          {entry.inTime ? formatTime12h(entry.inTime) : '—'}
                        </TableCell>
                        <TableCell className="font-mono">
                          {entry.outTime ? formatTime12h(entry.outTime) : '—'}
                        </TableCell>
                        <TableCell className="font-mono">
                          {entry.totalDuration !== null ? formatDuration(entry.totalDuration) : '—'}
                        </TableCell>
                        <TableCell className="font-mono">
                          {entry.workDuration !== null ? formatDuration(entry.workDuration) : '—'}
                        </TableCell>
                        <TableCell className="font-mono">
                          {getDifferenceDisplay(entry.difference)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewLogsEmployee(entry)}
                            disabled={entry.logs.length === 0}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View Logs
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* View Logs Dialog */}
        <Dialog open={!!viewLogsEmployee} onOpenChange={() => setViewLogsEmployee(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                Attendance Logs - {viewLogsEmployee?.employeeName}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                {viewLogsEmployee && formatDate(viewLogsEmployee.date)}
              </div>
              {viewLogsEmployee?.logs.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">No logs available</p>
              ) : (
                <div className="space-y-2">
                  {viewLogsEmployee?.logs.map((log, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                    >
                      <Badge variant={log.type === 'IN' ? 'default' : 'secondary'}>
                        {log.type}
                      </Badge>
                      <span className="font-mono text-sm">
                        {formatTime12h(log.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default DailyReport;
