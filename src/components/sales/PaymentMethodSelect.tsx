import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PAYMENT_METHOD_OPTIONS } from "@/lib/receivables";
export function PaymentMethodSelect({ value, onChange, id, allowCredit = false }: { value: string; onChange: (value: string) => void; id?: string; allowCredit?: boolean }) {
  const groups = [...new Set(PAYMENT_METHOD_OPTIONS.map(o => o.group))];
  return <Select value={value} onValueChange={onChange}><SelectTrigger id={id} aria-label="Payment method"><SelectValue /></SelectTrigger><SelectContent>
    {groups.map(g => <SelectGroup key={g}><SelectLabel>{g}</SelectLabel>{PAYMENT_METHOD_OPTIONS.filter(o => o.group === g).map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectGroup>)}
    {allowCredit && <SelectItem value="credit">Unpaid / Receivable Amount</SelectItem>}
  </SelectContent></Select>;
}
