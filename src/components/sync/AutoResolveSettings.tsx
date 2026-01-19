import { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Settings,
  Monitor,
  Smartphone,
  Clock,
  History,
  Zap,
  RotateCcw,
} from 'lucide-react';
import {
  conflictManager,
  AutoResolveRule,
  AutoResolveSettings as SettingsType,
} from '@/lib/conflictManager';
import { toast } from 'sonner';

const RULE_OPTIONS: { value: AutoResolveRule; label: string; icon: React.ReactNode; description: string }[] = [
  { 
    value: 'manual', 
    label: 'Manual Review', 
    icon: <Settings className="w-4 h-4" />,
    description: 'Review each conflict manually'
  },
  { 
    value: 'prefer-local', 
    label: 'Prefer Local', 
    icon: <Monitor className="w-4 h-4" />,
    description: 'Always keep this device\'s version'
  },
  { 
    value: 'prefer-remote', 
    label: 'Prefer Remote', 
    icon: <Smartphone className="w-4 h-4" />,
    description: 'Always keep other device\'s version'
  },
  { 
    value: 'prefer-newest', 
    label: 'Prefer Newest', 
    icon: <Clock className="w-4 h-4" />,
    description: 'Keep the most recently updated version'
  },
  { 
    value: 'prefer-oldest', 
    label: 'Prefer Oldest', 
    icon: <History className="w-4 h-4" />,
    description: 'Keep the first version (original edit)'
  },
];

const DATA_TYPES = [
  { key: 'products', label: 'Products' },
  { key: 'customers', label: 'Customers' },
  { key: 'sales', label: 'Sales' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'employees', label: 'Employees' },
  { key: 'locations', label: 'Locations' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'purchase-orders', label: 'Purchase Orders' },
  { key: 'returns', label: 'Returns' },
  { key: 'adjustments', label: 'Stock Adjustments' },
];

export function AutoResolveSettings() {
  const [settings, setSettings] = useState<SettingsType>(conflictManager.getSettings());
  const [autoResolvedCount, setAutoResolvedCount] = useState(0);

  useEffect(() => {
    const updateSettings = () => {
      setSettings(conflictManager.getSettings());
      setAutoResolvedCount(conflictManager.getAutoResolvedConflicts().length);
    };

    updateSettings();
    const unsubscribe = conflictManager.subscribe(updateSettings);
    return () => { unsubscribe(); };
  }, []);

  const handleToggleEnabled = (enabled: boolean) => {
    conflictManager.updateSettings({ enabled });
    toast.success(enabled ? 'Auto-resolve enabled' : 'Auto-resolve disabled');
  };

  const handleGlobalRuleChange = (rule: AutoResolveRule) => {
    conflictManager.updateSettings({ globalRule: rule });
    toast.success(`Default rule set to: ${RULE_OPTIONS.find(r => r.value === rule)?.label}`);
  };

  const handleDataTypeRuleChange = (dataType: string, rule: AutoResolveRule) => {
    conflictManager.setDataTypeRule(dataType, rule);
  };

  const handleAutoResolveNow = () => {
    const count = conflictManager.autoResolveAllPending();
    if (count > 0) {
      toast.success(`Auto-resolved ${count} conflict${count > 1 ? 's' : ''}`);
    } else {
      toast.info('No conflicts to auto-resolve');
    }
  };

  const handleClearAutoResolved = () => {
    conflictManager.clearAutoResolvedConflicts();
    toast.success('Cleared auto-resolved history');
  };

  const getRuleLabel = (rule: AutoResolveRule) => {
    return RULE_OPTIONS.find(r => r.value === rule)?.label || rule;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="w-5 h-5" />
          Auto-Resolve Settings
        </CardTitle>
        <CardDescription>
          Configure automatic conflict resolution rules to reduce manual intervention
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Enable Toggle */}
        <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/50">
          <div className="space-y-1">
            <Label htmlFor="auto-resolve-toggle" className="text-base font-medium">
              Enable Auto-Resolve
            </Label>
            <p className="text-sm text-muted-foreground">
              Automatically resolve conflicts based on your configured rules
            </p>
          </div>
          <Switch
            id="auto-resolve-toggle"
            checked={settings.enabled}
            onCheckedChange={handleToggleEnabled}
          />
        </div>

        {/* Global Rule */}
        <div className="space-y-3">
          <Label className="text-base font-medium">Default Resolution Rule</Label>
          <p className="text-sm text-muted-foreground">
            Applied to all data types unless overridden below
          </p>
          <Select value={settings.globalRule} onValueChange={handleGlobalRuleChange}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RULE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <div className="flex items-center gap-2">
                    {option.icon}
                    <div>
                      <span className="font-medium">{option.label}</span>
                      <span className="text-muted-foreground ml-2 text-xs">
                        - {option.description}
                      </span>
                    </div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Separator />

        {/* Per-Data Type Rules */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-base font-medium">Data Type Rules</Label>
              <p className="text-sm text-muted-foreground">
                Override the default rule for specific data types
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                conflictManager.updateSettings({ dataTypeRules: {} });
                toast.success('Reset all data type rules to default');
              }}
            >
              <RotateCcw className="w-4 h-4 mr-1" />
              Reset All
            </Button>
          </div>

          <div className="grid gap-3">
            {DATA_TYPES.map(({ key, label }) => {
              const currentRule = settings.dataTypeRules[key] || 'default';
              const isCustom = currentRule !== 'default' && settings.dataTypeRules[key];
              
              return (
                <div
                  key={key}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-medium">{label}</span>
                    {isCustom && (
                      <Badge variant="secondary" className="text-xs">
                        Custom
                      </Badge>
                    )}
                  </div>
                  <Select
                    value={settings.dataTypeRules[key] || 'default'}
                    onValueChange={(value) => {
                      if (value === 'default') {
                        const newRules = { ...settings.dataTypeRules };
                        delete newRules[key];
                        conflictManager.updateSettings({ dataTypeRules: newRules });
                      } else {
                        handleDataTypeRuleChange(key, value as AutoResolveRule);
                      }
                    }}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">
                        <span className="text-muted-foreground">
                          Use Default ({getRuleLabel(settings.globalRule)})
                        </span>
                      </SelectItem>
                      {RULE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            {option.icon}
                            <span>{option.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
        </div>

        <Separator />

        {/* Actions */}
        <div className="flex items-center gap-3">
          <Button
            variant="default"
            onClick={handleAutoResolveNow}
            disabled={!settings.enabled || settings.globalRule === 'manual'}
          >
            <Zap className="w-4 h-4 mr-2" />
            Auto-Resolve Pending Conflicts
          </Button>
          {autoResolvedCount > 0 && (
            <Button variant="outline" onClick={handleClearAutoResolved}>
              Clear History ({autoResolvedCount})
            </Button>
          )}
        </div>

        {!settings.enabled && (
          <p className="text-sm text-muted-foreground text-center p-3 bg-muted/50 rounded-lg">
            Enable auto-resolve above to use automatic conflict resolution
          </p>
        )}
      </CardContent>
    </Card>
  );
}