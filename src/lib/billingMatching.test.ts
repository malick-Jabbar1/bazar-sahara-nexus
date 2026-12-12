import {describe,it,expect} from 'vitest';
import {matchBillingProducts,parseVoiceTranscript} from './voiceBilling';
import {DEFAULT_UNIT_CONVERSIONS} from './unitConversions';
import type {Product} from '@/types';
const p=(id:string,name:string,ur?:string):Product=>({id,name,translations:{ur},sku:id,category:'Grocery',price:100,cost:0,stock:10,minStock:0,unit:'kg',isActive:true,createdAt:'',updatedAt:''});
const products=[p('khyber','Khyber Ghee','خیبر گھی'),p('dalda','Dalda Ghee','ڈالڈا گھی'),p('black','Black Cumin','کالا زیرہ'),p('white','White Cumin','سفید زیرہ'),p('chana','Daal Chana','دال چنا'),p('mash','Daal Mash','دال ماش')];
describe('shared voice and manual matching',()=>{
 it('matches a recognized brand despite a missing or misheard category',()=>{expect(matchBillingProducts('khyber ki',products).matched?.id).toBe('khyber');expect(parseVoiceTranscript('khyber ki',products,DEFAULT_UNIT_CONVERSIONS).product?.id).toBe('khyber');});
 it('offers both cumin varieties for a general Roman Urdu term',()=>{const r=matchBillingProducts('zeera',products);expect(r.matched).toBeUndefined();expect(r.ambiguous).toBe(true);expect(r.candidates.map(p=>p.id).sort()).toEqual(['black','white']);});
 it('offers all matching pulse varieties, not a hardcoded pair',()=>{expect(matchBillingProducts('daal',products).candidates.map(p=>p.id).sort()).toEqual(['chana','mash']);});
 it('selects a specific Urdu variety and tolerates diacritics',()=>{expect(matchBillingProducts('سَفید زیرہ',products).matched?.id).toBe('white');});
 it('handles phonetic spelling changes for any sufficiently long catalog word',()=>{expect(matchBillingProducts('Pantene shampu',[p('p','Pantene Shampoo'),p('s','Sunsilk Shampoo')]).matched?.id).toBe('p');});
 it('does not auto-select a weak or unknown phrase',()=>{expect(matchBillingProducts('unknown banana',products).matched).toBeUndefined();expect(matchBillingProducts('white banana',products).matched).toBeUndefined();});
 it('keeps ambiguous products for explicit selection and preserves quantity',()=>{const r=parseVoiceTranscript('100 gm zeera',products,DEFAULT_UNIT_CONVERSIONS);expect(r.status).toBe('ambiguous');const selected=parseVoiceTranscript('100 gm zeera',products,DEFAULT_UNIT_CONVERSIONS,'white');expect(selected.quantity).toBe(.1);expect(selected.product?.id).toBe('white');});
 it('matches imported English tags for an Urdu-primary catalog',()=>{const imported={...p('x','خیبر گھی'),sku:'UR-GH-002',tags:['karyana','gh','khyber ghee','packed']};expect(matchBillingProducts('khyber ki',[imported,p('y','Dalda Ghee')]).matched?.id).toBe('x');});
 it('supports Arabic names and preserves all candidates',()=>{const a={...p('a','Fine Rice'),translations:{ar:'أرز ناعم'}};const b={...p('b','Brown Rice'),translations:{ar:'أرز بني'}};expect(matchBillingProducts('أرز',[a,b]).candidates).toHaveLength(2);});
});

it('retains active out-of-stock varieties for an honest cashier choice', () => {
 const products = [p('black','Black Cumin'), {...p('white','White Cumin'),stock:0}];
 expect(matchBillingProducts('zeera',products).candidates).toHaveLength(2);
});
