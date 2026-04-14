import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL  = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY  = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TWILIO_SID    = Deno.env.get("TWILIO_SID")!;
const TWILIO_TOKEN  = Deno.env.get("TWILIO_TOKEN")!;
const TWILIO_WA     = Deno.env.get("TWILIO_WHATSAPP_NUMBER")!; // whatsapp:+41...
const GARAGE_NOM    = Deno.env.get("GARAGE_NOM") ?? "Garage";
const GARAGE_HORAIRES = Deno.env.get("GARAGE_HORAIRES") ?? "Lun-Ven 8h-18h, Sam 9h-13h";

// ── Helpers ──────────────────────────────────────────────────────────────────

function twiml(msg: string): Response {
  const body = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(msg)}</Message></Response>`;
  return new Response(body, {
    headers: { "Content-Type": "text/xml" },
  });
}

function escapeXml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function sendWATwilio(to: string, body: string) {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Messages.json`;
  const params = new URLSearchParams({ From: TWILIO_WA, To: to, Body: body });
  const creds = btoa(`${TWILIO_SID}:${TWILIO_TOKEN}`);
  await fetch(url, {
    method: "POST",
    headers: { Authorization: `Basic ${creds}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
}

function parseFrenchDate(text: string): string | null {
  const m = text.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

function normalize(text: string) {
  return text.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// ── Messages du bot ───────────────────────────────────────────────────────────

const MSG_ACCUEIL = (garage: string) =>
  `Bonjour ! Je suis l'assistant du ${garage}. Comment puis-je vous aider ?\n\n1️⃣ Louer un véhicule\n2️⃣ Connaître nos tarifs\n3️⃣ Nos horaires et contact\n4️⃣ Parler à quelqu'un`;

const MSG_DATE_DEBUT = `Parfait ! Pour quelle date souhaitez-vous le véhicule ? (ex: 15/04/2026)`;

const MSG_DATE_FIN = `Et jusqu'à quelle date ? (ex: 18/04/2026)`;

const MSG_TYPE = `Quel type de véhicule souhaitez-vous ? (ex: petite citadine, berline, utilitaire, SUV)`;

const MSG_NOM = (count: number, types: string) =>
  `Super ! Nous avons ${count} véhicule(s) disponible(s)${types ? ` (${types})` : ""}.\nJe crée une demande de réservation pour vous.\n\nPouvez-vous confirmer votre nom complet ?`;

const MSG_AUCUN_DISPO = `Désolé, aucun véhicule n'est disponible pour ces dates. Souhaitez-vous essayer d'autres dates ou parler à notre équipe ?`;

const MSG_CONFIRME = `Votre demande est enregistrée ✅\nNotre équipe vous confirme dans les plus brefs délais.\nÀ bientôt !`;

const MSG_HUMAIN = `Je transfère votre conversation à notre équipe. Vous serez contacté rapidement. 👋`;

const MSG_INCOMPRIS = `Je n'ai pas bien compris. Pouvez-vous reformuler ?`;

const MSG_ACCUEIL_RETRY = (garage: string) =>
  `Je n'ai pas compris. Répondez avec :\n1️⃣ Louer un véhicule\n2️⃣ Nos tarifs\n3️⃣ Horaires\n4️⃣ Parler à quelqu'un\n\n— ${garage}`;

// ── Handler principal ─────────────────────────────────────────────────────────

serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  const text = await req.text();
  const params = new URLSearchParams(text);

  const fromRaw = params.get("From") ?? "";       // whatsapp:+41797654321
  const msgBody = (params.get("Body") ?? "").trim();
  const telephone = fromRaw.replace("whatsapp:", "");

  if (!telephone || !msgBody) return new Response("OK", { status: 200 });

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

  // 1. Cherche ou crée la conversation
  let { data: conv } = await supabase
    .from("conversations_whatsapp")
    .select("*")
    .eq("telephone", telephone)
    .maybeSingle();

  if (!conv) {
    // Cherche si le client existe dans la DB
    const { data: clientMatch } = await supabase
      .from("clients")
      .select("id")
      .eq("telephone", telephone)
      .maybeSingle();

    const { data: newConv } = await supabase
      .from("conversations_whatsapp")
      .insert({
        telephone,
        client_id: clientMatch?.id ?? null,
        statut: "bot",
        etape: "accueil",
        contexte: {},
      })
      .select()
      .single();
    conv = newConv;
  }

  if (!conv) return new Response("OK", { status: 200 });

  // 2. Enregistre le message entrant
  await supabase.from("messages_whatsapp").insert({
    conversation_id: conv.id,
    direction: "entrant",
    contenu: msgBody,
  });

  // 3. Si déjà transféré à un humain → ne pas répondre via bot
  if (conv.statut === "transfere_humain") {
    return new Response("OK", { status: 200 });
  }

  // 4. State machine
  const etape = conv.etape as string;
  const ctx = conv.contexte as Record<string, string>;
  const n = normalize(msgBody);
  let reponse = "";
  let nextEtape = etape;
  let nextCtx = { ...ctx };
  let nextTentatives = conv.tentatives_incomprehension as number;
  let nextStatut = conv.statut as string;

  if (etape === "accueil") {
    if (n === "1" || n.includes("louer") || n.includes("reserver") || n.includes("location")) {
      reponse = MSG_DATE_DEBUT;
      nextEtape = "date_debut";
    } else if (n === "2" || n.includes("tarif") || n.includes("prix")) {
      // Récupère les tarifs
      const { data: tarifsList } = await supabase.from("tarifs").select("nom, prix_base, type").order("prix_base");
      if (tarifsList && tarifsList.length > 0) {
        const lines = tarifsList.map((t: { nom: string; prix_base: number; type: string }) => `• ${t.nom} : CHF ${t.prix_base}`).join("\n");
        reponse = `Voici nos tarifs :\n\n${lines}\n\nPour réserver, répondez *1* ou contactez-nous directement.`;
      } else {
        reponse = `Nos tarifs sont disponibles directement en agence. Contactez-nous pour plus d'informations !`;
      }
      nextEtape = "accueil";
    } else if (n === "3" || n.includes("horaire") || n.includes("contact") || n.includes("adresse")) {
      reponse = `Nos horaires :\n${GARAGE_HORAIRES}\n\nN'hésitez pas à nous appeler ou à passer nous voir.`;
      nextEtape = "accueil";
    } else if (n === "4" || n.includes("humain") || n.includes("parler") || n.includes("personne") || n.includes("equipe")) {
      reponse = MSG_HUMAIN;
      nextEtape = "humain";
      nextStatut = "transfere_humain";
    } else {
      nextTentatives++;
      if (nextTentatives >= 2) {
        reponse = MSG_HUMAIN;
        nextEtape = "humain";
        nextStatut = "transfere_humain";
      } else {
        reponse = MSG_ACCUEIL_RETRY(GARAGE_NOM);
      }
    }
  } else if (etape === "date_debut") {
    const date = parseFrenchDate(msgBody);
    if (date) {
      nextCtx.date_debut = date;
      reponse = MSG_DATE_FIN;
      nextEtape = "date_fin";
      nextTentatives = 0;
    } else {
      nextTentatives++;
      if (nextTentatives >= 2) {
        reponse = MSG_HUMAIN;
        nextEtape = "humain";
        nextStatut = "transfere_humain";
      } else {
        reponse = `Je n'ai pas compris la date. Merci de l'écrire au format JJ/MM/AAAA (ex: 15/04/2026)`;
      }
    }
  } else if (etape === "date_fin") {
    const date = parseFrenchDate(msgBody);
    if (date && ctx.date_debut && date >= ctx.date_debut) {
      nextCtx.date_fin = date;
      reponse = MSG_TYPE;
      nextEtape = "type_vehicule";
      nextTentatives = 0;
    } else {
      nextTentatives++;
      if (nextTentatives >= 2) {
        reponse = MSG_HUMAIN;
        nextEtape = "humain";
        nextStatut = "transfere_humain";
      } else {
        reponse = `Date invalide ou antérieure à la date de début. Ex: 18/04/2026`;
      }
    }
  } else if (etape === "type_vehicule") {
    nextCtx.type_vehicule = msgBody;
    nextEtape = "confirmation_nom";
    nextTentatives = 0;

    // Vérifie disponibilité
    const { data: dispos } = await supabase
      .from("vehicules")
      .select("id, marque, modele, type_vehicule")
      .eq("statut", "disponible");

    const disponibles = dispos ?? [];

    // Filtre par chevauchement de réservations
    const ids = disponibles.map((v: { id: string }) => v.id);
    const { data: occupes } = ids.length > 0
      ? await supabase
          .from("reservations")
          .select("vehicule_id")
          .in("vehicule_id", ids)
          .in("statut", ["confirmee", "en_cours", "en_attente"])
          .or(`date_debut.lte.${nextCtx.date_fin},date_fin.gte.${nextCtx.date_debut}`)
      : { data: [] };

    const occupesIds = new Set((occupes ?? []).map((r: { vehicule_id: string }) => r.vehicule_id));
    const reelDispos = disponibles.filter((v: { id: string }) => !occupesIds.has(v.id));

    if (reelDispos.length === 0) {
      reponse = MSG_AUCUN_DISPO;
      nextEtape = "accueil";
      nextCtx = {};
    } else {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const types = [...new Set(reelDispos.map((v: any) => v.marque))].slice(0, 3).join(", ");
      nextCtx.vehicules_dispo_ids = reelDispos.map((v: { id: string }) => v.id).join(",");
      reponse = MSG_NOM(reelDispos.length, types);
    }
  } else if (etape === "confirmation_nom") {
    if (msgBody.trim().length < 2) {
      reponse = `Merci de saisir votre nom complet.`;
    } else {
      nextCtx.nom_client = msgBody.trim();
      nextEtape = "termine";
      nextTentatives = 0;

      // Crée la réservation avec statut en_attente
      const vehiculesDispoIds = (nextCtx.vehicules_dispo_ids ?? "").split(",").filter(Boolean);
      const vehiculeId = vehiculesDispoIds[0];

      if (vehiculeId && nextCtx.date_debut && nextCtx.date_fin) {
        // Cherche ou crée le client
        let clientId = conv.client_id;
        if (!clientId) {
          const parts = nextCtx.nom_client.split(" ");
          const prenom = parts[0] ?? "Inconnu";
          const nom = parts.slice(1).join(" ") || "WhatsApp";
          const { data: newClient } = await supabase
            .from("clients")
            .insert({ prenom, nom, telephone, categorie: "nouveau" })
            .select()
            .single();
          clientId = newClient?.id;
          // Met à jour la conversation
          await supabase.from("conversations_whatsapp").update({ client_id: clientId }).eq("id", conv.id);
        }

        if (clientId) {
          await supabase.from("reservations").insert({
            client_id: clientId,
            vehicule_id: vehiculeId,
            date_debut: new Date(nextCtx.date_debut).toISOString(),
            date_fin: new Date(nextCtx.date_fin).toISOString(),
            statut: "en_attente",
            prix_total: 0,
            km_illimites: false,
            franchise_montant: 500,
            notes: `Demande via WhatsApp — type souhaité : ${nextCtx.type_vehicule ?? ""}`,
          });
        }
      }

      reponse = MSG_CONFIRME;
    }
  } else {
    // Etape inconnue → retour accueil
    reponse = MSG_ACCUEIL(GARAGE_NOM);
    nextEtape = "accueil";
  }

  // 5. Sauvegarde l'état
  await supabase
    .from("conversations_whatsapp")
    .update({
      etape: nextEtape,
      contexte: nextCtx,
      statut: nextStatut,
      tentatives_incomprehension: nextTentatives,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conv.id);

  // 6. Enregistre le message sortant
  if (reponse) {
    await supabase.from("messages_whatsapp").insert({
      conversation_id: conv.id,
      direction: "sortant",
      contenu: reponse,
    });
  }

  // 7. Réponse TwiML
  if (reponse) return twiml(reponse);
  return new Response("OK", { status: 200 });
});
