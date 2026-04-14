import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const { conversationId, message, to } = await req.json();
    if (!conversationId || !message || !to) {
      return NextResponse.json({ error: "Paramètres manquants" }, { status: 400 });
    }

    const accountSid = process.env.TWILIO_SID;
    const authToken  = process.env.TWILIO_TOKEN;
    const from       = process.env.TWILIO_WHATSAPP_NUMBER; // whatsapp:+41...

    if (!accountSid || !authToken || !from) {
      return NextResponse.json({ error: "Twilio non configuré" }, { status: 500 });
    }

    const toWA = to.startsWith("whatsapp:") ? to : `whatsapp:${to}`;
    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    const body = new URLSearchParams({ From: from, To: toWA, Body: message });
    const creds = Buffer.from(`${accountSid}:${authToken}`).toString("base64");

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Basic ${creds}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });

    if (!res.ok) {
      const err = await res.json();
      return NextResponse.json({ error: err.message ?? "Erreur Twilio" }, { status: 500 });
    }

    // Enregistre le message dans la base
    const supabase = await createServerSupabaseClient();
    await supabase.from("messages_whatsapp").insert({
      conversation_id: conversationId,
      direction: "sortant",
      contenu: message,
    });
    await supabase
      .from("conversations_whatsapp")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("whatsapp-reply error:", err);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
