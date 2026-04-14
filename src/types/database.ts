export type CategorieClient = "nouveau" | "fidele" | "etudiant";
export type StatutVehicule = "disponible" | "loue" | "entretien" | "hors_service";
export type StatutReservation = "en_attente" | "confirmee" | "en_cours" | "terminee" | "annulee";
export type ModePaiement = "especes" | "carte" | "virement" | "twint";
export type TypePaiement = "acompte" | "solde" | "caution";
export type StatutPaiement = "recu" | "rembourse" | "partiel";
export type TypeTarif = "journalier" | "weekend" | "hebdo" | "mensuel" | "semestre";

export interface Client {
  id: string;
  nom: string;
  prenom: string;
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  date_naissance: string | null;
  numero_permis: string | null;
  date_expiration_permis: string | null;
  categorie: CategorieClient;
  notes: string | null;
  created_at: string;
}

export interface Vehicule {
  id: string;
  immatriculation: string;
  marque: string;
  modele: string;
  annee: number | null;
  couleur: string | null;
  kilometrage_actuel: number;
  statut: StatutVehicule;
  photo_url: string | null;
  prochain_ct: string | null;
  prochaine_revision_km: number | null;
  caution_montant: number;
  created_at: string;
}

export interface Tarif {
  id: string;
  nom: string;
  type: TypeTarif;
  prix_base: number;
  remise_fidelite_pct: number;
  created_at: string;
}

export interface Reservation {
  id: string;
  client_id: string;
  vehicule_id: string;
  date_debut: string;
  date_fin: string;
  statut: StatutReservation;
  km_depart: number | null;
  km_retour: number | null;
  prix_total: number | null;
  km_illimites: boolean;
  franchise_montant: number;
  notes: string | null;
  contrat_pdf_url: string | null;
  contrat_signe_url: string | null;
  created_at: string;
}

export interface Employe {
  id: string;
  nom: string;
  prenom: string;
  signature_url: string | null;
  created_at: string;
}

export interface ReservationAvecDetails extends Reservation {
  client_nom: string;
  client_prenom: string;
  client_email: string | null;
  client_telephone: string | null;
  client_categorie: CategorieClient;
  immatriculation: string;
  marque: string;
  modele: string;
  couleur: string | null;
  vehicule_photo_url: string | null;
  total_paye: number;
  solde_restant: number;
}

export interface Paiement {
  id: string;
  reservation_id: string;
  montant: number;
  mode: ModePaiement;
  type: TypePaiement;
  statut: StatutPaiement;
  date_paiement: string;
  note: string | null;
  created_at: string;
}

export interface Caution {
  id: string;
  reservation_id: string;
  montant_initial: number;
  montant_restitue: number;
  date_restitution: string | null;
  motif_retenue: string | null;
  created_at: string;
}

export interface EtatLieux {
  id: string;
  reservation_id: string;
  type: "depart" | "retour";
  photo_urls: string[];
  commentaire: string | null;
  created_at: string;
}

// ---- Supabase Database type ----
// Using a permissive but typed structure to avoid Supabase generic inference issues.

type ClientInsert = Omit<Client, "id" | "created_at">;
type ClientUpdate = Partial<ClientInsert>;
type VehiculeInsert = Omit<Vehicule, "id" | "created_at">;
type VehiculeUpdate = Partial<VehiculeInsert>;
type TarifInsert = Omit<Tarif, "id" | "created_at">;
type TarifUpdate = Partial<TarifInsert>;
type ReservationInsert = Omit<Reservation, "id" | "created_at">;
type ReservationUpdate = Partial<ReservationInsert>;
type PaiementInsert = Omit<Paiement, "id" | "created_at">;
type PaiementUpdate = Partial<PaiementInsert>;
type CautionInsert = Omit<Caution, "id" | "created_at">;
type CautionUpdate = Partial<CautionInsert>;
type EtatLieuxInsert = Omit<EtatLieux, "id" | "created_at">;
type EtatLieuxUpdate = Partial<EtatLieuxInsert>;
type EmployeInsert = Omit<Employe, "id" | "created_at">;
type EmployeUpdate = Partial<EmployeInsert>;

export type Database = {
  public: {
    Tables: {
      clients: { Row: Client; Insert: ClientInsert; Update: ClientUpdate };
      vehicules: { Row: Vehicule; Insert: VehiculeInsert; Update: VehiculeUpdate };
      tarifs: { Row: Tarif; Insert: TarifInsert; Update: TarifUpdate };
      reservations: { Row: Reservation; Insert: ReservationInsert; Update: ReservationUpdate };
      paiements: { Row: Paiement; Insert: PaiementInsert; Update: PaiementUpdate };
      cautions: { Row: Caution; Insert: CautionInsert; Update: CautionUpdate };
      etats_lieux: { Row: EtatLieux; Insert: EtatLieuxInsert; Update: EtatLieuxUpdate };
      employes: { Row: Employe; Insert: EmployeInsert; Update: EmployeUpdate };
    };
    Views: {
      reservations_avec_details: {
        Row: ReservationAvecDetails;
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
};
