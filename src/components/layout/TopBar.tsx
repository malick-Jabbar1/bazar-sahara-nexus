import { Search, User, Wifi, WifiOff, RefreshCw, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { realtimeSyncManager } from "@/lib/realtimeSync";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SyncHistoryPanel } from "@/components/sync/SyncHistoryPanel";
import { PendingChangesIndicator } from "@/components/sync/PendingChangesIndicator";
import { NotificationBell } from "@/components/sync/NotificationBell";
import { OfflineIndicator } from "@/components/sync/OfflineIndicator";
import { ConflictIndicator } from "@/components/sync/ConflictIndicator";

export function TopBar() {
  const [isOnline, setIsOnline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [connectedDevices, setConnectedDevices] = useState(0);

  useEffect(() => {
    const unsubscribe = realtimeSyncManager.onStatusChange((status) => {
      setIsOnline(status.isOnline);
      setConnectedDevices(status.connectedDevices);
    });
    return () => { unsubscribe(); };
  }, []);

  const handleSyncNow = () => {
    setIsSyncing(true);
    realtimeSyncManager.triggerManualSync();
    toast.success("Sync initiated with all connected devices");
    setTimeout(() => setIsSyncing(false), 1500);
  };

  return (
    <header className="h-16 border-b bg-card flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center gap-4">
        <SidebarTrigger className="lg:hidden" />
        
        {/* Search */}
        <div className="hidden md:flex relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Search products, suppliers..."
            className="pl-10 w-64 lg:w-80"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Offline Indicator */}
        <OfflineIndicator />

        {/* Conflict Indicator */}
        <ConflictIndicator />

        {/* Pending Changes Indicator */}
        <PendingChangesIndicator />

        {/* Sync History */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <SyncHistoryPanel 
                trigger={
                  <Button variant="ghost" size="icon" className="relative">
                    <History className="w-5 h-5" />
                  </Button>
                }
              />
            </span>
          </TooltipTrigger>
          <TooltipContent>
            <p>Sync History</p>
          </TooltipContent>
        </Tooltip>

        {/* Manual Sync Button */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={handleSyncNow}
              disabled={!isOnline || isSyncing}
              className="relative"
            >
              <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin' : ''}`} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Sync Now</p>
          </TooltipContent>
        </Tooltip>

        {/* Connection Status */}
        <Badge 
          variant={isOnline ? "default" : "secondary"} 
          className="hidden sm:flex items-center gap-1"
        >
          {isOnline ? (
            <Wifi className="w-3 h-3" />
          ) : (
            <WifiOff className="w-3 h-3" />
          )}
          {isOnline ? (
            <span>{connectedDevices > 0 ? `${connectedDevices} devices` : 'Online'}</span>
          ) : (
            'Offline'
          )}
        </Badge>

        {/* Notifications */}
        <NotificationBell />

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-9 w-9 rounded-full">
              <Avatar className="h-9 w-9">
                <AvatarImage src="/avatars/admin.png" alt="Admin" />
                <AvatarFallback>BS</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56 bg-popover border shadow-lg" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">Admin User</p>
                <p className="text-xs leading-none text-muted-foreground">
                  admin@bazarsahara.com
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="hover:bg-muted cursor-pointer">
              <User className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem className="hover:bg-muted cursor-pointer">
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="hover:bg-muted cursor-pointer">
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}