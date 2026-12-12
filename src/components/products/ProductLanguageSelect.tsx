import { productStorage } from "@/lib/storage";
import { Languages } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PRODUCT_LANGUAGES, useProductLanguage, type ProductLanguage } from "@/lib/productLanguage";

export function ProductLanguageSelect({ className }: { className?: string }) {
  const [language, setLanguage] = useProductLanguage();
  const extra = [...new Set([language, ...productStorage.getAll().flatMap(p => Object.keys(p.translations ?? {}))])].filter(code => !PRODUCT_LANGUAGES.some(l => l.value === code));
  return (
    <Select value={language} onValueChange={(value) => setLanguage(value as ProductLanguage)}>
      <SelectTrigger className={className ?? "min-h-10 w-[170px]"} aria-label="Product language">
        <Languages className="mr-2 h-4 w-4 shrink-0" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PRODUCT_LANGUAGES.map((entry) => (
          <SelectItem key={entry.value} value={entry.value}>{entry.label}</SelectItem>
        ))}
        {extra.map(code => <SelectItem key={code} value={code}>{code.toUpperCase()}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
