import { describe,it,expect } from 'vitest';
import { canDownloadPurchase,accessExpiry } from '../../supabase/functions/software-marketplace/policy';
const now=Date.parse('2026-12-23T00:00:00Z');
const p={user_id:'buyer',status:'approved',expires_at:null};
describe('paid software download rules',()=>{
 it('only grants approved purchases to their owner',()=>{expect(canDownloadPurchase(p,'buyer',now)).toBe(true);expect(canDownloadPurchase(p,'other',now)).toBe(false);for(const status of ['pending','rejected','revoked'])expect(canDownloadPurchase({...p,status},'buyer',now)).toBe(false);expect(canDownloadPurchase(null,'buyer',now)).toBe(false);});
 it('denies access exactly at expiry and on invalid expiry',()=>{expect(canDownloadPurchase({...p,expires_at:new Date(now).toISOString()},'buyer',now)).toBe(false);expect(canDownloadPurchase({...p,expires_at:new Date(now+1).toISOString()},'buyer',now)).toBe(true);expect(canDownloadPurchase({...p,expires_at:'bad'},'buyer',now)).toBe(false);});
 it('uses approved duration without silently inventing renewal',()=>{expect(accessExpiry(null,now)).toBe(null);expect(accessExpiry(30,now)).toBe('2027-01-22T00:00:00.000Z');expect(()=>accessExpiry(0,now)).toThrow();});
});
