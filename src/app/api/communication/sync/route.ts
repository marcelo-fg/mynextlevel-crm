import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getGmailClient } from "@/lib/google/gmail";

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // 1. Récupérer les identifiants Gmail
    const { data: param, error: paramError } = await supabase
      .from("parametres_canaux")
      .select("config_json")
      .eq("canal", "email")
      .single();

    if (paramError || !param) {
      return NextResponse.json({ error: "Aucun compte email connecté" }, { status: 400 });
    }

    const gmail = await getGmailClient(param.config_json);

    // 2. Lister les 10 derniers messages de la boîte de réception
    const res = await gmail.users.messages.list({
      userId: 'me',
      labelIds: ['INBOX'],
      maxResults: 10,
    });

    const messages = res.data.messages || [];
    
    if (messages.length === 0) {
      return NextResponse.json({ success: true, count: 0, message: "Aucun message trouvé" });
    }

    let syncedCount = 0;

    // 3. Pour chaque message, récupérer le détail et le sauvegarder
    for (const msg of messages) {
      if (!msg.id) continue;
      
      const details = await gmail.users.messages.get({
        userId: 'me',
        id: msg.id,
        format: 'full'
      });

      const payload = details.data.payload;
      if (!payload || !payload.headers) continue;

      const subjectHeader = payload.headers.find(h => h.name === 'Subject');
      const fromHeader = payload.headers.find(h => h.name === 'From');
      
      const subject = subjectHeader ? subjectHeader.value : 'Sans sujet';
      const from = fromHeader ? fromHeader.value : 'Inconnu';
      
      // Extraction très basique du contenu texte
      let contenu = "";
      if (payload.parts && payload.parts.length > 0) {
        const textPart = payload.parts.find(p => p.mimeType === 'text/plain');
        if (textPart && textPart.body && textPart.body.data) {
          contenu = Buffer.from(textPart.body.data, 'base64').toString('utf-8');
        }
      } else if (payload.body && payload.body.data) {
        contenu = Buffer.from(payload.body.data, 'base64').toString('utf-8');
      }

      // Extraction de l'email depuis le header "From" (ex: "Nom <email@domaine.com>")
      const emailMatch = from?.match(/<(.+)>/);
      const emailAddress = emailMatch ? emailMatch[1] : from;

      // 4. Insérer dans conversations_omnicanal si elle n'existe pas
      // (Simplification: on cherche la conversation par email, sinon on la crée)
      let conversationId = null;
      
      const { data: existingConv } = await supabase
        .from("conversations_omnicanal")
        .select("id")
        .eq("canal", "email")
        .eq("contact_id", emailAddress || "")
        .limit(1)
        .single();
        
      if (existingConv) {
        conversationId = existingConv.id;
      } else {
        const { data: newConv } = await supabase
          .from("conversations_omnicanal")
          .insert({
            canal: "email",
            contact_id: emailAddress || "inconnu",
            statut: "ouvert"
          })
          .select("id")
          .single();
          
        if (newConv) conversationId = newConv.id;
      }

      if (conversationId) {
        // 5. Insérer le message
        const { error: insertError } = await supabase
          .from("messages_omnicanal")
          .insert({
            conversation_id: conversationId,
            direction: "entrant",
            contenu: `Sujet: ${subject}\n\n${contenu}`,
            is_html: false
          });
          
        if (!insertError) syncedCount++;
      }
    }

    return NextResponse.json({ success: true, count: syncedCount });

  } catch (error: any) {
    console.error("Erreur sync Gmail:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
