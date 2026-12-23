import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { canDownloadPurchase, accessExpiry } from './policy.ts';
const id = z.string().uuid();
const schema = z.discriminatedUnion('action', [
  z.object({action:z.literal('catalog'),page:z.number().int().min(0).max(100000).default(0),search:z.string().max(120).default('')}),
  z.object({action:z.literal('purchase'),product_id:id,method:z.enum(['JazzCash','EasyPaisa','SadaPay','International transfer']),reference:z.string().trim().min(3).max(120)}),
  z.object({action:z.literal('download'),purchase_id:id}),
  z.object({action:z.literal('review'),purchase_id:id,decision:z.enum(['approved','rejected','revoked']),note:z.string().trim().min(3).max(1000)}),
  z.object({action:z.literal('save'),product_id:id,name:z.string().trim().min(2).max(120),description:z.string().max(3000),category:z.string().trim().min(2).max(100),price:z.number().positive().max(100000000),currency:z.enum(['PKR','USD']),access_days:z.number().int().min(1).max(3650).nullable(),terms:z.string().trim().min(3).max(3000),published:z.boolean(),release:z.object({version:z.string().trim().min(1).max(40),platform:z.string().trim().min(2).max(100),file_path:z.string().max(250),file_name:z.string().max(160)}).nullable()})
]);
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type':'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok',{headers:corsHeaders});
  if (req.method !== 'POST') return json({error:'POST required'},405);
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return json({error:'Invalid request',fields:parsed.error.flatten()},400);
    const b = parsed.data;
    const db = createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if (b.action === 'catalog') {
      let query = db.from('software_products').select('*',{count:'exact'}).eq('published',true).order('created_at',{ascending:false}).order('id').range(b.page*24,b.page*24+23);
      if (b.search) query=query.ilike('name',`%${b.search.replace(/[%_\\]/g,'')}%`);
      const {data,error,count}=await query; if(error)throw error;
      const ids=(data??[]).map(p=>p.id);
      const releases=ids.length?await db.from('software_releases').select('product_id,version,platform,file_name,file_size,sha256').in('product_id',ids):{data:[],error:null};
      if(releases.error)throw releases.error;
      return json({products:(data??[]).map(p=>({...p,release:releases.data?.find(r=>r.product_id===p.id)??null})),count});
    }
    const token=req.headers.get('Authorization')?.replace(/^Bearer /i,'');
    if (!token) return json({error:'Sign in required'},401);
    const {data:{user},error:authError}=await db.auth.getUser(token);
    if(authError||!user)return json({error:'Sign in required'},401);
    if(b.action==='download') {
      const {data:p,error}=await db.from('software_purchases').select('*').eq('id',b.purchase_id).eq('user_id',user.id).maybeSingle();if(error)throw error;
      if(!canDownloadPurchase(p,user.id))return json({error:'An approved, unexpired purchase belonging to your account is required.'},403);
      const {data:r,error:re}=await db.from('software_releases').select('*').eq('product_id',p!.product_id).maybeSingle();if(re)throw re;
      if(!r)return json({error:'Installer unavailable. Contact support.'},409);
      const {data:link,error:le}=await db.storage.from('software-downloads').createSignedUrl(r.file_path,60,{download:r.file_name});if(le)throw le;
      return json({url:link.signedUrl,expires_in:60,sha256:r.sha256,version:r.version,file_name:r.file_name});
    }
    if(b.action==='purchase') {
      if(!user.email_confirmed_at)return json({error:'Verify your email first'},403);
      const {data:p,error}=await db.from('software_products').select('*').eq('id',b.product_id).eq('published',true).eq('delivery','download').maybeSingle();if(error)throw error;
      const {data:r,error:re}=await db.from('software_releases').select('product_id').eq('product_id',b.product_id).maybeSingle();if(re)throw re;
      if(!p||!r||!p.price)return json({error:'This software is not available for paid download'},409);
      if(p.currency==='USD'&&b.method!=='International transfer')return json({error:'Contact support for confirmed international transfer instructions'},400);
      const {data:owned,error:oe}=await db.from('software_purchases').select('user_id,status,expires_at').eq('user_id',user.id).eq('product_id',p.id).eq('status','approved');if(oe)throw oe;
      if(owned?.some(x=>canDownloadPurchase(x,user.id)))return json({error:'You already have active access. Open My purchases.'},409);
      const {data,error:ie}=await db.from('software_purchases').insert({product_id:p.id,user_id:user.id,product_name:p.name,amount:p.price,currency:p.currency,access_days:p.access_days,terms:p.terms,payment_method:b.method,payment_reference:b.reference}).select('id').single();
      if(ie)return json({error:ie.code==='23505'?'A pending request or this payment reference already exists. Check My purchases or contact support.':ie.message},409);
      return json(data);
    }
    const {data:admin,error:ae}=await db.rpc('is_platform_admin',{_user_id:user.id});if(ae)throw ae;
    if(!admin)return json({error:'Super Admin access required'},403);
    if(b.action==='review') {
      const from=b.decision==='revoked'?'approved':'pending';
      const {data:p,error:pe}=await db.from('software_purchases').select('*').eq('id',b.purchase_id).eq('status',from).maybeSingle();if(pe)throw pe;
      if(!p)return json({error:'Request is no longer eligible for this action'},409);
      const values:Record<string,unknown>={status:b.decision,review_note:b.note,reviewed_by:user.id,reviewed_at:new Date().toISOString()};
      if(b.decision==='approved') {values.license_key=`PBE-${crypto.randomUUID()}`;values.expires_at=accessExpiry(p.access_days);}
      const {data,error}=await db.from('software_purchases').update(values).eq('id',b.purchase_id).eq('status',from).select('id').maybeSingle();if(error)throw error;
      if(!data)return json({error:'Another review already changed this request'},409);
      return json(data);
    }
    if(b.action==='save') {
      const {data:existing,error:ee}=await db.from('software_products').select('delivery').eq('id',b.product_id).maybeSingle();if(ee)throw ee;
      if(existing?.delivery==='web')return json({error:'PBE web subscriptions are managed through Public pricing and Store requests.'},400);
      let release:Record<string,unknown>|null=null;
      if(b.release) {
        const prefix=`${b.product_id}/`;
        if(!b.release.file_path.startsWith(prefix)||b.release.file_path.includes('..')||!/^\w[\w./-]*$/.test(b.release.file_path))return json({error:'Invalid installer path'},400);
        const {data:blob,error:de}=await db.storage.from('software-downloads').download(b.release.file_path);if(de)throw de;
        if(!blob.size||blob.size>52428800)return json({error:'Installer must be between 1 byte and 50 MB'},400);
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(v=>v.toString(16).padStart(2,'0')).join('');
        release={...b.release,product_id:b.product_id,file_size:blob.size,sha256:hash,updated_at:new Date().toISOString()};
      }
      const {data:current,error:ce}=await db.from('software_releases').select('product_id').eq('product_id',b.product_id).maybeSingle();if(ce)throw ce;
      if(b.published&&!release&&!current)return json({error:'Upload an installer before publishing'},400);
      // Keep the listing hidden until both catalog and release writes succeed.
      const {error:se}=await db.from('software_products').upsert({id:b.product_id,name:b.name,description:b.description,category:b.category,delivery:'download',price:b.price,currency:b.currency,access_days:b.access_days,terms:b.terms,published:false});if(se)throw se;
      if(release){const {error:re}=await db.from('software_releases').upsert(release);if(re)throw re;}
      const {error:pub}=await db.from('software_products').update({published:b.published}).eq('id',b.product_id);if(pub)throw pub;
      return json({id:b.product_id});
    }
    return json({error:'Unknown action'},400);
  } catch(e) { console.error('software-marketplace:',e instanceof Error?e.message:'Request failed');return json({error:e instanceof Error?e.message:'Request failed'},400); }
});
