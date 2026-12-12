import { SettingsForm } from "@/components/settings/SettingsForm";
import { AccountSecurityForm } from "@/components/settings/AccountSecurityForm";
import { BackupRestore } from "@/components/settings/BackupRestore";
import { StoreDataReset } from "@/components/settings/StoreDataReset";
import { AutoResolveSettings } from "@/components/sync/AutoResolveSettings";

export default function Settings() {
  return (
    <div className="space-y-6 bg-gradient-settings p-6 rounded-xl backdrop-blur-sm">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Configure your application preferences</p>
      </div>

      <SettingsForm />

      <AccountSecurityForm />
      
      <AutoResolveSettings />

      <BackupRestore />

      <StoreDataReset />
    </div>
  );
}
