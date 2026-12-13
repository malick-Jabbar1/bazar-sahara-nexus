import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { SyncIndicator } from "./SyncIndicator";
import { MobileBottomNav } from "./MobileBottomNav";

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout = ({ children }: AppLayoutProps) => {
  return (
    <SidebarProvider defaultOpen={document.cookie.split("; ").find(c => c.startsWith("sidebar:state="))?.split("=")[1] !== "false"}>
      <div className="min-h-svh flex w-full bg-gradient-hero">
        <AppSidebar />
        
        <div className="min-w-0 flex-1 flex flex-col overflow-hidden">
          <TopBar />
          
          <div className="min-h-9 overflow-x-auto px-3 py-1.5 sm:px-4 md:px-6 lg:px-8 border-b border-border/40 bg-background/60 backdrop-blur-sm">
            <SyncIndicator />
          </div>
          
          <main className="app-main-content flex-1 overflow-y-auto bg-background/40 pb-[calc(4.5rem+env(safe-area-inset-bottom))] backdrop-blur-sm md:pb-0">
            <div className="w-full min-w-0 p-3 sm:p-4 md:p-6 lg:p-8">
              {children}
            </div>
          </main>
          <MobileBottomNav />
        </div>
      </div>
    </SidebarProvider>
  );
};