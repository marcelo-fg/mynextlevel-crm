import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

const envPath = path.resolve(process.cwd(), ".env.local");
dotenv.config({ path: envPath });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const vehiculesToAdd = [
  { marque: "Mercedes-Benz", modele: "Classe S", immatriculation: "VD 1000", annee: 2023, categorie: "Berline", type_vehicule: "Luxe" },
  { marque: "Volvo", modele: "XC40", immatriculation: "VD 1001", annee: 2022, categorie: "SUV", type_vehicule: "Standard" },
  { marque: "Land Rover", modele: "Range Rover Velar", immatriculation: "VD 1002", annee: 2023, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Land Rover", modele: "Range Rover Evoque Black", immatriculation: "VD 1003", annee: 2022, categorie: "SUV", type_vehicule: "Standard" },
  { marque: "Citroën", modele: "C4 Cactus", immatriculation: "VD 1004", annee: 2021, categorie: "Citadine", type_vehicule: "Standard" },
  { marque: "Mazda", modele: "3", immatriculation: "VD 1005", annee: 2022, categorie: "Berline", type_vehicule: "Standard" },
  { marque: "Porsche", modele: "Macan", immatriculation: "VD 1006", annee: 2023, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Tesla", modele: "Model 3", immatriculation: "VD 1007", annee: 2023, categorie: "Berline", type_vehicule: "Luxe" },
  { marque: "Toyota", modele: "C-HR", immatriculation: "VD 1008", annee: 2022, categorie: "SUV", type_vehicule: "Standard" },
  { marque: "Seat", modele: "Alhambra", immatriculation: "VD 1009", annee: 2021, categorie: "Familiale", type_vehicule: "Standard" },
  { marque: "Land Rover", modele: "Discovery", immatriculation: "VD 1010", annee: 2022, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Land Rover", modele: "Range Rover Evoque Grey", immatriculation: "VD 1011", annee: 2021, categorie: "SUV", type_vehicule: "Standard" },
  { marque: "Renault", modele: "Captur", immatriculation: "VD 1012", annee: 2022, categorie: "SUV", type_vehicule: "Standard" },
  { marque: "Toyota", modele: "Yaris", immatriculation: "VD 1013", annee: 2023, categorie: "Citadine", type_vehicule: "Standard" },
  { marque: "Audi", modele: "Q3 45 TFSI", immatriculation: "VD 1014", annee: 2023, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Audi", modele: "Q5 50 TFSI SB", immatriculation: "VD 1016", annee: 2024, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Volkswagen", modele: "Golf 8", immatriculation: "VD 1017", annee: 2023, categorie: "Citadine", type_vehicule: "Standard" },
  { marque: "Volkswagen", modele: "Tiguan", immatriculation: "VD 1018", annee: 2023, categorie: "SUV", type_vehicule: "Standard" },
  { marque: "Volkswagen", modele: "Golf 7 R-Line", immatriculation: "VD 1019", annee: 2020, categorie: "Citadine", type_vehicule: "Sport" },
  { marque: "Mercedes-Benz", modele: "GLA 250", immatriculation: "VD 1020", annee: 2023, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Mercedes-Benz", modele: "Classe G", immatriculation: "VD 1021", annee: 2023, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Mercedes-Benz", modele: "GLC 220D", immatriculation: "VD 1022", annee: 2022, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Mercedes-Benz", modele: "GLE 350", immatriculation: "VD 1023", annee: 2022, categorie: "SUV", type_vehicule: "Luxe" },
  { marque: "Mercedes-Benz", modele: "CLA 250", immatriculation: "VD 1024", annee: 2023, categorie: "Berline", type_vehicule: "Luxe" },
  { marque: "Mercedes-Benz", modele: "AMG C43", immatriculation: "VD 1025", annee: 2023, categorie: "Berline", type_vehicule: "Sport" },
  { marque: "Mercedes-Benz", modele: "Classe A", immatriculation: "VD 1026", annee: 2023, categorie: "Citadine", type_vehicule: "Luxe" },
  { marque: "Mercedes-Benz", modele: "Classe C 200", immatriculation: "VD 1028", annee: 2023, categorie: "Berline", type_vehicule: "Luxe" }
];

async function seed() {
  console.log("Seeding vehicles...");
  const records = vehiculesToAdd.map(v => ({
    ...v,
    statut: "disponible",
    kilometrage_actuel: Math.floor(Math.random() * 50000) + 1000,
    franchise_defaut: 500,
    montant_caution_defaut: 1000,
    prochain_ct: new Date(Date.now() + 31536000000).toISOString().slice(0, 10), // 1 year from now
    prochaine_revision_km: 60000
  }));

  const { error } = await supabase.from("vehicules").insert(records);
  if (error) {
    console.error("Error inserting vehicles:", error);
  } else {
    console.log(`Successfully added ${records.length} vehicles!`);
  }
}

seed();
