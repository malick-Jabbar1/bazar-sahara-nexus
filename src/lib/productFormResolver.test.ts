import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { productFormResolver } from './productFormResolver';
const schema = z.object({ name: z.string().min(1,'Product name is required'), price: z.number().min(.01,'Price must be greater than 0'), category:z.string().min(1,'Category is required') });
const options = { fields: {}, shouldUseNativeValidation:false };
describe('product form validation', () => {
  it('returns required-field errors instead of throwing for an incomplete voice draft', async () => {const r=await productFormResolver(schema)({name:'Rice',price:0,category:''},{},options);expect(r.values).toEqual({});expect(r.errors).toMatchObject({price:{message:'Price must be greater than 0'},category:{message:'Category is required'}});});
  it('passes complete reviewed product fields to the explicit save', async () => {const value={name:'Rice',price:150,category:'Other'};expect(await productFormResolver(schema)(value,{},options)).toEqual({values:value,errors:{}});});
});
