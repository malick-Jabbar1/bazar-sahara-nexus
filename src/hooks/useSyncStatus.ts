import { useState, useEffect, useCallback } from 'react';
import { syncHistoryManager } from '@/lib/syncHistory';

export const useSyncStatus = (recordId: string, dataType: string) => {
  const [isRecentlySynced, setIsRecentlySynced] = useState(false);
  const [syncSource, setSyncSource] = useState<'local' | 'remote' | null>(null);

  const updateStatus = useCallback(() => {
    const source = syncHistoryManager.getRecentSyncSource(recordId, dataType);
    setIsRecentlySynced(source !== null);
    setSyncSource(source);
  }, [recordId, dataType]);

  useEffect(() => {
    updateStatus();
    const unsubscribe = syncHistoryManager.subscribe(updateStatus);
    
    // Auto-refresh to clear stale status
    const interval = setInterval(updateStatus, 30000);
    
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [updateStatus]);

  return { isRecentlySynced, syncSource };
};
