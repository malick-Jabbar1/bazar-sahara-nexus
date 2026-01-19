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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { 
  AlertTriangle, 
  Check, 
  X, 
  Monitor, 
  Smartphone,
  Clock,
  ChevronDown,
  ChevronUp,
  Merge,
  Eye,
} from 'lucide-react';
import { conflictManager, ConflictRecord } from '@/lib/conflictManager';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { syncHistoryManager } from '@/lib/syncHistory';

interface ConflictResolutionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface FieldSelection {
  [key: string]: 'local' | 'remote';
}

export function ConflictResolutionDialog({ open, onOpenChange }: ConflictResolutionDialogProps) {
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [expandedConflicts, setExpandedConflicts] = useState<Set<string>>(new Set());
  const [mergeMode, setMergeMode] = useState<Set<string>>(new Set());
  const [fieldSelections, setFieldSelections] = useState<Record<string, FieldSelection>>({});
  const [showPreview, setShowPreview] = useState<Set<string>>(new Set());

  const togglePreview = (conflictId: string) => {
    const newPreview = new Set(showPreview);
    if (newPreview.has(conflictId)) {
      newPreview.delete(conflictId);
    } else {
      newPreview.add(conflictId);
    }
    setShowPreview(newPreview);
  };

  const getMergedPreview = (conflict: ConflictRecord, selections: FieldSelection): Record<string, any> => {
    const merged = { ...conflict.localVersion };
    Object.entries(selections).forEach(([key, source]) => {
      if (source === 'remote') {
        merged[key] = conflict.remoteVersion[key];
      }
    });
    // Show updatedAt as "now" since it will be updated on apply
    merged.updatedAt = '(will be set to current time)';
    return merged;
  };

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

  const toggleMergeMode = (conflictId: string, diffs: { key: string; localVal: any; remoteVal: any }[]) => {
    const newMergeMode = new Set(mergeMode);
    if (newMergeMode.has(conflictId)) {
      newMergeMode.delete(conflictId);
    } else {
      newMergeMode.add(conflictId);
      // Initialize field selections with all fields set to 'local' by default
      if (!fieldSelections[conflictId]) {
        const initialSelections: FieldSelection = {};
        diffs.forEach(diff => {
          initialSelections[diff.key] = 'local';
        });
        setFieldSelections(prev => ({ ...prev, [conflictId]: initialSelections }));
      }
    }
    setMergeMode(newMergeMode);
    
    // Auto-expand when entering merge mode
    if (!expandedConflicts.has(conflictId)) {
      setExpandedConflicts(new Set([...expandedConflicts, conflictId]));
    }
  };

  const updateFieldSelection = (conflictId: string, fieldKey: string, value: 'local' | 'remote') => {
    setFieldSelections(prev => ({
      ...prev,
      [conflictId]: {
        ...prev[conflictId],
        [fieldKey]: value
      }
    }));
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
    // Clean up merge state
    setMergeMode(prev => {
      const newSet = new Set(prev);
      newSet.delete(conflictId);
      return newSet;
    });
    setFieldSelections(prev => {
      const { [conflictId]: _, ...rest } = prev;
      return rest;
    });
  };

  const handleMergeResolve = (conflict: ConflictRecord) => {
    const selections = fieldSelections[conflict.id] || {};
    
    // Build merged data starting with local version
    const mergedData = { ...conflict.localVersion };
    
    // Override with remote values for fields where remote was selected
    Object.entries(selections).forEach(([key, source]) => {
      if (source === 'remote') {
        mergedData[key] = conflict.remoteVersion[key];
      }
    });
    
    // Update timestamp to now
    mergedData.updatedAt = new Date().toISOString();
    
    const result = conflictManager.resolveConflict(conflict.id, 'merged', mergedData);
    if (result) {
      syncHistoryManager.addEntry({
        deviceId: 'local',
        eventType: 'conflict_resolved',
        dataType: result.conflict.dataType,
        recordCount: 1,
        details: `Conflict resolved: merged ${Object.values(selections).filter(s => s === 'remote').length} remote + ${Object.values(selections).filter(s => s === 'local').length} local fields`,
      });
      toast.success('Conflict resolved with merged fields');
    }
    
    // Clean up merge state
    setMergeMode(prev => {
      const newSet = new Set(prev);
      newSet.delete(conflict.id);
      return newSet;
    });
    setFieldSelections(prev => {
      const { [conflict.id]: _, ...rest } = prev;
      return rest;
    });
    setShowPreview(prev => {
      const newSet = new Set(prev);
      newSet.delete(conflict.id);
      return newSet;
    });
  };

  const handleDismiss = (conflictId: string) => {
    conflictManager.dismissConflict(conflictId);
    toast.info('Conflict dismissed');
    // Clean up merge state
    setMergeMode(prev => {
      const newSet = new Set(prev);
      newSet.delete(conflictId);
      return newSet;
    });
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

  const formatFieldName = (key: string): string => {
    return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()).trim();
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
            Choose to keep one version entirely, or merge specific fields from both.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-4">
            {conflicts.map((conflict) => {
              const isExpanded = expandedConflicts.has(conflict.id);
              const isMergeMode = mergeMode.has(conflict.id);
              const diffs = getFieldDiffs(conflict.localVersion, conflict.remoteVersion);
              const displayName = getRecordDisplayName(conflict.localVersion, conflict.dataType);
              const currentSelections = fieldSelections[conflict.id] || {};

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

                  {/* Expanded Details / Merge Mode */}
                  {isExpanded && diffs.length > 0 && (
                    <>
                      <Separator />
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">
                            {isMergeMode ? 'Select fields to merge:' : 'Changed Fields:'}
                          </p>
                          {isMergeMode && (
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs h-7"
                                onClick={() => {
                                  const allLocal: FieldSelection = {};
                                  diffs.forEach(d => allLocal[d.key] = 'local');
                                  setFieldSelections(prev => ({ ...prev, [conflict.id]: allLocal }));
                                }}
                              >
                                <Monitor className="w-3 h-3 mr-1" />
                                All Local
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs h-7"
                                onClick={() => {
                                  const allRemote: FieldSelection = {};
                                  diffs.forEach(d => allRemote[d.key] = 'remote');
                                  setFieldSelections(prev => ({ ...prev, [conflict.id]: allRemote }));
                                }}
                              >
                                <Smartphone className="w-3 h-3 mr-1" />
                                All Remote
                              </Button>
                            </div>
                          )}
                        </div>
                        
                        <div className="space-y-3">
                          {diffs.map(({ key, localVal, remoteVal }) => (
                            <div key={key} className="rounded-lg border p-3 space-y-2">
                              <span className="font-medium text-sm">{formatFieldName(key)}</span>
                              
                              {isMergeMode ? (
                                <RadioGroup
                                  value={currentSelections[key] || 'local'}
                                  onValueChange={(value) => updateFieldSelection(conflict.id, key, value as 'local' | 'remote')}
                                  className="space-y-2"
                                >
                                  <div 
                                    className={`flex items-start gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                                      currentSelections[key] === 'local' || !currentSelections[key]
                                        ? 'bg-blue-500/20 border border-blue-500/40' 
                                        : 'bg-muted/50 hover:bg-muted'
                                    }`}
                                    onClick={() => updateFieldSelection(conflict.id, key, 'local')}
                                  >
                                    <RadioGroupItem value="local" id={`${conflict.id}-${key}-local`} className="mt-0.5" />
                                    <div className="flex-1 min-w-0">
                                      <Label 
                                        htmlFor={`${conflict.id}-${key}-local`}
                                        className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-300 cursor-pointer"
                                      >
                                        <Monitor className="w-3 h-3 flex-shrink-0" />
                                        This Device
                                      </Label>
                                      <p className="text-xs font-mono mt-1 break-all text-foreground">{formatValue(localVal)}</p>
                                    </div>
                                  </div>
                                  
                                  <div 
                                    className={`flex items-start gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                                      currentSelections[key] === 'remote' 
                                        ? 'bg-orange-500/20 border border-orange-500/40' 
                                        : 'bg-muted/50 hover:bg-muted'
                                    }`}
                                    onClick={() => updateFieldSelection(conflict.id, key, 'remote')}
                                  >
                                    <RadioGroupItem value="remote" id={`${conflict.id}-${key}-remote`} className="mt-0.5" />
                                    <div className="flex-1 min-w-0">
                                      <Label 
                                        htmlFor={`${conflict.id}-${key}-remote`}
                                        className="flex items-center gap-2 text-xs font-medium text-orange-700 dark:text-orange-300 cursor-pointer"
                                      >
                                        <Smartphone className="w-3 h-3 flex-shrink-0" />
                                        Other Device
                                      </Label>
                                      <p className="text-xs font-mono mt-1 break-all text-foreground">{formatValue(remoteVal)}</p>
                                    </div>
                                  </div>
                                </RadioGroup>
                              ) : (
                                <div className="grid grid-cols-2 gap-2">
                                  <div className="p-2 rounded bg-blue-500/10 text-xs">
                                    <span className="text-muted-foreground flex items-center gap-1">
                                      <Monitor className="w-3 h-3" /> This device:
                                    </span>
                                    <span className="font-mono block mt-1 break-all">{formatValue(localVal)}</span>
                                  </div>
                                  <div className="p-2 rounded bg-orange-500/10 text-xs">
                                    <span className="text-muted-foreground flex items-center gap-1">
                                      <Smartphone className="w-3 h-3" /> Other:
                                    </span>
                                    <span className="font-mono block mt-1 break-all">{formatValue(remoteVal)}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        {/* Merge Preview Panel */}
                        {isMergeMode && (
                          <div className="mt-4 space-y-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full justify-center gap-2"
                              onClick={() => togglePreview(conflict.id)}
                            >
                              <Eye className="w-4 h-4" />
                              {showPreview.has(conflict.id) ? 'Hide Preview' : 'Show Merged Preview'}
                            </Button>
                            
                            {showPreview.has(conflict.id) && (
                              <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/30 space-y-3">
                                <div className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-300">
                                  <Eye className="w-4 h-4" />
                                  Final Merged Record Preview
                                </div>
                                <div className="space-y-2">
                                  {(() => {
                                    const preview = getMergedPreview(conflict, currentSelections);
                                    const excludeKeys = ['id', 'createdAt'];
                                    return Object.entries(preview)
                                      .filter(([key]) => !excludeKeys.includes(key))
                                      .map(([key, value]) => {
                                        const isFromRemote = currentSelections[key] === 'remote';
                                        const isDiffField = diffs.some(d => d.key === key);
                                        return (
                                          <div 
                                            key={key} 
                                            className={`flex items-start justify-between p-2 rounded-md text-xs ${
                                              isDiffField 
                                                ? isFromRemote 
                                                  ? 'bg-orange-500/20 border border-orange-500/30' 
                                                  : 'bg-blue-500/20 border border-blue-500/30'
                                                : 'bg-muted/50'
                                            }`}
                                          >
                                            <span className="font-medium text-muted-foreground">{formatFieldName(key)}</span>
                                            <div className="flex items-center gap-2 text-right max-w-[60%]">
                                              <span className="font-mono break-all">{formatValue(value)}</span>
                                              {isDiffField && (
                                                <Badge 
                                                  variant="outline" 
                                                  className={`text-[10px] shrink-0 ${
                                                    isFromRemote 
                                                      ? 'border-orange-500/50 text-orange-600 dark:text-orange-400' 
                                                      : 'border-blue-500/50 text-blue-600 dark:text-blue-400'
                                                  }`}
                                                >
                                                  {isFromRemote ? 'remote' : 'local'}
                                                </Badge>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      });
                                  })()}
                                </div>
                                <p className="text-xs text-muted-foreground text-center pt-2 border-t border-green-500/20">
                                  This is how the record will look after applying the merge
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-2">
                    {isMergeMode ? (
                      <>
                        <Button
                          size="sm"
                          variant="default"
                          className="flex-1 bg-green-600 hover:bg-green-700"
                          onClick={() => handleMergeResolve(conflict)}
                        >
                          <Check className="w-4 h-4 mr-1" />
                          Apply Merge
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => toggleMergeMode(conflict.id, diffs)}
                        >
                          Cancel Merge
                        </Button>
                      </>
                    ) : (
                      <>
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
                        {diffs.length > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => toggleMergeMode(conflict.id, diffs)}
                            title="Merge specific fields"
                          >
                            <Merge className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDismiss(conflict.id)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </>
                    )}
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