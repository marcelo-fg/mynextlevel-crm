import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

serve(async () => {
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const inserts: object[] = [];
  const now = new Date();

  // ── 1. CT dans 30 jours ───────────────────────────────────────
  const in30 = new Date(now.getTime() + 30 * 86400000).toISOString().slice(0, 10);
  const { data: ctVehicules } = await supabase
    .from("vehicules")
    .select("id, immatriculation, marque, modele, prochain_ct")
    .not("prochain_ct", "is", null)
    .lte("prochain_ct", in30)
    .gte("prochain_ct", now.toISOString().slice(0, 10));

  for (const v of ctVehicules ?? []) {
    // Dernier client ayant loué ce véhicule
    const { data: lastResa } = await supabase
      .from("reservations")
      .select("client_id")
      .eq("vehicule_id", v.id)
      .in("statut", ["terminee", "en_cours"])
      .order("date_fin", { ascending: false })
      .limit(1)
      .single();

    if (!lastResa?.client_id) continue;

    // Éviter doublons
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("vehicule_id", v.id)
      .eq("type", "rappel_ct")
      .gte("created_at", new Date(now.getTime() - 7 * 86400000).toISOString());
    if (count && count > 0) continue;

    inserts.push({
      type: "rappel_ct",
      client_id: lastResa.client_id,
      vehicule_id: v.id,
      message: `Rappel : le contrôle technique du véhicule ${v.marque} ${v.modele} (${v.immatriculation}) expire le ${v.prochain_ct}. Merci de prendre rendez-vous.`,
      canal: "sms",
      statut: "en_attente",
      date_envoi_prevu: now.toISOString(),
    });
  }

  // ── 2. Révisions imminentes ( < 500 km) ──────────────────────
  const { data: revVehicules } = await supabase
    .from("vehicules")
    .select("id, immatriculation, marque, modele, kilometrage_actuel, prochaine_revision_km")
    .not("prochaine_revision_km", "is", null);

  for (const v of revVehicules ?? []) {
    if (!v.prochaine_revision_km || v.kilometrage_actuel < v.prochaine_revision_km - 500) continue;

    const { data: lastResa } = await supabase
      .from("reservations")
      .select("client_id")
      .eq("vehicule_id", v.id)
      .in("statut", ["terminee", "en_cours"])
      .order("date_fin", { ascending: false })
      .limit(1)
      .single();

    if (!lastResa?.client_id) continue;

    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("vehicule_id", v.id)
      .eq("type", "rappel_revision")
      .gte("created_at", new Date(now.getTime() - 7 * 86400000).toISOString());
    if (count && count > 0) continue;

    inserts.push({
      type: "rappel_revision",
      client_id: lastResa.client_id,
      vehicule_id: v.id,
      message: `Rappel : le véhicule ${v.marque} ${v.modele} (${v.immatriculation}) approche de sa révision (${v.kilometrage_actuel} km / prévu à ${v.prochaine_revision_km} km).`,
      canal: "sms",
      statut: "en_attente",
      date_envoi_prevu: now.toISOString(),
    });
  }

  // ── 3. Fins de location dans 14 jours (durée > 30j) ─────────
  const in14 = new Date(now.getTime() + 14 * 86400000).toISOString();
  const { data: endingResas } = await supabase
    .from("reservations_avec_details")
    .select("*")
    .eq("statut", "en_cours")
    .lte("date_fin", in14)
    .gte("date_fin", now.toISOString());

  for (const r of endingResas ?? []) {
    const dureeJours = (new Date(r.date_fin).getTime() - new Date(r.date_debut).getTime()) / 86400000;
    if (dureeJours <= 30) continue; // seulement locations longue durée

    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("reservation_id", r.id)
      .eq("type", "fin_location")
      .gte("created_at", new Date(now.getTime() - 3 * 86400000).toISOString());
    if (count && count > 0) continue;

    inserts.push({
      type: "fin_location",
      client_id: r.client_id,
      vehicule_id: r.vehicule_id,
      reservation_id: r.id,
      message: `Rappel : votre location du ${r.marque} ${r.modele} (${r.immatriculation}) se termine le ${new Date(r.date_fin).toLocaleDateString("fr-CH")}. Merci de nous contacter pour tout prolongement.`,
      canal: "sms",
      statut: "en_attente",
      date_envoi_prevu: now.toISOString(),
    });
  }

  if (inserts.length > 0) {
    await supabase.from("notifications").insert(inserts);
  }

  return new Response(JSON.stringify({ created: inserts.length }), { status: 200 });
});
