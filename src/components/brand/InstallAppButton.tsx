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
  const install = async () => { if(!prompt) { setHelp(!help); return; } await prompt.prompt(); await prompt.userChoice; setPrompt(null); };
  return <div><button type="button" className="pbe-btn pbe-btn-outline" disabled={installed} onClick={install}>{installed ? <Check size={17}/> : <Download size={17}/>} {installed ? 'App installed' : prompt ? 'Install App' : 'How to install'}</button>{help && <div className="pbe-install-help" role="status"><strong>Add PBE to your home screen</strong><p>Android / desktop Chrome: open the browser menu and choose Install app or Add to Home screen, when available.</p><p>iPhone: open this site in Safari, tap Share, then Add to Home Screen. Installation is available on the published website; this preview may not offer it.</p><button type="button" onClick={()=>setHelp(false)}>Close instructions</button></div>}</div>;
}
