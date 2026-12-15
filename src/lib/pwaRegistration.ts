/** App-shell caching is forbidden in previews. Only published, top-level production pages register. */
export function isOfflineRegistrationAllowed(production:boolean,hostname:string,framed:boolean,search:string) {
 const host=hostname.toLowerCase();const first=host.split('.')[0];
 return production&&!framed&&!new URLSearchParams(search).has('sw')&&
 !((host.endsWith('.lovable.app')||host.endsWith('.gpt-eng.com')||host.endsWith('.gptengineer.run'))&&(/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first)||/^project--.+-dev$/.test(first)))&&
 !['lovableproject.com','lovableproject-dev.com','beta.lovable.dev'].some(d=>host===d||host.endsWith('.'+d));
}
export async function registerPublishedOfflineApp(){
 if(!('serviceWorker' in navigator))return;
 const allowed=isOfflineRegistrationAllowed(import.meta.env.PROD,window.location.hostname,window.self!==window.top,window.location.search);
 if(!allowed){const registrations=await navigator.serviceWorker.getRegistrations();await Promise.all(registrations.filter(r=>[r.active,r.waiting,r.installing].some(w=>w&&new URL(w.scriptURL).pathname==='/sw.js')).map(r=>r.unregister()));return;}
 const {registerSW}=await import('virtual:pwa-register');registerSW({immediate:true});
}
