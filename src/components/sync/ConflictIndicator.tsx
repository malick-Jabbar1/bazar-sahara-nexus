import { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { conflictManager } from '@/lib/conflictManager';
import { ConflictResolutionDialog } from './ConflictResolutionDialog';

export function ConflictIndicator() {
  const [conflictCount, setConflictCount] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    const updateCount = () => {
      setConflictCount(conflictManager.getConflictCount());
    };

    updateCount();
    const unsubscribe = conflictManager.subscribe(updateCount);
    return () => { unsubscribe(); };
  }, []);

  if (conflictCount === 0) return null;

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={() => setDialogOpen(true)}
          >
            <AlertTriangle className="w-5 h-5 text-amber-500 animate-pulse" />
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 text-xs"
            >
              {conflictCount}
            </Badge>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>{conflictCount} sync conflict{conflictCount !== 1 ? 's' : ''} to resolve</p>
        </TooltipContent>
      </Tooltip>

      <ConflictResolutionDialog 
        open={dialogOpen} 
        onOpenChange={setDialogOpen} 
      />
    </>
  );
}
