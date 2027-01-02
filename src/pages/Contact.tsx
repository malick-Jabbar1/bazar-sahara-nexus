import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Bot, Cloud, Code2, Copy, ExternalLink, Globe2, HeartPulse, Mail, MessageCircle, MonitorSmartphone, Phone, Printer, ScanBarcode, ShoppingBag, WifiOff, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PioneerLogo } from "@/components/brand/PioneerLogo";
import { PLATFORM_APP, PLATFORM_SUPPORT } from "@/lib/platform";
import logo from "@/assets/pioneer_digital_logo.png.asset.json";

const copy = async (label: string, value: string) => {
  try { await navigator.clipboard.writeText(value); toast.success(`${label} number copied`); }
  catch { toast.error("Could not copy. Please note the number manually."); }
};

const services = [
  { icon: HeartPulse, title: "Healthcare ERPs", text: "Hospital, clinic, pharmacy and lab systems." },
  { icon: ShoppingBag, title: "Retail & POS", text: "Multi-store billing, stock and accounting." },
  { icon: MonitorSmartphone, title: "Web & Mobile Apps", text: "Websites, Android and iOS applications." },
  { icon: Bot, title: "AI & Automation", text: "Smart assistants, voice and workflow automation." },
  { icon: Cloud, title: "Cloud Solutions", text: "Secure, scalable hosting and integrations." },
  { icon: Code2, title: "Custom Software", text: "Tailored systems for any business." },
];

const guides = [
  { icon: Printer, title: "Thermal printer", text: "Choose 58 mm or 80 mm paper in the Print Receipt window. On an Android phone, plug the printer in with an OTG cable, open the app in Chrome and tap USB Printer. On a computer, tap Print Receipt and turn off headers and margins in the print window." },
  { icon: ScanBarcode, title: "Barcode scanner", text: "Plug in the USB scanner, click the barcode box on the billing screen and scan — no setup is needed." },
  { icon: WifiOff, title: "Offline working", text: "Keep billing when the internet drops. Records stay on this device and sync when you are back online." },
  { icon: Wrench, title: "Remote help", text: "Install AnyDesk or TeamViewer, then WhatsApp us your ID so a technician can connect and help." },
];

export default function Contact() {
  const publicPage = useLocation().pathname === "/support";
  const wa = `https://wa.me/${PLATFORM_SUPPORT.whatsapp}`;

  return (
    <div className={publicPage ? "min-h-svh bg-gradient-hero p-4 sm:p-8" : "space-y-0"}>
      <div className="mx-auto max-w-6xl space-y-8">
        {publicPage && (
          <Button asChild variant="ghost" size="sm"><Link to="/auth"><ArrowLeft className="mr-2 h-4 w-4" />Back to sign in</Link></Button>
        )}

        <section className="glass-panel relative overflow-hidden rounded-2xl p-6 sm:p-10">
          <div className="flex flex-col items-center gap-6 text-center md:flex-row md:text-left">
            <PioneerLogo size={112} />
            <div className="space-y-2">
              <Badge className="bg-gold text-gold-foreground hover:bg-gold">Contact & Support</Badge>
              <h1 className="font-display text-3xl font-bold sm:text-4xl">{PLATFORM_APP.name}</h1>
              <p className="text-gold-gradient text-sm font-bold tracking-[0.35em]">{PLATFORM_APP.slogan}</p>
              <p className="max-w-xl text-muted-foreground">Help with your store, subscription, printers and scanners — and a global team ready to build your next software.</p>
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <a href={wa} target="_blank" rel="noreferrer" className="glass-panel rounded-xl p-5 transition hover:-translate-y-0.5">
            <MessageCircle className="mb-3 h-7 w-7 text-gold" /><h2 className="font-semibold">WhatsApp</h2>
            <p className="text-sm text-muted-foreground">{PLATFORM_SUPPORT.displayPhone}</p>
          </a>
          <a href={`tel:+${PLATFORM_SUPPORT.whatsapp}`} className="glass-panel rounded-xl p-5 transition hover:-translate-y-0.5">
            <Phone className="mb-3 h-7 w-7 text-gold" /><h2 className="font-semibold">Call us</h2>
            <p className="text-sm text-muted-foreground">{PLATFORM_SUPPORT.internationalPhone}</p>
          </a>
          <a href={`mailto:${PLATFORM_SUPPORT.email}`} className="glass-panel rounded-xl p-5 transition hover:-translate-y-0.5">
            <Mail className="mb-3 h-7 w-7 text-gold" /><h2 className="font-semibold">Email</h2>
            <p className="break-all text-sm text-muted-foreground">{PLATFORM_SUPPORT.email}</p>
          </a>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">Subscription payments</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {PLATFORM_SUPPORT.paymentMethods.map((m) => (
              <div key={m.name} className="glass-panel flex items-center justify-between rounded-xl p-5">
                <div><p className="text-sm text-muted-foreground">{m.name}</p><p className="text-lg font-bold tracking-wide">{m.number}</p></div>
                <Button size="icon" variant="outline" aria-label={`Copy ${m.name} number`} onClick={() => copy(m.name, m.number)}><Copy className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">After paying, send the screenshot on WhatsApp with your store name so your licence is renewed.</p>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">Quick help</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {guides.map((g) => (
              <div key={g.title} className="glass-panel rounded-xl p-5">
                <g.icon className="mb-2 h-6 w-6 text-royal" /><h3 className="font-semibold">{g.title}</h3>
                <p className="text-sm text-muted-foreground">{g.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel grid items-center gap-8 rounded-2xl p-6 sm:p-10 lg:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <Badge variant="outline" className="border-gold text-gold"><Globe2 className="mr-1 h-3 w-3" />Global IT Solutions</Badge>
            <h2 className="font-display text-2xl font-bold sm:text-3xl">{PLATFORM_SUPPORT.name}</h2>
            <p className="text-muted-foreground">Innovate. Automate. Transform. We design and engineer software for businesses worldwide.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {services.map((s) => (
                <div key={s.title} className="flex gap-3 rounded-lg border border-border/60 p-3">
                  <s.icon className="h-5 w-5 shrink-0 text-gold" />
                  <div><p className="text-sm font-semibold">{s.title}</p><p className="text-xs text-muted-foreground">{s.text}</p></div>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-gold/40 bg-gold/10 p-4">
              <p className="text-xs font-semibold tracking-widest text-gold">FLAGSHIP PLATFORM</p>
              <p className="font-semibold">{PLATFORM_SUPPORT.flagship.name} — Global Hospital & Healthcare Management</p>
              <p className="mb-3 text-sm text-muted-foreground">Hospitals, clinics, patient records, pharmacy, lab and medical billing.</p>
              <Button asChild className="bg-gold text-gold-foreground hover:bg-gold/90">
                <a href={PLATFORM_SUPPORT.flagship.url} target="_blank" rel="noreferrer">Explore {PLATFORM_SUPPORT.flagship.label}<ExternalLink className="ml-2 h-4 w-4" /></a>
              </Button>
            </div>
            <Button asChild variant="outline"><a href={`mailto:${PLATFORM_SUPPORT.email}?subject=New%20project%20inquiry`}>Start your project</a></Button>
          </div>
          <div className="relative mx-auto aspect-square w-56 sm:w-64">
            <div className="pbe-globe-spin absolute inset-0 rounded-full border-2 border-dashed border-gold/50" />
            <img src={logo.url} alt="Pioneer Digital Solutions logo" className="absolute inset-3 rounded-full object-cover shadow-glow" />
          </div>
        </section>
      </div>
    </div>
  );
}
