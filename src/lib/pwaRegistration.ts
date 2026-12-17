import { isOfflineRegistrationAllowed } from './pwaPolicy';
export { isOfflineRegistrationAllowed } from './pwaPolicy';
export async function registerPublishedOfflineApp(){
 if(!('serviceWorker' in navigator))return;
 const allowed=isOfflineRegistrationAllowed(import.meta.env.PROD,window.location.hostname,window.self!==window.top,window.location.search);
 if(!allowed){const registrations=await navigator.serviceWorker.getRegistrations();await Promise.all(registrations.filter(r=>[r.active,r.waiting,r.installing].some(w=>w&&new URL(w.scriptURL).pathname==='/sw.js')).map(r=>r.unregister()));return;}
 const {registerSW}=await import('virtual:pwa-register');registerSW({immediate:true});
}
