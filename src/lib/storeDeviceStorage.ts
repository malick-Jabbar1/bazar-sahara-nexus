/** Store-owned data adapter. Authentication and browser-wide preferences never pass through here. */
let activeStore: string | null = null;
const PREFIX = 'pbe-store:';
export const STORE_CONTEXT_EVENT = 'store-context-changed';
const GLOBAL_KEYS = new Set(['bazar-sahara-device-id','bazar-sahara-store-license','bazar-sahara-license-seen']);
const LEGACY_KEYS = new Set(['bazar_employees','bazar_redemption_requests','loyalty_transactions','customer_loyalty','loyalty_tiers','gs1CompanyPrefix','suppliers','sales','products','orders','customers','returns','stock_adjustments','purchase_orders','expenses']);
export function isStoreOwnedKey(key: string) { return (key.startsWith('bazar-sahara-') && ![...GLOBAL_KEYS].some(global => key === global || key.startsWith(global + ':'))) || LEGACY_KEYS.has(key); }
export function getActiveStoreId() { return activeStore; }
export function setActiveStoreId(id: string | null) { if(activeStore===id)return; activeStore=id; window.dispatchEvent(new Event(STORE_CONTEXT_EVENT)); }
export function storeStoragePrefix(id: string) { return `${PREFIX}${encodeURIComponent(id)}:`; }
export function legacyStoreKeys(source: Storage = window.localStorage): string[] { const keys:string[]=[];for(let i=0;i<source.length;i++){const k=source.key(i);if(k&&isStoreOwnedKey(k))keys.push(k);}return keys; }
export function createStoreStorage(source: Storage, getId: ()=>string|null): Storage {
 const scoped=(key:string)=>{const id=getId();if(!id)throw new Error('Select your store before accessing business records.');return storeStoragePrefix(id)+key;};
 const keys=()=>{const id=getId();if(!id)return [];const prefix=storeStoragePrefix(id);return Array.from({length:source.length},(_,i)=>source.key(i)).filter((k):k is string=>!!k&&k.startsWith(prefix)).map(k=>k.slice(prefix.length));};
 return {get length(){return keys().length;},key(i){return keys()[i]??null;},getItem(key){return getId()?source.getItem(scoped(key)):null;},setItem(key,value){source.setItem(scoped(key),String(value));},removeItem(key){if(getId())source.removeItem(scoped(key));},clear(){keys().forEach(k=>source.removeItem(scoped(k)));}};
}
export const storeDeviceStorage = createStoreStorage(window.localStorage,()=>activeStore);
/** Explicit copy, not a move. Legacy records remain untouched; partial copies roll back on failure. */
export function assignLegacyRecords(storeId:string,source:Storage=window.localStorage) {
 const target=createStoreStorage(source,()=>storeId); const keys=legacyStoreKeys(source); const before=new Map(keys.map(k=>[k,target.getItem(k)]));
 if(keys.some(k=>target.getItem(k)!==null))throw new Error('This store already has records. Use Backup & Restore to review the old records instead.');
 try { for(const k of keys)target.setItem(k,source.getItem(k)!);source.setItem('pbe-legacy-assigned',storeId); }
 catch(e){for(const [k,v]of before){if(v==null)target.removeItem(k);else target.setItem(k,v);}throw e;}
}
