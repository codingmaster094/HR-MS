import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { LiveClock } from '@/components/LiveClock';

interface AppLayoutProps {
  children: React.ReactNode;
  title: string;
}

export function AppLayout({ children, title }: AppLayoutProps) {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <main className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border flex items-center justify-between px-3 sm:px-4 bg-background">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <SidebarTrigger className="h-8 w-8" />
              <h1 className="text-base sm:text-lg font-semibold truncate">{title}</h1>
            </div>
            <LiveClock />
          </header>
          <div className="flex-1 p-3 sm:p-4 md:p-6 bg-muted/30 overflow-x-hidden">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
