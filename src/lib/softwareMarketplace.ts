import { supabase } from '@/integrations/supabase/client';
export type SoftwareProduct = {id:string;name:string;description:string;category:string;delivery:'web'|'download';price:number|null;currency:string;access_days:number|null;terms:string;published:boolean;release?:{version:string;platform:string;sha256:string;file_name:string;file_size:number}|null};
export type SoftwarePurchase = {id:string;product_id:string;product_name:string;user_id:string;amount:number;currency:string;status:string;payment_method:string;payment_reference:string;terms:string;license_key:string|null;expires_at:string|null;review_note:string|null;created_at:string};
export async function marketplaceCall(body:Record<string,unknown>) {
 const {data,error}=await supabase.functions.invoke('software-marketplace',{body});
 if(error){let message=error.message;try{message=(await (error as any).context.json()).error??message;}catch{}throw new Error(message);}if(data?.error)throw new Error(data.error);return data;
}
export const accessLabel=(days:number|null)=>days==null?'One-time purchase · no download-access expiry':`${days}-day download access from payment approval`;
