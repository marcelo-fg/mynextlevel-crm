import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TWILIO_SID   = Deno.env.get("TWILIO_SID")!;
const TWILIO_TOKEN = Deno.env.get("TWILIO_TOKEN")!;
const TWILIO_KEY   = Deno.env.get("TWILIO_API_KEY_SID") ?? TWILIO_SID;
const TWILIO_FROM  = Deno.env.get("TWILIO_PHONE_NUMBER")!;

serve(async () => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  // Charger les notifications en attente dont la date est passée
  const { data: notifs } = await supabase
    .from("notifications")
    .select("*, clients:client_id(telephone)")
    .eq("statut", "en_attente")
    .lte("date_envoi_prevu", new Date().toISOString())
    .limit(100);

  if (!notifs || notifs.length === 0) {
    return new Response(JSON.stringify({ sent: 0 }), { status: 200 });
  }

  let sent = 0;
  let failed = 0;

  for (const notif of notifs) {
    const to = notif.clients?.telephone;
    if (!to) {
      await supabase.from("notifications").update({ statut: "echec" }).eq("id", notif.id);
      failed++;
      continue;
    }

    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`;
    const body = new URLSearchParams({ From: TWILIO_FROM, To: to, Body: notif.message });
    const creds = btoa(`${TWILIO_KEY}:${TWILIO_TOKEN}`);  // API Key SID : Secret

    const res = await fetch(twilioUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${creds}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    if (res.ok) {
      await supabase.from("notifications")
        .update({ statut: "envoye", date_envoye: new Date().toISOString() })
        .eq("id", notif.id);
      sent++;
    } else {
      await supabase.from("notifications").update({ statut: "echec" }).eq("id", notif.id);
      failed++;
    }
  }

  return new Response(JSON.stringify({ sent, failed }), { status: 200 });
});
