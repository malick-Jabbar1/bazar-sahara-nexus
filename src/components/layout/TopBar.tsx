import { Search, User, Wifi, WifiOff, RefreshCw, History, LogOut, Shield, Settings, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { useAuth } from "@/hooks/useAuth";
import { Link, useNavigate } from "react-router-dom";

export function TopBar() {
  const [isOnline, setIsOnline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [connectedDevices, setConnectedDevices] = useState(0);
  const { user, role, displayName, signOut } = useAuth();
  const navigate = useNavigate();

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

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const initials = displayName
    ? displayName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    : (user?.email?.[0] || "U").toUpperCase();

  return (
    <header className="h-14 sm:h-16 border-b bg-card flex items-center justify-between px-3 sm:px-4 lg:px-6">
      <div className="flex items-center gap-4">
        <SidebarTrigger />
        <span className="md:hidden truncate font-display font-semibold">PBE</span>
        <div className="hidden md:flex relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input placeholder="Search products, suppliers..." className="pl-10 w-64 lg:w-80" />
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Button asChild variant="outline" className="pbe-website-link shrink-0 gap-2 px-3">
          <Link to="/welcome" aria-label="View Public Website"><Globe2 className="h-5 w-5" /><span className="sm:hidden">Website</span><span className="hidden sm:inline">View Public Website</span></Link>
        </Button>
        <div className="hidden sm:flex items-center gap-2">
          <OfflineIndicator />
          <ConflictIndicator />
          <PendingChangesIndicator />
        </div>

        <div className="hidden md:flex items-center gap-1">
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
          <TooltipContent><p>Sync History</p></TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={handleSyncNow} disabled={!isOnline || isSyncing} className="relative">
              <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin' : ''}`} />
            </Button>
          </TooltipTrigger>
          <TooltipContent><p>Sync Now</p></TooltipContent>
        </Tooltip>
        </div>

        <Badge variant={isOnline ? "default" : "secondary"} className="hidden sm:flex items-center gap-1">
          {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          {isOnline ? (connectedDevices > 0 ? `${connectedDevices} devices` : 'Online') : 'Offline'}
        </Badge>

        <NotificationBell />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-9 w-9 rounded-full">
              <Avatar className="h-9 w-9">
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56 bg-popover border shadow-lg" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{displayName || 'User'}</p>
                <p className="text-xs leading-none text-muted-foreground">{user?.email}</p>
                {role && (
                  <Badge variant="outline" className="w-fit mt-1 text-[10px] capitalize">{role.replace('_', ' ')}</Badge>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="hover:bg-muted cursor-pointer" onClick={() => navigate('/profile')}>
              <User className="mr-2 h-4 w-4" />
              <span>My Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem className="hover:bg-muted cursor-pointer" onClick={() => navigate('/settings')}>
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </DropdownMenuItem>
            {role === 'admin' && (
              <>
                <DropdownMenuItem className="hover:bg-muted cursor-pointer" onClick={() => navigate('/admin')}>
                  <Shield className="mr-2 h-4 w-4" />
                  <span>Admin Panel</span>
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="hover:bg-muted cursor-pointer text-destructive" onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
