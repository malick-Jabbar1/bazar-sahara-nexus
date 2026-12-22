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
});
