import {it,expect} from 'vitest';
import {isOfflineRegistrationAllowed as allowed} from './pwaPolicy';
it('registers only a published production top-level site',()=>{expect(allowed(true,'bazar-sahara-nexus.lovable.app',false,'')).toBe(true);expect(allowed(false,'localhost',false,'')).toBe(false);expect(allowed(true,'store.example.com',true,'')).toBe(false);});
it('allows offline registration for a local production app, never local development',()=>{
 for(const host of ['localhost','127.0.0.1','[::1]']) {
  expect(allowed(true,host,false,'')).toBe(true);
  expect(allowed(false,host,false,'')).toBe(false);
  expect(allowed(true,host,true,'')).toBe(false);
  expect(allowed(true,host,false,'?sw=off')).toBe(false);
 }
});
it('refuses every Lovable preview family and the kill switch',()=>{for(const host of ['id-preview--project.lovable.app','preview-2--project.lovable.app','project--project-dev.lovable.app','preview-v2--project.gpt-eng.com','x.lovableproject.com','lovableproject-dev.com','beta.lovable.dev'])expect(allowed(true,host,false,'')).toBe(false);expect(allowed(true,'store.example.com',false,'?sw=off')).toBe(false);expect(allowed(true,'preview-v2--shop.example.com',false,'')).toBe(true);});
