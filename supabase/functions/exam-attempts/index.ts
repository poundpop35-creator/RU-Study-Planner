import {createClient} from 'npm:@supabase/supabase-js@2.117.3';
import {createExamHandler} from './handler.js';
const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');
const key=keys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if(!key)throw Error('Server credentials unavailable');
const admin=createClient(Deno.env.get('SUPABASE_URL')!,key,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(createExamHandler(admin));
