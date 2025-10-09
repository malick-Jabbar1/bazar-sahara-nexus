import { useState } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { SyncIndicator } from "./SyncIndicator";

interface AppLayoutProps {
  children: React.ReactNode;
}

export const AppLayout = ({ children }: AppLayoutProps) => {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-hero">
        <AppSidebar />
        
        <div className="flex-1 flex flex-col overflow-hidden">
          <TopBar />
          
          <div className="px-4 md:px-6 lg:px-8 py-2 border-b border-border/40 bg-background/60 backdrop-blur-sm">
            <SyncIndicator />
          </div>
          
          <main className="flex-1 overflow-y-auto bg-background/40 backdrop-blur-sm">
            <div className="container mx-auto p-4 md:p-6 lg:p-8 max-w-7xl">
              {children}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};