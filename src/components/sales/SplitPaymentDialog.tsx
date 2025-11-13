import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, DollarSign } from 'lucide-react';
import { PaymentSplit } from '@/types';
import { generateId } from '@/lib/storage';
import { toast } from '@/hooks/use-toast';

interface SplitPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  totalAmount: number;
  onConfirm: (splits: PaymentSplit[]) => void;
  currency: string;
}

export function SplitPaymentDialog({ open, onOpenChange, totalAmount, onConfirm, currency }: SplitPaymentDialogProps) {
  const [splits, setSplits] = useState<PaymentSplit[]>([
    { id: generateId(), method: 'cash', amount: totalAmount, reference: '' }
  ]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(amount);
  };

  const addPaymentSplit = () => {
    const paidAmount = splits.reduce((sum, split) => sum + split.amount, 0);
    const remaining = Math.max(0, totalAmount - paidAmount);
    
    setSplits([...splits, {
      id: generateId(),
      method: 'cash',
      amount: remaining,
      reference: ''
    }]);
  };

  const removePaymentSplit = (id: string) => {
    if (splits.length === 1) {
      toast({
        title: 'Cannot Remove',
        description: 'At least one payment method is required',
        variant: 'destructive',
      });
      return;
    }
    setSplits(splits.filter(split => split.id !== id));
  };

  const updatePaymentSplit = (id: string, field: keyof PaymentSplit, value: any) => {
    setSplits(splits.map(split => 
      split.id === id ? { ...split, [field]: value } : split
    ));
  };

  const paidAmount = splits.reduce((sum, split) => sum + split.amount, 0);
  const remaining = totalAmount - paidAmount;
  const isBalanced = Math.abs(remaining) < 0.01;

  const handleConfirm = () => {
    if (!isBalanced) {
      toast({
        title: 'Payment Not Balanced',
        description: `Total payments must equal ${formatCurrency(totalAmount)}`,
        variant: 'destructive',
      });
      return;
    }

    if (splits.some(split => split.amount <= 0)) {
      toast({
        title: 'Invalid Amount',
        description: 'All payment amounts must be greater than zero',
        variant: 'destructive',
      });
      return;
    }

    onConfirm(splits);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Split Payment
          </DialogTitle>
          <DialogDescription>
            Divide the payment across multiple payment methods
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <span className="font-medium">Total Amount:</span>
            <span className="text-lg font-bold">{formatCurrency(totalAmount)}</span>
          </div>

          <div className="space-y-3">
            {splits.map((split, index) => (
              <Card key={split.id}>
                <CardContent className="pt-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">Payment {index + 1}</Badge>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <Label>Payment Method</Label>
                          <Select 
                            value={split.method} 
                            onValueChange={(value) => updatePaymentSplit(split.id, 'method', value)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cash">Cash</SelectItem>
                              <SelectItem value="card">Card</SelectItem>
                              <SelectItem value="bank">Bank Transfer</SelectItem>
                              <SelectItem value="mobile">Mobile Payment</SelectItem>
                              <SelectItem value="credit">Credit</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <Label>Amount</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={split.amount}
                            onChange={(e) => updatePaymentSplit(split.id, 'amount', parseFloat(e.target.value) || 0)}
                          />
                        </div>
                      </div>

                      <div>
                        <Label>Reference (Optional)</Label>
                        <Input
                          placeholder="Transaction ID, check number, etc."
                          value={split.reference || ''}
                          onChange={(e) => updatePaymentSplit(split.id, 'reference', e.target.value)}
                        />
                      </div>
                    </div>

                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removePaymentSplit(split.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Button
            variant="outline"
            onClick={addPaymentSplit}
            className="w-full"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Payment Method
          </Button>

          <div className="p-4 border rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Paid:</span>
              <span className="font-medium">{formatCurrency(paidAmount)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Remaining:</span>
              <span className={`font-bold ${remaining > 0 ? 'text-destructive' : remaining < 0 ? 'text-orange-500' : 'text-green-500'}`}>
                {formatCurrency(Math.abs(remaining))}
              </span>
            </div>
            {isBalanced && (
              <div className="flex items-center justify-center pt-2">
                <Badge variant="default" className="bg-green-500">Balanced</Badge>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!isBalanced}>
            Confirm Split Payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
