import {describe,it,expect} from 'vitest';
import {repriceSaleItem} from './saleRate';
const item={productId:'rice',productName:'Rice',quantity:.25,price:400,total:100,soldAs:'250 g'};
describe('sale rate overrides',() => {
 it('recalculates a scanned or voice line while preserving quantity',()=>{expect(repriceSaleItem(item,500)).toEqual({...item,price:500,total:125});expect(item.price).toBe(400);});
 it('clears a money lock when the cashier changes the rate',()=>{expect(repriceSaleItem({...item,soldAs:'Rs 100'},600)).toMatchObject({quantity:.25,total:150,soldAs:undefined});});
 it('rejects missing, negative and non-finite sale rates',()=>{for (const n of [0,-1,NaN,Infinity]) expect(()=>repriceSaleItem(item,n)).toThrow();});
});
