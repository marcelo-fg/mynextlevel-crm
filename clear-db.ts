import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function clearDb() {
  console.log("Nettoyage de la base de données...");

  const tables = [
    "notifications",
    "etats_lieux",
    "cautions",
    "paiements",
    "reservations",
    "clients"
  ];

  for (const table of tables) {
    console.log(`Suppression des données dans la table : ${table}...`);
    // Delete all rows (id is not null)
    const { error } = await supabase.from(table).delete().neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) {
      console.error(`Erreur sur la table ${table} :`, error.message);
    } else {
      console.log(`Table ${table} vidée avec succès.`);
    }
  }

  // Update all vehicles to 'disponible' status
  console.log("Remise des véhicules en statut disponible...");
  const { error: updateError } = await supabase.from("vehicules").update({ statut: "disponible" }).neq("id", "00000000-0000-0000-0000-000000000000");
  
  if (updateError) {
    console.error("Erreur lors de la mise à jour des véhicules :", updateError.message);
  } else {
    console.log("Véhicules réinitialisés.");
  }

  console.log("Terminé !");
}

clearDb();
