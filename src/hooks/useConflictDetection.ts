import { useEffect, useCallback } from 'react';
import { conflictManager } from '@/lib/conflictManager';

interface ConflictDetectionOptions {
  dataType: string;
  getLocalRecords: () => any[];
  onConflictDetected?: (conflictCount: number) => void;
}

export function useConflictDetection({
  dataType,
  getLocalRecords,
  onConflictDetected,
}: ConflictDetectionOptions) {
  
  const detectConflicts = useCallback((remoteRecords: any[], remoteDeviceId: string) => {
    const localRecords = getLocalRecords();
    let newConflicts = 0;

    remoteRecords.forEach(remoteRecord => {
      if (!remoteRecord.id) return;

      const localRecord = localRecords.find(l => l.id === remoteRecord.id);
      if (!localRecord) return;

      const localTime = new Date(localRecord.updatedAt || '1970-01-01').getTime();
      const remoteTime = new Date(remoteRecord.updatedAt || '1970-01-01').getTime();

      // Check if both were modified within a short time window (potential conflict)
      const timeDiff = Math.abs(localTime - remoteTime);
      const CONFLICT_WINDOW_MS = 60000; // 1 minute

      // Detect conflict if records differ and were both updated recently
      if (timeDiff < CONFLICT_WINDOW_MS && localTime !== remoteTime) {
        const hasChanges = JSON.stringify(localRecord) !== JSON.stringify(remoteRecord);
        
        if (hasChanges) {
          conflictManager.addConflict(
            remoteRecord.id,
            dataType,
            localRecord,
            remoteRecord,
            remoteDeviceId
          );
          newConflicts++;
        }
      }
    });

    if (newConflicts > 0 && onConflictDetected) {
      onConflictDetected(newConflicts);
    }

    return newConflicts;
  }, [dataType, getLocalRecords, onConflictDetected]);

  return { detectConflicts };
}
