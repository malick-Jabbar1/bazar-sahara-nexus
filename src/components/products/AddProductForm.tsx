import { voiceProductPatch } from "@/lib/voiceProductDraft";
import { VoiceProductPanel } from "./VoiceProductPanel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X, Camera } from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { productFormResolver } from "@/lib/productFormResolver";
import { z } from "zod";
import { useEffect, useState } from "react";
import { Product, Supplier } from "@/types";
import { productStorage, supplierStorage } from "@/lib/storage";
import { useToast } from "@/hooks/use-toast";
import { syncManager } from "@/lib/syncManager";
import { productMargin } from "@/lib/profitAnalysis";
import { settingsStorage } from "@/lib/storage";
import { buildProductNames } from "@/lib/productNameEditing";
import { BarcodeScanner } from "@/components/barcode/BarcodeScanner";
import { PRODUCT_LANGUAGES, useProductLanguage, isRtl, type ProductLanguage } from "@/lib/productLanguage";
import { logAuditEvent } from "@/lib/auditLog";

const productSchema = z.object({
  name: z.string().min(1, "Product name is required").max(100),
  description: z.string().optional(),
  category: z.string().min(1, "Category is required"),
  price: z.number().min(0.01, "Price must be greater than 0"),
  cost: z.number().min(0, "Cost must be 0 or greater"),
  sku: z.string().min(1, "SKU is required").max(50),
  barcode: z.string().optional(),
  stock: z.number().min(0, "Stock must be 0 or greater"),
  minStock: z.number().min(0, "Minimum stock must be 0 or greater"),
  unit: z.enum(['piece', 'dozen', 'packet', 'box', 'carton', 'kg', 'gram', 'liter', 'meter', 'service']),
  supplierId: z.string().optional(),
  isActive: z.boolean(),
  nameUr: z.string().max(100).optional(),
  nameAr: z.string().max(100).optional(),
  nameFa: z.string().max(100).optional(),
  packSize: z.number().min(0, "Pack size must be 0 or greater").optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

interface AddProductFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product;
  onProductSaved: () => void;
  startVoice?: boolean;
}

const KARYANA_UNITS: Array<{ value: Product["unit"]; label: string }> = [
  { value: 'piece', label: 'Piece' },
  { value: 'dozen', label: 'Dozen' },
  { value: 'packet', label: 'Packet' },
  { value: 'box', label: 'Box' },
  { value: 'carton', label: 'Carton' },
  { value: 'kg', label: 'Kilogram' },
  { value: 'gram', label: 'Gram' },
  { value: 'liter', label: 'Liter' },
];

const CATEGORIES = [
  'Flour & Grains', 'Rice', 'Pulses & Beans', 'Cooking Oil & Ghee', 'Salt, Sugar & Sweeteners',
  'Spices & Masala', 'Tea & Coffee', 'Dairy & Eggs', 'Bakery & Breakfast', 'Biscuits & Snacks',
  'Sweets & Confectionery', 'Beverages', 'Condiments & Sauces', 'Fresh Fruits', 'Fresh Vegetables',
  'Frozen Foods', 'Cleaning & Household', 'Personal Care', 'Baby & Family', 'Other'
];

const LEGACY_UNIT_LABELS: Record<Product["unit"], string> = {
  piece: 'Piece',
  dozen: 'Dozen',
  packet: 'Packet',
  kg: 'Kilogram',
  gram: 'Gram',
  liter: 'Liter',
  meter: 'Meter',
  box: 'Box',
  carton: 'Carton',
  service: 'Service',
};

export function AddProductForm({ open, onOpenChange, product, onProductSaved, startVoice = false }: AddProductFormProps) {
  const { toast } = useToast();
  const [voiceOpen, setVoiceOpen] = useState(startVoice);
  useEffect(() => { if (open) setVoiceOpen(startVoice); }, [open, startVoice]);
  const [pageLanguage] = useProductLanguage();
  const [nameLanguage, setNameLanguage] = useState<string>(pageLanguage);
  const [extraNames, setExtraNames] = useState<Record<string, string>>({});
  const [newLanguage, setNewLanguage] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const categoryOptions = product && !CATEGORIES.includes(product.category)
    ? [product.category, ...CATEGORIES]
    : CATEGORIES;
  const unitOptions = product && !KARYANA_UNITS.some((unit) => unit.value === product.unit)
    ? [{ value: product.unit, label: LEGACY_UNIT_LABELS[product.unit] }, ...KARYANA_UNITS]
    : KARYANA_UNITS;
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [tags, setTags] = useState<string[]>(product?.tags || []);
  const [newTag, setNewTag] = useState('');

  const { control, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<ProductFormData>({
    resolver: productFormResolver(productSchema),
    defaultValues: {
      name: '',
      description: '',
      category: '',
      price: 0,
      cost: 0,
      sku: '',
      barcode: '',
      stock: 0,
      minStock: 5,
      unit: 'piece',
      supplierId: 'none',
      isActive: true,
      nameUr: '',
      nameAr: '',
      nameFa: '',
      packSize: 0,
    },
  });

  useEffect(() => {
    setSuppliers(supplierStorage.getAll().filter(s => s.isActive));
  }, []);

  useEffect(() => {
    if (open) {
      setNameLanguage(pageLanguage);
      setExtraNames(Object.fromEntries(Object.entries(product?.translations ?? {}).filter(([code]) => !["ur","ar","fa"].includes(code))) as Record<string,string>);
      if (product) {
        // Edit mode
        setValue('name', product.name);
        setValue('description', product.description || '');
        setValue('category', product.category);
        setValue('price', product.price);
        setValue('cost', product.cost);
        setValue('sku', product.sku);
        setValue('barcode', product.barcode || '');
        setValue('stock', product.stock);
        setValue('minStock', product.minStock);
        setValue('unit', product.unit);
        setValue('supplierId', product.supplierId || 'none');
        setValue('isActive', product.isActive);
        setValue('nameUr', product.translations?.ur || '');
        setValue('nameAr', product.translations?.ar || '');
        setValue('nameFa', product.translations?.fa || '');
        setValue('packSize', product.packSize || 0);
        setTags(product.tags || []);
      } else {
        // Add mode
        reset();
        setTags([]);
        setValue('sku', `SKU-${Date.now().toString().slice(-6)}`);
      }
    }
  }, [open, product, reset, setValue, pageLanguage]);

  const margin = productMargin(watch('price'), watch('cost'));
  const currency = settingsStorage.get().currency;
  const [wholesaleRate, setWholesaleRate] = useState("");
  const [wholesaleBasis, setWholesaleBasis] = useState<"maund" | "pack">("maund");
  const watchedUnit = watch('unit');
  const watchedPack = watch('packSize') || 0;
  const watchedPrice = watch('price') || 0;
  const wholesaleHint = watchedPrice > 0
    ? [watchedUnit === 'kg' ? `1 man (40 kg) = ${currency} ${(watchedPrice * 40).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '',
       watchedPack > 0 ? `1 pack (${watchedPack} ${watchedUnit}) = ${currency} ${(watchedPrice * watchedPack).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '']
      .filter(Boolean).join(' · ')
    : '';
  const applyWholesaleRate = () => {
    const rate = parseFloat(wholesaleRate);
    if (!(rate > 0)) return;
    let divisor = 0;
    if (wholesaleBasis === 'maund') divisor = watchedUnit === 'kg' ? 40 : watchedUnit === 'gram' ? 40000 : 0;
    else divisor = watchedPack;
    if (!divisor) {
      toast({ title: "Can’t convert this rate", description: wholesaleBasis === 'maund' ? "A man rate needs the unit set to kg or gram." : "Enter the pack size first.", variant: "destructive" });
      return;
    }
    setValue('price', Math.round((rate / divisor) * 10000) / 10000, { shouldValidate: true });
  };

  const onSubmit = async (data: ProductFormData) => {
    try {
      const { nameUr, nameAr, nameFa, packSize, ...rest } = data;
      const translations = {
        ...extraNames,
        ...(nameUr?.trim() ? { ur: nameUr.trim() } : {}),
        ...(nameAr?.trim() ? { ar: nameAr.trim() } : {}),
        ...(nameFa?.trim() ? { fa: nameFa.trim() } : {}),
      };
      const productData = {
        ...rest,
        supplierId: data.supplierId === 'none' ? undefined : data.supplierId,
        ...buildProductNames(data.name, translations),
        packSize: packSize && packSize > 0 ? packSize : undefined,
        tags,
      };

      if (product) {
        productStorage.update(product.id, productData);
        logAuditEvent("product_updated", {
          product_name: data.name,
          sku: data.sku,
          category: data.category,
        });
        toast({
          title: "Product Updated",
          description: `${data.name} has been updated successfully.`,
        });
      } else {
        productStorage.add(productData);
        logAuditEvent("product_created", {
          product_name: data.name,
          sku: data.sku,
          category: data.category,
          price: data.price,
          stock: data.stock,
        });
        toast({
          title: "Product Added",
          description: `${data.name} has been added successfully.`,
        });
      }

      // Sync data across devices
      syncManager.syncProducts();

      onProductSaved();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save product",
        variant: "destructive",
      });
    }
  };

  const addTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      setTags([...tags, newTag.trim()]);
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto animate-scale-in">
        <DialogHeader>
          <DialogTitle>{product ? 'Edit Product' : 'Add New Product'}</DialogTitle>
          <DialogDescription>
            {product ? 'Update product information' : 'Add a new product to your inventory'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Button type="button" variant="outline" onClick={() => setVoiceOpen(v => !v)}>{voiceOpen ? "Hide voice entry" : "Add by voice"}</Button>
          {voiceOpen && <VoiceProductPanel categories={categoryOptions} onApply={draft => {
            for (const [key, value] of Object.entries(voiceProductPatch(draft, watch('name')))) setValue(key as keyof ProductFormData, value as never, { shouldDirty: true, shouldValidate: true });
            toast({ title: "Voice draft applied", description: "Review all fields before saving. No product has been saved yet." });
          }}/>}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 space-y-2">
              <Label htmlFor="edit-name-language">Edit name in</Label>
              <Select value={nameLanguage} onValueChange={setNameLanguage}><SelectTrigger id="edit-name-language" aria-label="Edit name language"><SelectValue /></SelectTrigger><SelectContent>
                {PRODUCT_LANGUAGES.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                {Object.keys(extraNames).filter(code => code !== 'en').map(code => <SelectItem key={code} value={code}>{code.toUpperCase()}</SelectItem>)}
              </SelectContent></Select>
              <Label htmlFor="product-name-edit">Product Name ({nameLanguage.toUpperCase()}) *</Label>
              {(['en','ur','ar','fa'].includes(nameLanguage)) ? <Controller key={nameLanguage}
                name={nameLanguage === 'en' ? 'name' : nameLanguage === 'ur' ? 'nameUr' : nameLanguage === 'ar' ? 'nameAr' : 'nameFa'} control={control}
                render={({field}) => <Input {...field} id="product-name-edit" value={field.value ?? ''} dir={isRtl(nameLanguage as ProductLanguage) ? 'rtl' : 'ltr'} placeholder={product?.name ?? 'Enter product name'} />} />
                : <Input id="product-name-edit" dir="auto" value={extraNames[nameLanguage] ?? ''} onChange={e => setExtraNames(prev => ({...prev,[nameLanguage]:e.target.value}))} />}
              {errors.name && <p className="text-sm text-destructive">{errors.name.message} (English / primary name)</p>}
              <p className="text-xs text-muted-foreground">Only this language’s name changes. Other names are kept; empty translations use the primary name.</p>
              <div className="flex gap-2"><Input aria-label="Additional name language code" value={newLanguage} onChange={e => setNewLanguage(e.target.value)} placeholder="Other language code, e.g. ps" /><Button type="button" variant="outline" onClick={() => {
                const code = newLanguage.trim().toLowerCase(); if (!/^[a-z]{2,3}(?:-[a-z]{2})?$/.test(code)) return;
                if (!['en','ur','ar','fa'].includes(code)) setExtraNames(prev => ({...prev,[code]:prev[code] ?? ''})); setNameLanguage(code); setNewLanguage('');
              }}>Add language</Button></div>
            </div>

            {/* SKU */}
            <div>
              <Label htmlFor="sku">SKU *</Label>
              <Controller
                name="sku"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    placeholder="Product SKU"
                    className={errors.sku ? "border-destructive" : ""}
                  />
                )}
              />
              {errors.sku && <p className="text-sm text-destructive mt-1">{errors.sku.message}</p>}
            </div>

            {/* Barcode */}
            <div>
              <Label htmlFor="barcode">Barcode</Label>
              <div className="flex gap-2"><Controller
                name="barcode"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id="barcode"
                    placeholder="Product barcode"
                  />
                )}
              /><Button type="button" size="icon" variant="outline" aria-label="Scan product barcode" onClick={() => setScannerOpen(true)}><Camera className="h-4 w-4" /></Button></div>
            </div>

            {/* Category */}
            <div>
              <Label htmlFor="category">Category *</Label>
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger className={errors.category ? "border-destructive" : ""}>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categoryOptions.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.category && <p className="text-sm text-destructive mt-1">{errors.category.message}</p>}
            </div>

            {/* Unit */}
            <div>
              <Label htmlFor="unit">Unit *</Label>
              <Controller
                name="unit"
                control={control}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select unit" />
                    </SelectTrigger>
                    <SelectContent>
                      {unitOptions.map((unit) => (
                        <SelectItem key={unit.value} value={unit.value}>
                          {unit.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Price */}
            <div>
              <Label htmlFor="price">Sale Price *</Label>
              <Controller
                name="price"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={field.name}
                    type="number"
                    step="0.01"
                    min="0"
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className={errors.price ? "border-destructive" : ""}
                  />
                )}
              />
              {errors.price && <p className="text-sm text-destructive mt-1">{errors.price.message}</p>}
            </div>

            {/* Cost */}
            <div>
              <Label htmlFor="cost">Purchase Price</Label>
              <Controller
                name="cost"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    id={field.name}
                    type="number"
                    step="0.01"
                    min="0"
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className={errors.cost ? "border-destructive" : ""}
                  />
                )}
              />
              {errors.cost && <p className="text-sm text-destructive mt-1">{errors.cost.message}</p>}
            </div>

            <div className="md:col-span-2">
              <Badge variant={margin.profit < 0 ? "destructive" : "secondary"}>
                Unit Profit: {currency} {margin.profit.toFixed(2)} · {margin.margin === null ? '—' : `${margin.margin.toFixed(1)}%`} margin
              </Badge>
              {margin.profit < 0 && <p className="text-sm text-destructive mt-2">Sale Price is below Purchase Price.</p>}
            </div>

            {/* Wholesale pack */}
            <div className="md:col-span-2 grid gap-3 rounded-md border border-border/60 p-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="packSize">Pack / carton size (in {watch('unit')})</Label>
                <Controller name="packSize" control={control} render={({ field }) => (
                  <Input {...field} id="packSize" type="number" min="0" step="0.001" value={field.value || ""}
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)} placeholder="e.g. 16" />
                )} />
                <p className="mt-1 text-xs text-muted-foreground">Lets you sell “2 pack” or “2 peti”; stock is still counted in {watch('unit')}.</p>
              </div>
              <div>
                <Label htmlFor="wholesaleRate">Set sale price from a wholesale rate</Label>
                <div className="flex gap-2">
                  <Input id="wholesaleRate" type="number" min="0" step="0.01" value={wholesaleRate} onChange={(e) => setWholesaleRate(e.target.value)} placeholder="e.g. 47500" />
                  <Select value={wholesaleBasis} onValueChange={(value) => setWholesaleBasis(value as "maund" | "pack")}>
                    <SelectTrigger className="w-[130px]" aria-label="Wholesale rate basis"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="maund">per man (40 kg)</SelectItem>
                      <SelectItem value="pack">per pack</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" onClick={applyWholesaleRate}>Apply</Button>
                </div>
                {wholesaleHint && <p className="mt-1 text-xs text-muted-foreground">{wholesaleHint}</p>}
              </div>
            </div>

            {/* Stock */}
            <div>
              <Label htmlFor="stock">Current Stock *</Label>
              <Controller
                name="stock"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    type="number"
                    min="0"
                    step="0.001"
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    placeholder="0"
                    className={errors.stock ? "border-destructive" : ""}
                  />
                )}
              />
              {errors.stock && <p className="text-sm text-destructive mt-1">{errors.stock.message}</p>}
            </div>

            {/* Min Stock */}
            <div>
              <Label htmlFor="minStock">Minimum Stock *</Label>
              <Controller
                name="minStock"
                control={control}
                render={({ field }) => (
                  <Input
                    {...field}
                    type="number"
                    min="0"
                    step="0.001"
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                    placeholder="5"
                    className={errors.minStock ? "border-destructive" : ""}
                  />
                )}
              />
              {errors.minStock && <p className="text-sm text-destructive mt-1">{errors.minStock.message}</p>}
            </div>

            {/* Supplier */}
            <div>
              <Label htmlFor="supplierId">Supplier</Label>
              <Controller
                name="supplierId"
                control={control}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select supplier" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Supplier</SelectItem>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.id}>
                          {supplier.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Active Status */}
            <div className="flex items-center space-x-2">
              <Controller
                name="isActive"
                control={control}
                render={({ field }) => (
                  <Switch
                    id="isActive"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Label htmlFor="isActive">Active Product</Label>
            </div>
          </div>

          {/* Description */}
          <div>
            <Label htmlFor="description">Description</Label>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <Textarea
                  {...field}
                  placeholder="Product description..."
                  rows={3}
                />
              )}
            />
          </div>

          {/* Tags */}
          <div>
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-2 mb-2">
              {tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="hover-scale">
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="ml-1 hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="Add tag..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={addTag}>
                Add
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isSubmitting}
              className="bg-gradient-primary hover:opacity-90 transition-opacity"
            >
              {isSubmitting ? 'Saving...' : (product ? 'Update Product' : 'Add Product')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
      <BarcodeScanner open={scannerOpen} onOpenChange={setScannerOpen} onScan={code => setValue('barcode', code)} />
    </Dialog>
  );
}