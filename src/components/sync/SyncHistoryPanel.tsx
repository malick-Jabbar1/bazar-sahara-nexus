import { useEffect, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { History, Cloud, Upload, Download, RefreshCw, AlertCircle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { syncHistoryManager, type SyncHistoryEntry } from '@/lib/syncHistory';

const getEventIcon = (eventType: SyncHistoryEntry['eventType']) => {
  switch (eventType) {
    case 'sent':
      return <Upload className="h-4 w-4 text-success" />;
    case 'received':
      return <Download className="h-4 w-4 text-info" />;
    case 'conflict_resolved':
      return <AlertCircle className="h-4 w-4 text-warning" />;
    case 'full_sync':
      return <Cloud className="h-4 w-4 text-primary" />;
    case 'manual_sync':
      return <RefreshCw className="h-4 w-4 text-accent" />;
    default:
      return <History className="h-4 w-4 text-muted-foreground" />;
  }
};

const getEventLabel = (eventType: SyncHistoryEntry['eventType']) => {
  switch (eventType) {
    case 'sent':
      return 'Sent to devices';
    case 'received':
      return 'Received from device';
    case 'conflict_resolved':
      return 'Conflict resolved';
    case 'full_sync':
      return 'Full sync';
    case 'manual_sync':
      return 'Manual sync triggered';
    default:
      return eventType;
  }
};

const getEventBadgeVariant = (eventType: SyncHistoryEntry['eventType']) => {
  switch (eventType) {
    case 'sent':
      return 'default';
    case 'received':
      return 'secondary';
    case 'conflict_resolved':
      return 'outline';
    case 'full_sync':
      return 'default';
    case 'manual_sync':
      return 'secondary';
    default:
      return 'outline' as const;
  }
};

interface SyncHistoryPanelProps {
  trigger?: React.ReactNode;
}

export const SyncHistoryPanel = ({ trigger }: SyncHistoryPanelProps) => {
  const [history, setHistory] = useState<SyncHistoryEntry[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const updateHistory = () => {
      setHistory(syncHistoryManager.getHistory());
    };

    updateHistory();
    const unsubscribe = syncHistoryManager.subscribe(updateHistory);
    
    return () => unsubscribe();
  }, []);

  const handleClearHistory = () => {
    syncHistoryManager.clearHistory();
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="icon" className="relative">
            <History className="h-5 w-5" />
            {history.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full" />
            )}
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="w-[400px] sm:w-[540px]">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Sync History
          </SheetTitle>
          <SheetDescription>
            Track data synchronization between connected devices
          </SheetDescription>
        </SheetHeader>

        <div className="flex justify-between items-center mt-4 mb-2">
          <span className="text-sm text-muted-foreground">
            {history.length} entries
          </span>
          {history.length > 0 && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleClearHistory}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </div>

        <Separator className="my-2" />

        <ScrollArea className="h-[calc(100vh-220px)] pr-4">
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Cloud className="h-12 w-12 mb-4 opacity-50" />
              <p className="text-sm">No sync history yet</p>
              <p className="text-xs mt-1">
                Sync events will appear here when data is exchanged
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className="mt-0.5">{getEventIcon(entry.eventType)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">
                        {getEventLabel(entry.eventType)}
                      </span>
                      <Badge variant={getEventBadgeVariant(entry.eventType)} className="text-xs">
                        {entry.dataType}
                      </Badge>
                      {entry.recordCount > 0 && (
                        <Badge variant="outline" className="text-xs">
                          {entry.recordCount} records
                        </Badge>
                      )}
                    </div>
                    {entry.details && (
                      <p className="text-xs text-muted-foreground mt-1 truncate">
                        {entry.details}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <span title={format(new Date(entry.timestamp), 'PPpp')}>
                        {formatDistanceToNow(new Date(entry.timestamp), { addSuffix: true })}
                      </span>
                      <span>•</span>
                      <span className="truncate" title={entry.deviceId}>
                        {entry.deviceId.slice(0, 15)}...
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};
