import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useStore } from '@/hooks/useStore';
import { setActiveStoreId, getActiveStoreId, legacyStoreKeys, assignLegacyRecords, storeDeviceStorage } from '@/lib/storeDeviceStorage';
import { saveStoreBrand } from '@/lib/storeBrand';
import { initializeStorage } from '@/lib/storage';
import { realtimeSyncManager } from '@/lib/realtimeSync';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
export function StoreWorkspaceGate({children}:{children:React.ReactNode}) {
 const { user,role }=useAuth();const {storeId,isPlatformAdmin,loading,brand}=useStore();const id=storeId||(isPlatformAdmin&&user?`platform-${user.id}`:null);const [ready,setReady]=useState<string|null>(null);const [assignment,setAssignment]=useState(false);
 useEffect(()=>{
  if(loading||!id){setReady(null);setActiveStoreId(null);realtimeSyncManager.disconnect();return;}
  setActiveStoreId(id);
  const pending=!!storeId&&legacyStoreKeys().length>0&&!localStorage.getItem('pbe-legacy-assigned')&&!storeDeviceStorage.getItem('pbe-legacy-reviewed');
  setAssignment(pending);
  if(!pending){initializeStorage();if(brand)saveStoreBrand(brand);if(storeId)realtimeSyncManager.connectStore(storeId);setReady(id);}
  return ()=>{setActiveStoreId(null);realtimeSyncManager.disconnect();};
 },[id,loading,brand,storeId]);
 const finish=(assign:boolean)=>{if(!id)return;try{if(assign)assignLegacyRecords(id);storeDeviceStorage.setItem('pbe-legacy-reviewed','true');initializeStorage();if(brand)saveStoreBrand(brand);if(storeId)realtimeSyncManager.connectStore(storeId);setAssignment(false);setReady(id);}catch(e){toast.error((e as Error).message);}};
 if(loading)return <div className="p-8" role="status">Loading your store…</div>;
 if(!id)return <Navigate to="/register" replace/>;
 if(assignment)return <div className="min-h-svh flex items-center justify-center bg-background p-5"><div className="max-w-lg rounded-xl border bg-card p-7"><h1 className="text-2xl font-bold">Assign this device’s existing records</h1><p className="my-4 text-muted-foreground">This phone has older records without a store identity. They have not been assigned automatically. Store Admin must confirm who owns them.</p><p className="mb-5 text-sm">Current store: <strong>{brand?.name||storeId}</strong>. Original records stay untouched.</p>{role==='admin'?<div className="flex flex-wrap gap-3"><Button onClick={()=>{if(confirm(`I confirm the existing records on this device belong to ${brand?.name||storeId}. Copy them into this store?`))finish(true);}}>These records belong to my store</Button><Button variant="outline" onClick={()=>finish(false)}>Keep old records separate</Button></div>:<p>Ask your Store Admin to sign in on this device and confirm ownership.</p>}<Link className="mt-5 block text-sm text-primary" to="/support">Contact Support</Link></div></div>;
 if(ready!==id||getActiveStoreId()!==id)return <div className="p-8" role="status">Opening your private workspace…</div>;
 return <>{children}</>;
}
