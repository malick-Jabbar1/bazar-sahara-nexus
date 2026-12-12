import {describe,it,expect} from 'vitest';
import {buildProductNames} from './productNameEditing';
describe('language-specific product names',()=>{
 const names={ur:'چینی',ar:'سكر',fa:'شکر',ps:'بوره'};
 it('editing Urdu preserves primary, Arabic, Persian and other names',()=>{expect(buildProductNames('Sugar',{...names,ur:'سفید چینی'})).toEqual({name:'Sugar',translations:{...names,ur:'سفید چینی'}});});
 it('editing Arabic preserves all other names',()=>{expect(buildProductNames('Sugar',{...names,ar:'سكر أبيض'}).translations).toEqual({...names,ar:'سكر أبيض'});});
 it('editing English changes primary without dropping translations',()=>{expect(buildProductNames('White Sugar',names)).toEqual({name:'White Sugar',translations:names});});
 it('allows a custom language and ignores empty translations',()=>{expect(buildProductNames('Sugar',{...names,fr:' Sucre ',ur:''}).translations).toEqual({ar:'سكر',fa:'شکر',ps:'بوره',fr:'Sucre'});});
});
