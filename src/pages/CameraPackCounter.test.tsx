import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import CameraPackCounter from './CameraPackCounter';

const state = vi.hoisted(() => ({ stock: 10, sync: undefined as undefined | (() => void) }));
vi.mock('@/lib/storage', () => ({ productStorage: { getAll: () => [{ id:'a', name:'Rice', unit:'piece', price:50, stock:state.stock, sku:'R', isActive:true }] }, settingsStorage: { get: () => ({ currency:'PKR' }) } }));
vi.mock('@/lib/productLanguage', () => ({ useProductLanguage: () => ['en'], localizedName: (p: {name:string}) => p.name, matchesProductSearch: () => true }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role:'admin' }) }));
vi.mock('@/hooks/useRealtimeSync', () => ({ useRealtimeSync: (_: string, callback: () => void) => { state.sync = callback; } }));

describe('Camera Pack Counter synchronized stock', () => {
  it('refreshes stock without replacing the entered sale-only price', async () => {
    const host=document.createElement('div'); document.body.append(host);
    const root=createRoot(host), client=new QueryClient({ defaultOptions:{queries:{retry:false}} });
    try {
      await act(async () => { root.render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/camera-pack-counter?product=a']}><CameraPackCounter /></MemoryRouter></QueryClientProvider>); });
      await vi.waitFor(() => expect(host.textContent).toContain('In stock: 10 piece'));
      const input=host.querySelector<HTMLInputElement>('#counter-price')!;
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!;
      await act(async () => { setter.call(input,'70'); input.dispatchEvent(new Event('input',{bubbles:true})); });
      state.stock=20;
      await act(async () => { state.sync!(); });
      await vi.waitFor(() => expect(host.textContent).toContain('In stock: 20 piece'));
      expect(input.value).toBe('70');
    } finally { await act(async () => root.unmount()); host.remove(); client.clear(); }
  });
  it('requires fresh confirmation after measurement, price and stock changes', async () => {
    state.stock=100;
    const host=document.createElement('div'); document.body.append(host);
    const root=createRoot(host), client=new QueryClient({defaultOptions:{queries:{retry:false}}});
    const fill=async (id:string,value:string) => {
      const input=host.querySelector<HTMLInputElement>(`#${id}`)!;
      await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value); input.dispatchEvent(new Event('input',{bubbles:true})); });
    };
    const confirm=() => host.querySelector<HTMLButtonElement>('[role="checkbox"]')!;
    try {
      await act(async () => {root.render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/camera-pack-counter?product=a&mode=truck']}><CameraPackCounter /></MemoryRouter></QueryClientProvider>);});
      await vi.waitFor(() => expect(host.textContent).toContain('In stock: 100 piece'));
      for (const [id,value] of [['stack-columns','5'],['stack-rows','4'],['stack-depth','3'],['stack-extras','2']]) await fill(id,value);
      expect(host.textContent).toContain('62 packs × PKR 50.00 = PKR 3100.00');
      expect(host.querySelector('a[href^="/sales"]')).toBeNull();
      await act(async () => {confirm().click();});
      const link=host.querySelector<HTMLAnchorElement>('a[href^="/sales"]')!;
      const params=new URL(link.href).searchParams;
      expect(params.get('packCount')).toBe('62');
      expect(JSON.parse(params.get('packStack')!)).toEqual({mode:'truck',columns:5,rows:4,depth:3,extras:2});
      await fill('stack-extras','3');
      expect(confirm().getAttribute('aria-checked')).toBe('false');
      expect(host.querySelector('a[href^="/sales"]')).toBeNull();
      await act(async () => {confirm().click();});
      await fill('counter-price','60');
      expect(confirm().getAttribute('aria-checked')).toBe('false');
      await act(async () => {confirm().click();});
      state.stock=10;
      await act(async () => {state.sync!();});
      await vi.waitFor(() => expect(confirm().disabled).toBe(true));
      expect(confirm().getAttribute('aria-checked')).toBe('false');
      expect(host.textContent).toContain('Only 10 piece in stock.');
      expect(host.querySelector('a[href^="/sales"]')).toBeNull();
    } finally {await act(async () => root.unmount());host.remove();client.clear();state.stock=10;}
  });
});
