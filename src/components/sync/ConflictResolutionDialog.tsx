import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  AlertTriangle, 
  Check, 
  X, 
  Monitor, 
  Smartphone,
  ArrowRight,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { conflictManager, ConflictRecord } from '@/lib/conflictManager';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { syncHistoryManager } from '@/lib/syncHistory';

interface ConflictResolutionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ConflictResolutionDialog({ open, onOpenChange }: ConflictResolutionDialogProps) {
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [expandedConflicts, setExpandedConflicts] = useState<Set<string>>(new Set());

  useEffect(() => {
    const updateConflicts = () => {
      setConflicts(conflictManager.getPendingConflicts());
    };

    updateConflicts();
    const unsubscribe = conflictManager.subscribe(updateConflicts);
    return () => { unsubscribe(); };
  }, []);

  const toggleExpanded = (conflictId: string) => {
    const newExpanded = new Set(expandedConflicts);
    if (newExpanded.has(conflictId)) {
      newExpanded.delete(conflictId);
    } else {
      newExpanded.add(conflictId);
    }
    setExpandedConflicts(newExpanded);
  };

  const handleResolve = (conflictId: string, resolution: 'local' | 'remote') => {
    const result = conflictManager.resolveConflict(conflictId, resolution);
    if (result) {
      syncHistoryManager.addEntry({
        deviceId: 'local',
        eventType: 'conflict_resolved',
        dataType: result.conflict.dataType,
        recordCount: 1,
        details: `Conflict resolved: kept ${resolution} version`,
      });
      toast.success(`Conflict resolved - kept ${resolution} version`);
    }
  };

  const handleDismiss = (conflictId: string) => {
    conflictManager.dismissConflict(conflictId);
    toast.info('Conflict dismissed');
  };

  const getRecordDisplayName = (record: any, dataType: string): string => {
    if (record.name) return record.name;
    if (record.title) return record.title;
    if (record.customerName) return record.customerName;
    if (record.invoiceNumber) return record.invoiceNumber;
    if (record.email) return record.email;
    return `${dataType} #${record.id?.slice(0, 8) || 'unknown'}`;
  };

  const getFieldDiffs = (local: any, remote: any): { key: string; localVal: any; remoteVal: any }[] => {
    const diffs: { key: string; localVal: any; remoteVal: any }[] = [];
    const allKeys = new Set([...Object.keys(local || {}), ...Object.keys(remote || {})]);
    
    const excludeKeys = ['id', 'createdAt', 'updatedAt'];
    
    allKeys.forEach(key => {
      if (excludeKeys.includes(key)) return;
      const localVal = local?.[key];
      const remoteVal = remote?.[key];
      
      if (JSON.stringify(localVal) !== JSON.stringify(remoteVal)) {
        diffs.push({ key, localVal, remoteVal });
      }
    });
    
    return diffs;
  };

  const formatValue = (value: any): string => {
    if (value === null || value === undefined) return '(empty)';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  };

  if (conflicts.length === 0) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Check className="w-5 h-5 text-green-500" />
              No Conflicts
            </DialogTitle>
            <DialogDescription>
              All your data is synced across devices with no conflicts.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Resolve Sync Conflicts
            <Badge variant="destructive" className="ml-2">
              {conflicts.length}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            These records were edited on multiple devices. Choose which version to keep.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-4">
            {conflicts.map((conflict) => {
              const isExpanded = expandedConflicts.has(conflict.id);
              const diffs = getFieldDiffs(conflict.localVersion, conflict.remoteVersion);
              const displayName = getRecordDisplayName(conflict.localVersion, conflict.dataType);

              return (
                <div
                  key={conflict.id}
                  className="border rounded-lg p-4 bg-card space-y-3"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {conflict.dataType}
                        </Badge>
                        <span className="font-medium">{displayName}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        Detected {format(new Date(conflict.detectedAt), 'MMM d, h:mm a')}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleExpanded(conflict.id)}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </Button>
                  </div>

                  {/* Version Summary */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-md bg-blue-500/10 border border-blue-500/20">
                      <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-300">
                        <Monitor className="w-4 h-4" />
                        This Device
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Updated {format(new Date(conflict.localUpdatedAt), 'MMM d, h:mm:ss a')}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-orange-500/10 border border-orange-500/20">
                      <div className="flex items-center gap-2 text-sm font-medium text-orange-700 dark:text-orange-300">
                        <Smartphone className="w-4 h-4" />
                        Other Device
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Updated {format(new Date(conflict.remoteUpdatedAt), 'MMM d, h:mm:ss a')}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && diffs.length > 0 && (
                    <>
                      <Separator />
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Changed Fields:</p>
                        <div className="space-y-2">
                          {diffs.map(({ key, localVal, remoteVal }) => (
                            <div key={key} className="text-sm">
                              <span className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                              <div className="flex items-center gap-2 ml-4 mt-1">
                                <div className="flex-1 p-2 rounded bg-blue-500/10 text-xs">
                                  <span className="text-muted-foreground">This device: </span>
                                  <span className="font-mono">{formatValue(localVal)}</span>
                                </div>
                                <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                <div className="flex-1 p-2 rounded bg-orange-500/10 text-xs">
                                  <span className="text-muted-foreground">Other: </span>
                                  <span className="font-mono">{formatValue(remoteVal)}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="default"
                      className="flex-1 bg-blue-600 hover:bg-blue-700"
                      onClick={() => handleResolve(conflict.id, 'local')}
                    >
                      <Monitor className="w-4 h-4 mr-1" />
                      Keep Local
                    </Button>
                    <Button
                      size="sm"
                      variant="default"
                      className="flex-1 bg-orange-600 hover:bg-orange-700"
                      onClick={() => handleResolve(conflict.id, 'remote')}
                    >
                      <Smartphone className="w-4 h-4 mr-1" />
                      Keep Remote
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDismiss(conflict.id)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
