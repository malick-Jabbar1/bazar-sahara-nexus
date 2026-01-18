import { useState, useEffect } from 'react';
import { WifiOff, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { offlineManager } from '@/lib/offlineManager';
import { cn } from '@/lib/utils';

export const OfflineIndicator = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Subscribe to offline queue changes
    const unsubscribe = offlineManager.subscribe((queue) => {
      setPendingCount(queue.length);
    });

    setPendingCount(offlineManager.getPendingCount());

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
    };
  }, []);

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            className={cn(
              'gap-1.5 cursor-help animate-fade-in',
              isOnline
                ? 'bg-warning/10 text-warning border-warning/20'
                : 'bg-destructive/10 text-destructive border-destructive/20'
            )}
          >
            {isOnline ? (
              <>
                <Upload className="h-3 w-3 animate-pulse" />
                <span>{pendingCount} pending</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" />
                <span>Offline</span>
                {pendingCount > 0 && (
                  <span className="ml-1">({pendingCount})</span>
                )}
              </>
            )}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          {isOnline ? (
            <p>{pendingCount} changes waiting to sync</p>
          ) : (
            <p>
              You're offline.{' '}
              {pendingCount > 0
                ? `${pendingCount} changes will sync when reconnected.`
                : 'Changes will be saved locally.'}
            </p>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
