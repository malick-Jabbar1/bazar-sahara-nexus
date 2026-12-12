import { useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { DatabaseBackup, Share2, Upload } from "lucide-react";
import { backupFileName, buildBackup, restoreBackup } from "@/lib/storeBackup";
import { useStoreBrand } from "@/hooks/useStore";

export function BackupRestore() {
  const brand = useStoreBrand();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const makeFile = async () => {
    const backup = await buildBackup(brand.name);
    return new File([JSON.stringify(backup)], backupFileName(brand.name), { type: "application/json" });
  };
  const download = async () => {
    const file = await makeFile();
    const url = URL.createObjectURL(file);
    const a = document.createElement("a"); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Backup downloaded");
  };
  const share = async () => {
    const file = await makeFile();
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: `${brand.name} backup` }); } catch { /* cancelled */ }
    } else {
      await download();
      toast.info("Sharing isn't supported here — the file was downloaded. Attach it in WhatsApp.");
    }
  };
  const restore = async (f: File) => {
    if (!confirm("Restoring replaces all store records on this device with the backup. Continue?")) return;
    setBusy(true);
    try {
      const n = await restoreBackup(await f.text());
      toast.success(`Restored ${n} record groups. Reloading…`);
      setTimeout(() => window.location.reload(), 800);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Restore failed"); } finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><DatabaseBackup className="h-5 w-5" />Backup & Restore</CardTitle>
        <CardDescription>Your store records live on this device. Save a backup daily so a lost or broken device loses nothing.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button onClick={download}>Download backup</Button>
        <Button variant="secondary" onClick={share} className="gap-2"><Share2 className="h-4 w-4" />Share to WhatsApp</Button>
        <Button variant="outline" disabled={busy} onClick={() => input.current?.click()} className="gap-2"><Upload className="h-4 w-4" />Restore from file</Button>
        <input ref={input} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) restore(f); }} />
      </CardContent>
    </Card>
  );
}
