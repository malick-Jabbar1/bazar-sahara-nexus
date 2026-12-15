import {it,expect} from 'vitest';
import {planAmount,type PlatformPlan} from './platformPricing';
const plan:PlatformPlan={id:'monthly',name:'Monthly',description:'',pkr_price:5000,usd_price:null,exchange_rate:280,auto_convert:true,enabled:true,duration_months:1,terms:''};
it('keeps the stated Pakistan prices independent of international conversion',()=>{expect(planAmount(plan,'PKR')).toBe(5000);expect(planAmount({...plan,pkr_price:45000},'PKR')).toBe(45000);expect(planAmount({...plan,pkr_price:99000},'PKR')).toBe(99000);});
it('uses the requested two-times PKR conversion formula and rounds currency to cents',()=>{expect(planAmount(plan,'USD')).toBe(35.71);expect(planAmount({...plan,pkr_price:45000},'USD')).toBe(321.43);expect(planAmount({...plan,pkr_price:99000},'USD')).toBe(707.14);});
it('uses independent USD pricing when automatic conversion is disabled',()=>{expect(planAmount({...plan,auto_convert:false,usd_price:40},'USD')).toBe(40);});
it('never invents an exchange rate or a price in an unsupported currency',()=>{expect(planAmount({...plan,exchange_rate:null},'USD')).toBeNull();expect(planAmount({...plan,auto_convert:false},'USD')).toBeNull();expect(planAmount(plan,'EUR')).toBeNull();});
