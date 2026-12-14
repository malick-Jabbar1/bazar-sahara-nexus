import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useStoreBrand } from "@/hooks/useStore";
import type { LicenseVerdict } from "@/lib/storeLicense";
import { PLATFORM_SUPPORT } from "@/lib/platform";

export function StoreLockScreen({ verdict }: { verdict: LicenseVerdict }) {
  const { signOut } = useAuth();
  const brand = useStoreBrand();
  const wa = PLATFORM_SUPPORT.whatsapp.replace(/\D/g, "");
  return (
    <div className="min-h-svh flex items-center justify-center bg-gradient-hero p-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 text-center space-y-4 shadow-elegant">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/15"><Lock className="h-7 w-7 text-destructive" /></div>
        <h1 className="text-2xl font-bold">Subscription Suspended</h1>
        <p className="text-sm text-muted-foreground">{brand.name}</p>
        <p>{verdict.message}</p>
        <p className="text-sm text-muted-foreground">Please contact {PLATFORM_SUPPORT.name} to settle your balance and reactivate your store. Your records are safe on this device.</p>
        {PLATFORM_SUPPORT.paymentDetails && (
          <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
            Send your payment to <span className="font-semibold">{PLATFORM_SUPPORT.paymentDetails}</span>
          </p>
        )}
        <div className="flex flex-col gap-2">
          {wa && <Button asChild><a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">WhatsApp {PLATFORM_SUPPORT.displayPhone}</a></Button>}
          <Button asChild variant="outline"><a href={`mailto:${PLATFORM_SUPPORT.email}`}>Email {PLATFORM_SUPPORT.email}</a></Button>
          <Button variant="outline" onClick={() => window.location.reload()}>Check again</Button>
          <Button variant="ghost" onClick={signOut}>Sign out</Button>
        </div>
      </div>
    </div>
  );
}
