import { createClient } from "@supabase/supabase-js";
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
const res = await supabase.from('reservations').select('id, contrat_signe_url, notes').order('created_at', { ascending: false }).limit(5);
console.log(JSON.stringify(res.data, null, 2));
