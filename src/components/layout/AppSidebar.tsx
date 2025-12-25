import { useState } from 'react';
import { NavLink } from '@/components/NavLink';
import { useAuth } from '@/context/AuthContext';
import { LayoutDashboard, Users, Clock, Calendar, LogOut, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from '@/components/ui/sidebar';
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

const navItems = [
  { title: 'Dashboard', url: '/', icon: LayoutDashboard, adminOnly: false },
  { title: 'Employees', url: '/employees', icon: Users, adminOnly: false },
  { title: 'Attendance', url: '/attendance', icon: Clock, adminOnly: false },
  { title: 'Leave Requests', url: '/leave', icon: Calendar, adminOnly: false },
  { title: 'Employees Report', url: '/employees-report', icon: FileText, adminOnly: true },
];

export function AppSidebar() {
  const { user, isAdmin, signOut } = useAuth();
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  const handleSignOut = () => {
    signOut();
    setShowSignOutConfirm(false);
  };

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border p-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 bg-sidebar-primary flex items-center justify-center">
            <span className="text-sidebar-primary-foreground font-mono text-sm font-bold">CX</span>
          </div>
          <div>
            <h1 className="font-semibold text-sidebar-foreground">CortexHR</h1>
            <p className="text-xs text-sidebar-foreground/60 font-mono">v1.1</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="p-2">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems
                .filter(item => !item.adminOnly || isAdmin)
                .map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.url === '/'}
                      className="flex items-center gap-3 px-3 py-2 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                      activeClassName="bg-sidebar-accent text-sidebar-accent-foreground"
                    >
                      <item.icon className="h-4 w-4" />
                      <span className="text-sm">{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-8 w-8 bg-sidebar-accent flex items-center justify-center flex-shrink-0">
              <span className="text-sidebar-accent-foreground font-mono text-xs">
                {user?.email?.charAt(0).toUpperCase() || '?'}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">{user?.email}</p>
              <p className="text-xs text-sidebar-foreground/60 font-mono uppercase">{isAdmin ? 'admin' : 'employee'}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setShowSignOutConfirm(true)} className="flex-shrink-0">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>

        <AlertDialog open={showSignOutConfirm} onOpenChange={setShowSignOutConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirm Sign Out</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to sign out of your account?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleSignOut}>Sign Out</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SidebarFooter>
    </Sidebar>
  );
}
