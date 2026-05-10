import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const { notificationId } = await req.json();
    const supabase = await createServerSupabaseClient();

    const { data: notif } = await supabase
      .from("notifications")
      .select("*, clients:client_id(telephone, email)")
      .eq("id", notificationId)
      .single();

    if (!notif) return NextResponse.json({ error: "Notification introuvable" }, { status: 404 });

    const accountSid = process.env.TWILIO_SID;
    const authToken  = process.env.TWILIO_TOKEN;
    const from       = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !from) {
      return NextResponse.json({ error: "Twilio non configuré" }, { status: 500 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const to = (notif.clients as any)?.telephone;
    if (!to) return NextResponse.json({ error: "Pas de numéro de téléphone" }, { status: 400 });

    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    const body = new URLSearchParams({ From: from, To: to, Body: notif.message });

    const res = await fetch(twilioUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    if (res.ok) {
      await supabase
        .from("notifications")
        .update({ statut: "envoye", date_envoye: new Date().toISOString() })
        .eq("id", notificationId);
      return NextResponse.json({ success: true });
    } else {
      const err = await res.json();
      await supabase.from("notifications").update({ statut: "echec" }).eq("id", notificationId);
      return NextResponse.json({ error: err.message ?? "Erreur Twilio" }, { status: 500 });
    }
  } catch (err) {
    console.error("resend-notification error:", err);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
