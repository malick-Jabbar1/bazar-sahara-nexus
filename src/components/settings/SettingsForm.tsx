import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { settingsStorage } from "@/lib/storage";
import { CURRENCIES, CURRENCY_REGIONS } from "@/lib/currencies";
import { AppSettings } from "@/types";
import { Settings, Save } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_UNIT_CONVERSIONS, type UnitConversionSettings } from "@/lib/unitConversions";

export function SettingsForm() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<AppSettings>({
    currency: "PKR",
    dateFormat: "dd/MM/yyyy",
    theme: "system",
    taxRate: 18,
    businessName: "MJ Traders",
    lowStockThreshold: 10,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const currentSettings = settingsStorage.get();
    setSettings(currentSettings);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    try {
      settingsStorage.save(settings);
      
      toast({
        title: "Settings Saved",
        description: "Your application settings have been updated successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save settings. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (field: keyof AppSettings, value: any) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleUnitConversionChange = (field: keyof UnitConversionSettings, rawValue: string, optional = false) => {
    const parsed = rawValue.trim() ? Number(rawValue) : undefined;
    const value = parsed !== undefined && Number.isFinite(parsed) && parsed > 0
      ? parsed
      : optional ? undefined : DEFAULT_UNIT_CONVERSIONS[field as "dozenToPiece" | "gramsPerKg"];
    setSettings((prev) => ({
      ...prev,
      unitConversions: { ...DEFAULT_UNIT_CONVERSIONS, ...prev.unitConversions, [field]: value },
    }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="animate-fade-in">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Business Settings
          </CardTitle>
          <CardDescription>
            Configure your business information and preferences
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="businessName">Business Name</Label>
              <Input
                id="businessName"
                value={settings.businessName}
                onChange={(e) => handleChange("businessName", e.target.value)}
                placeholder="Enter your business name"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="businessPhone">Business Phone</Label>
                <Input
                  id="businessPhone"
                  value={settings.businessPhone || ""}
                  onChange={(e) => handleChange("businessPhone", e.target.value)}
                  placeholder="Enter phone number"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="businessEmail">Business Email</Label>
                <Input
                  id="businessEmail"
                  type="email"
                  value={settings.businessEmail || ""}
                  onChange={(e) => handleChange("businessEmail", e.target.value)}
                  placeholder="Enter email address"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="businessAddress">Business Address</Label>
              <Textarea
                id="businessAddress"
                value={settings.businessAddress || ""}
                onChange={(e) => handleChange("businessAddress", e.target.value)}
                placeholder="Enter your business address"
                rows={2}
              />
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                <Select
                  value={settings.currency}
                  onValueChange={(value) => handleChange("currency", value)}
                >
                  <SelectTrigger id="currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-[400px]">
                    {Object.entries(CURRENCY_REGIONS).map(([region, currencies]) => (
                      <div key={region}>
                        <div className="px-2 py-1.5 text-sm font-semibold text-muted-foreground">
                          {region}
                        </div>
                        {currencies.map((currency) => (
                          <SelectItem key={currency.code} value={currency.code}>
                            {currency.code} - {currency.name} ({currency.symbol})
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Currency used throughout the application
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dateFormat">Date Format</Label>
                <Select
                  value={settings.dateFormat}
                  onValueChange={(value) => handleChange("dateFormat", value)}
                >
                  <SelectTrigger id="dateFormat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MM/dd/yyyy">MM/DD/YYYY</SelectItem>
                    <SelectItem value="dd/MM/yyyy">DD/MM/YYYY</SelectItem>
                    <SelectItem value="yyyy-MM-dd">YYYY-MM-DD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="space-y-4">
              <div>
                <h3 className="font-medium">Unit conversions</h3>
                <p className="text-sm text-muted-foreground">Unconfigured package sizes are never converted automatically.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="dozenToPiece">Pieces in a dozen</Label>
                  <Input id="dozenToPiece" type="number" min="0.001" step="0.001" value={settings.unitConversions?.dozenToPiece ?? 12} onChange={(e) => handleUnitConversionChange("dozenToPiece", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gramsPerKg">Grams in 1 kilogram</Label>
                  <Input id="gramsPerKg" type="number" min="0.001" step="0.001" value={settings.unitConversions?.gramsPerKg ?? 1000} onChange={(e) => handleUnitConversionChange("gramsPerKg", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="piecesPerPacket">Pieces in a packet</Label>
                  <Input id="piecesPerPacket" type="number" min="0.001" step="0.001" placeholder="Not set" value={settings.unitConversions?.piecesPerPacket ?? ""} onChange={(e) => handleUnitConversionChange("piecesPerPacket", e.target.value, true)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="piecesPerBox">Pieces in a box</Label>
                  <Input id="piecesPerBox" type="number" min="0.001" step="0.001" placeholder="Not set" value={settings.unitConversions?.piecesPerBox ?? ""} onChange={(e) => handleUnitConversionChange("piecesPerBox", e.target.value, true)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="piecesPerCarton">Pieces in a carton</Label>
                  <Input id="piecesPerCarton" type="number" min="0.001" step="0.001" placeholder="Not set" value={settings.unitConversions?.piecesPerCarton ?? ""} onChange={(e) => handleUnitConversionChange("piecesPerCarton", e.target.value, true)} />
                </div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="taxRate">Tax Rate (%)</Label>
                <Input
                  id="taxRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={settings.taxRate}
                  onChange={(e) => handleChange("taxRate", parseFloat(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">
                  Default tax rate applied to sales
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="lowStockThreshold">Low Stock Alert</Label>
                <Input
                  id="lowStockThreshold"
                  type="number"
                  min="0"
                  value={settings.lowStockThreshold}
                  onChange={(e) => handleChange("lowStockThreshold", parseInt(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">
                  Alert when stock falls below this quantity
                </p>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="theme">Theme Preference</Label>
              <Select
                value={settings.theme}
                onValueChange={(value: "light" | "dark" | "system") =>
                  handleChange("theme", value)
                }
              >
                <SelectTrigger id="theme">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Choose how the application looks
              </p>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="receiptFooter">Receipt Footer</Label>
              <Textarea
                id="receiptFooter"
                value={settings.receiptFooter || ""}
                onChange={(e) => handleChange("receiptFooter", e.target.value)}
                placeholder="Thank you for shopping at MJ Traders!"
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                This text will appear at the bottom of printed receipts
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <Button type="submit" disabled={isSaving} className="gap-2">
              <Save className="h-4 w-4" />
              {isSaving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
