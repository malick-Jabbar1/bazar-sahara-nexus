import { useEffect, useState } from 'react';
import { Wifi, WifiOff, Clock, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { realtimeSyncManager } from '@/lib/realtimeSync';
import type { SyncStatus } from '@/lib/realtimeSync';

export const SyncIndicator = () => {
  const [status, setStatus] = useState<SyncStatus>(realtimeSyncManager.getStatus());

  useEffect(() => {
    const unsubscribe = realtimeSyncManager.onStatusChange(setStatus);
    return () => {
      unsubscribe();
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
      
      {status.connectedDevices > 0 && (
        <Badge 
          variant="outline" 
          className="bg-primary/10 text-primary border-primary/20 gap-1.5"
        >
          <Users className="h-3 w-3" />
          <span className="text-xs">{status.connectedDevices}</span>
        </Badge>
      )}
      
      {status.lastSyncTime && (
        <Badge 
          variant="outline" 
          className="bg-muted/50 text-muted-foreground border-muted gap-1.5"
        >
          <Clock className="h-3 w-3" />
          <span className="text-xs">{formatLastSync(status.lastSyncTime)}</span>
        </Badge>
      )}
      
      {status.pendingChanges > 0 && (
        <Badge 
          variant="outline" 
          className="bg-warning/10 text-warning border-warning/20"
        >
          <span className="text-xs font-medium">
            {status.pendingChanges} pending
          </span>
        </Badge>
      )}
    </div>
  );
};
