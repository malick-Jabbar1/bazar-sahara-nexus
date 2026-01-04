import { useEffect, useState } from 'react';
import { CloudOff, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { realtimeSyncManager } from '@/lib/realtimeSync';
import type { SyncStatus } from '@/lib/realtimeSync';

export const PendingChangesIndicator = () => {
  const [status, setStatus] = useState<SyncStatus>(realtimeSyncManager.getStatus());

  useEffect(() => {
    const unsubscribe = realtimeSyncManager.onStatusChange(setStatus);
    return () => { unsubscribe(); };
  }, []);

  if (status.pendingChanges === 0) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge 
          variant="outline" 
          className="bg-warning/10 text-warning border-warning/20 gap-1.5 animate-pulse cursor-help"
        >
          {status.isOnline ? (
            <Upload className="h-3 w-3" />
          ) : (
            <CloudOff className="h-3 w-3" />
          )}
          <span className="text-xs font-medium">
            {status.pendingChanges} pending
          </span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        <p>
          {status.isOnline 
            ? `${status.pendingChanges} changes being synced...`
            : `${status.pendingChanges} changes waiting for connection`
          }
        </p>
      </TooltipContent>
    </Tooltip>
  );
};
