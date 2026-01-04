import { useEffect, useState } from 'react';
import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { syncHistoryManager } from '@/lib/syncHistory';

interface SyncStatusBadgeProps {
  recordId: string;
  dataType: string;
  className?: string;
}

export const SyncStatusBadge = ({ recordId, dataType, className }: SyncStatusBadgeProps) => {
  const [syncStatus, setSyncStatus] = useState<'local' | 'remote' | null>(null);

  useEffect(() => {
    const updateStatus = () => {
      setSyncStatus(syncHistoryManager.getRecentSyncSource(recordId, dataType));
    };

    updateStatus();
    const unsubscribe = syncHistoryManager.subscribe(updateStatus);
    
    // Auto-refresh every 30 seconds to clear old indicators
    const interval = setInterval(updateStatus, 30000);
    
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [recordId, dataType]);

  if (!syncStatus) return null;

  return (
    <Badge 
      variant="outline" 
      className={cn(
        "gap-1 text-xs animate-fade-in",
        syncStatus === 'remote' 
          ? "bg-info/10 text-info border-info/20" 
          : "bg-success/10 text-success border-success/20",
        className
      )}
    >
      {syncStatus === 'remote' ? (
        <>
          <Cloud className="h-3 w-3" />
          <span>Synced</span>
        </>
      ) : (
        <>
          <RefreshCw className="h-3 w-3" />
          <span>Sent</span>
        </>
      )}
    </Badge>
  );
};
