import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useEmployees, useLeaveRequests } from '@/hooks/useSupabaseData';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/dateUtils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Check, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const leaveTypes = ['Sick', 'Casual', 'Vacation', 'Personal'] as const;
const halfDayOptions = [
  { value: 'full', label: 'Full Day' },
  { value: 'first_half', label: 'First Half' },
  { value: 'second_half', label: 'Second Half' },
] as const;

export default function LeaveManagement() {
  const { employees, loading: empLoading } = useEmployees();
  const { requests: leaveRequests, loading: leaveLoading, addRequest, updateRequest } = useLeaveRequests();
  const { isAdmin, employeeId } = useAuth();
  const { toast } = useToast();
  
  const [isOpen, setIsOpen] = useState(false);
  const [filterEmployee, setFilterEmployee] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  
  const [formData, setFormData] = useState({
    employeeId: employeeId || '',
    leaveType: 'Casual' as typeof leaveTypes[number],
    halfDay: 'full' as 'full' | 'first_half' | 'second_half',
    startDate: '',
    endDate: '',
    reason: '',
  });

  const loading = empLoading || leaveLoading;

  const filteredRequests = leaveRequests
    .filter(r => filterEmployee === 'all' || r.employee_id === filterEmployee)
    .filter(r => filterStatus === 'all' || r.status === filterStatus)
    .filter(r => filterType === 'all' || r.leave_type === filterType)
    .filter(r => isAdmin || r.employee_id === employeeId);

  const currentYear = new Date().getFullYear();
  const minDate = `${currentYear}-01-01`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const empId = isAdmin ? formData.employeeId : employeeId;
    if (!empId) {
      toast({ title: "Error", description: "Employee not found", variant: "destructive" });
      return;
    }

    // Validate dates are not before current year
    if (formData.startDate < minDate || formData.endDate < minDate) {
      toast({ 
        title: "Invalid Date", 
        description: `Leave dates cannot be before ${currentYear}`, 
        variant: "destructive" 
      });
      return;
    }

    const { error } = await addRequest({
      employee_id: empId,
      leave_type: formData.leaveType,
      half_day: formData.halfDay,
      start_date: formData.startDate,
      end_date: formData.endDate,
      reason: formData.reason,
      status: 'Pending',
    });

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Leave request submitted" });
      setFormData({
        employeeId: employeeId || '',
        leaveType: 'Casual',
        halfDay: 'full',
        startDate: '',
        endDate: '',
        reason: '',
      });
      setIsOpen(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: 'Approved' | 'Rejected') => {
    const { error } = await updateRequest(id, { status });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Leave request ${status.toLowerCase()}` });
    }
  };

  const getStatusClass = (status: string) => {
    switch (status) {
      case 'Approved': return 'status-approved';
      case 'Rejected': return 'status-rejected';
      default: return 'status-pending';
    }
  };

  if (loading) {
    return (
      <AppLayout title="Leave Management">
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Leave Management">
      <div className="space-y-4 sm:space-y-6">
        {/* Filters and Actions */}
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {isAdmin && (
              <Select value={filterEmployee} onValueChange={setFilterEmployee}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Employee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>{emp.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Approved">Approved</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className={`w-full ${!isAdmin ? 'col-span-2 sm:col-span-1' : ''}`}>
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {leaveTypes.map((type) => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto sm:self-end" size="sm">
                <Plus className="h-4 w-4 mr-2" />
                New Request
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[95vw] sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Submit Leave Request</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                {isAdmin && (
                  <div className="space-y-2">
                    <Label>Employee</Label>
                    <Select
                      value={formData.employeeId}
                      onValueChange={(value) => setFormData(prev => ({ ...prev, employeeId: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select employee" />
                      </SelectTrigger>
                      <SelectContent>
                        {employees.filter(e => e.status === 'active').map((emp) => (
                          <SelectItem key={emp.id} value={emp.id}>{emp.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                
                <div className="space-y-2">
                  <Label>Leave Type</Label>
                  <Select
                    value={formData.leaveType}
                    onValueChange={(value: typeof leaveTypes[number]) => setFormData(prev => ({ ...prev, leaveType: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {leaveTypes.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Duration Type</Label>
                  <Select
                    value={formData.halfDay}
                    onValueChange={(value: 'full' | 'first_half' | 'second_half') => setFormData(prev => ({ ...prev, halfDay: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {halfDayOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input
                      type="date"
                      value={formData.startDate}
                      min={minDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input
                      type="date"
                      value={formData.endDate}
                      min={minDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label>Reason</Label>
                  <Textarea
                    value={formData.reason}
                    onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
                    placeholder="Describe the reason for leave..."
                    rows={3}
                    required
                  />
                </div>
                
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isAdmin && !formData.employeeId}>
                    Submit Request
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Mobile Cards View */}
        <div className="block md:hidden space-y-2">
          {filteredRequests.length === 0 ? (
            <div className="bg-card border border-border p-4 text-center text-muted-foreground text-sm">
              No leave requests found
            </div>
          ) : (
            filteredRequests.map((request) => {
              const employee = (request as any).employees;
              const days = Math.ceil(
                (new Date(request.end_date).getTime() - new Date(request.start_date).getTime()) / (1000 * 60 * 60 * 24)
              ) + 1;
              const halfDayLabel = request.half_day === 'first_half' ? '1st Half' : request.half_day === 'second_half' ? '2nd Half' : '';
              
              return (
                <div key={request.id} className="bg-card border border-border p-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{employee?.name}</p>
                      <p className="text-xs text-muted-foreground font-mono uppercase">
                        {request.leave_type}
                        {halfDayLabel && <span className="ml-1 text-info">({halfDayLabel})</span>}
                      </p>
                    </div>
                    <span className={`status-badge text-[10px] flex-shrink-0 ${getStatusClass(request.status)}`}>
                      {request.status}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-muted-foreground mb-2">
                    {formatDate(request.start_date)} → {formatDate(request.end_date)} ({days}d)
                  </div>
                  <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{request.reason}</p>
                  {request.status === 'Pending' && isAdmin && (
                    <div className="flex items-center justify-end gap-1 pt-2 border-t border-border">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => handleUpdateStatus(request.id, 'Approved')}
                      >
                        <Check className="h-3 w-3 mr-1" />
                        Approve
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => handleUpdateStatus(request.id, 'Rejected')}
                      >
                        <X className="h-3 w-3 mr-1" />
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block bg-card border border-border overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead>
              <tr className="border-b border-border">
                <th className="table-header text-left px-4 py-3">Employee</th>
                <th className="table-header text-left px-4 py-3">Type</th>
                <th className="table-header text-left px-4 py-3">Duration</th>
                <th className="table-header text-left px-4 py-3">Reason</th>
                <th className="table-header text-left px-4 py-3">Status</th>
                <th className="table-header text-left px-4 py-3">Submitted</th>
                {isAdmin && <th className="table-header text-right px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-4 py-8 text-center text-muted-foreground">
                    No leave requests found
                  </td>
                </tr>
              ) : (
                filteredRequests.map((request) => {
                  const employee = (request as any).employees;
                  const days = Math.ceil(
                    (new Date(request.end_date).getTime() - new Date(request.start_date).getTime()) / (1000 * 60 * 60 * 24)
                  ) + 1;
                  const halfDayLabel = request.half_day === 'first_half' ? '1st Half' : request.half_day === 'second_half' ? '2nd Half' : '';
                  
                  return (
                    <tr key={request.id} className="hover:bg-muted/50">
                      <td className="px-4 py-3">
                        <span className="text-sm font-medium">{employee?.name}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono uppercase">{request.leave_type}</span>
                        {halfDayLabel && <span className="text-xs text-info ml-1">({halfDayLabel})</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm">
                          <span className="font-mono">{formatDate(request.start_date)}</span>
                          <span className="text-muted-foreground"> → </span>
                          <span className="font-mono">{formatDate(request.end_date)}</span>
                          <span className="text-muted-foreground text-xs ml-2">({days}d)</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-muted-foreground">
                          {request.reason && request.reason.length > 40 
                            ? `${request.reason.slice(0, 40)}...` 
                            : request.reason}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`status-badge ${getStatusClass(request.status)}`}>
                          {request.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-mono text-muted-foreground">
                          {formatDate(request.created_at)}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          {request.status === 'Pending' && (
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleUpdateStatus(request.id, 'Approved')}
                                title="Approve"
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleUpdateStatus(request.id, 'Rejected')}
                                title="Reject"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
