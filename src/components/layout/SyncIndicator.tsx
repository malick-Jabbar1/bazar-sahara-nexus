import { useEffect, useState } from 'react';
import { Wifi, WifiOff, Clock, Users, Upload, Download } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { realtimeSyncManager } from '@/lib/realtimeSync';
import type { SyncStatus } from '@/lib/realtimeSync';
import { syncHistoryManager, type SyncHistoryEntry } from '@/lib/syncHistory';

export const SyncIndicator = () => {
  const [status, setStatus] = useState<SyncStatus>(realtimeSyncManager.getStatus());
  const [lastEntry, setLastEntry] = useState<SyncHistoryEntry | null>(null);
  const [showLastSync, setShowLastSync] = useState(false);

  useEffect(() => {
    const unsubscribeStatus = realtimeSyncManager.onStatusChange(setStatus);
    const unsubscribeHistory = syncHistoryManager.subscribe(() => {
      const entries = syncHistoryManager.getRecentHistory(1);
      if (entries.length > 0) {
        setLastEntry(entries[0]);
        setShowLastSync(true);
        // Hide after 5 seconds
        setTimeout(() => setShowLastSync(false), 5000);
      }
    });
    
    return () => {
      unsubscribeStatus();
      unsubscribeHistory();
    };
  }, []);

  const formatLastSync = (timestamp: string | null) => {
    if (!timestamp) return 'Never';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (diffSeconds < 5) return 'Just now';
    if (diffSeconds < 60) return `${diffSeconds}s ago`;
    if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
    return `${Math.floor(diffSeconds / 3600)}h ago`;
  };

  return (
    <div className="flex items-center gap-2">
      {/* Connection Status */}
      {status.isOnline ? (
        <Badge 
          variant="outline" 
          className="bg-success/10 text-success border-success/20 gap-1.5"
        >
          <Wifi className="h-3 w-3" />
          <span className="text-xs font-medium">Live Sync</span>
        </Badge>
      ) : (
        <Badge 
          variant="outline" 
          className="bg-destructive/10 text-destructive border-destructive/20 gap-1.5"
        >
          <WifiOff className="h-3 w-3" />
          <span className="text-xs font-medium">Offline</span>
        </Badge>
      )}
      
      {/* Connected Devices */}
      {status.connectedDevices > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge 
              variant="outline" 
              className="bg-primary/10 text-primary border-primary/20 gap-1.5 cursor-help"
            >
              <Users className="h-3 w-3" />
              <span className="text-xs">{status.connectedDevices}</span>
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>{status.connectedDevices} device(s) connected</p>
          </TooltipContent>
        </Tooltip>
      )}
      
      {/* Last Sync Time */}
      {status.lastSyncTime && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge 
              variant="outline" 
              className="bg-muted/50 text-muted-foreground border-muted gap-1.5 cursor-help"
            >
              <Clock className="h-3 w-3" />
              <span className="text-xs">{formatLastSync(status.lastSyncTime)}</span>
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>Last synced: {new Date(status.lastSyncTime).toLocaleTimeString()}</p>
          </TooltipContent>
        </Tooltip>
      )}
      
      {/* Pending Changes */}
      {status.pendingChanges > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge 
              variant="outline" 
              className="bg-warning/10 text-warning border-warning/20 animate-pulse cursor-help"
            >
              <Upload className="h-3 w-3 mr-1" />
              <span className="text-xs font-medium">
                {status.pendingChanges} pending
              </span>
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>{status.pendingChanges} changes waiting to sync</p>
          </TooltipContent>
        </Tooltip>
      )}

      {/* Recent Sync Activity Indicator */}
      {showLastSync && lastEntry && (
        <Badge 
          variant="outline" 
          className="bg-info/10 text-info border-info/20 gap-1 animate-fade-in"
        >
          {lastEntry.eventType === 'sent' ? (
            <Upload className="h-3 w-3" />
          ) : (
            <Download className="h-3 w-3" />
          )}
          <span className="text-xs">
            {lastEntry.eventType === 'sent' ? 'Sent' : 'Received'} {lastEntry.recordCount}
          </span>
        </Badge>
      )}
    </div>
  );
};
