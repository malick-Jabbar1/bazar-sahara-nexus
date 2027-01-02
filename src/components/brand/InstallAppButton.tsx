import { useEffect, useState } from 'react';
import { Download, Check } from 'lucide-react';
interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
export function InstallAppButton() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt); window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);
  const install = async () => {
    if (!prompt) { setHelp(!help); return; }
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setHelp(choice.outcome !== 'accepted');
    } catch {
      setHelp(true);
    } finally {
      setPrompt(null);
    }
  };
  return <div><button type="button" className="pbe-btn pbe-btn-outline" disabled={installed} onClick={install}>{installed ? <Check size={17}/> : <Download size={17}/>} {installed ? 'App installed' : 'Install App'}</button>{help && <div className="pbe-install-help" role="status"><strong>Add PBE to your home screen</strong><p>Android / desktop Chrome or Edge: open the browser menu and choose Install app or Add to Home screen, when available. Your browser decides whether installation is offered.</p><p>Local computer: run the local app, open http://localhost:4173/welcome in Chrome or Edge, then choose Install App. Keep the local app running when using the installed app online.</p><p>Local development can offer a home-screen shortcut, but offline caching is disabled. Use the local production app for offline support.</p><p>A phone's localhost refers to that phone, not your computer. To install on a phone from your computer, use a trusted HTTPS address; a plain HTTP network address is not enough.</p><p>iPhone: open the HTTPS site in Safari, tap Share, then Add to Home Screen. The embedded Lovable preview may not offer installation.</p><p>This installs the web app, not an APK or Windows installer. Sign-in and licence checks still need internet when required. Existing records are not moved between website addresses.</p><button type="button" onClick={()=>setHelp(false)}>Close instructions</button></div>}</div>;
}
