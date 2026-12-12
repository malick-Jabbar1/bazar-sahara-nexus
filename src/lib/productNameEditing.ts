import type { Product } from '@/types';
/** Form inputs include every language so editing one never deletes the others. */
export function buildProductNames(primary: string, names: Product['translations']) {
  if (!primary.trim()) throw new Error('The primary product name is required.');
  const translations = Object.fromEntries(Object.entries(names ?? {}).filter(([,value]) => value?.trim()).map(([code,value]) => [code,value.trim()]));
  return {name:primary.trim(),translations:Object.keys(translations).length ? translations : undefined};
}
