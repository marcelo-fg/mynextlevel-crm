-- ============================================================
-- GARAGE CRM — Schéma PostgreSQL complet pour Supabase
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE categorie_client AS ENUM ('nouveau', 'fidele', 'etudiant');
CREATE TYPE statut_vehicule AS ENUM ('disponible', 'loue', 'entretien', 'hors_service');
CREATE TYPE statut_reservation AS ENUM ('en_attente', 'confirmee', 'en_cours', 'terminee', 'annulee');
CREATE TYPE mode_paiement AS ENUM ('especes', 'carte', 'virement', 'twint');
CREATE TYPE type_paiement AS ENUM ('acompte', 'solde', 'caution');
CREATE TYPE statut_paiement AS ENUM ('recu', 'rembourse', 'partiel');
CREATE TYPE type_tarif AS ENUM ('journalier', 'weekend', 'hebdo', 'mensuel', 'semestre');
CREATE TYPE type_notification AS ENUM ('rappel_revision', 'rappel_ct', 'fin_location', 'confirmation_reservation');
CREATE TYPE canal_notification AS ENUM ('sms', 'whatsapp', 'email');
CREATE TYPE statut_notification AS ENUM ('en_attente', 'envoye', 'echec');

-- ============================================================
-- TABLE: clients
-- ============================================================

CREATE TABLE clients (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom                   TEXT NOT NULL,
  prenom                TEXT NOT NULL,
  email                 TEXT,
  telephone             TEXT,
  adresse               TEXT,
  date_naissance        DATE,
  numero_permis         TEXT,
  date_expiration_permis DATE,
  categorie             categorie_client NOT NULL DEFAULT 'nouveau',
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clients_nom ON clients (nom, prenom);
CREATE INDEX idx_clients_email ON clients (email);
CREATE INDEX idx_clients_numero_permis ON clients (numero_permis);

-- ============================================================
-- TABLE: vehicules
-- ============================================================

CREATE TABLE vehicules (
  id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  immatriculation        TEXT NOT NULL UNIQUE,
  marque                 TEXT NOT NULL,
  modele                 TEXT NOT NULL,
  annee                  INTEGER,
  couleur                TEXT,
  kilometrage_actuel     INTEGER NOT NULL DEFAULT 0,
  statut                 statut_vehicule NOT NULL DEFAULT 'disponible',
  photo_url              TEXT,
  prochain_ct            DATE,
  prochaine_revision_km  INTEGER,
  caution_montant        DECIMAL(10,2) DEFAULT 0,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicules_statut ON vehicules (statut);
CREATE INDEX idx_vehicules_immatriculation ON vehicules (immatriculation);

-- ============================================================
-- TABLE: tarifs
-- ============================================================

CREATE TABLE tarifs (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom                   TEXT NOT NULL,
  type                  type_tarif NOT NULL,
  prix_base             DECIMAL(10,2) NOT NULL,
  remise_fidelite_pct   DECIMAL(5,2) DEFAULT 0,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tarifs par défaut
INSERT INTO tarifs (nom, type, prix_base, remise_fidelite_pct) VALUES
  ('Journalier standard',   'journalier', 59.00,  10),
  ('Weekend (ven-lun)',      'weekend',    129.00,  10),
  ('Hebdomadaire',           'hebdo',      299.00,  10),
  ('Mensuel',                'mensuel',    799.00,  15),
  ('Semestre étudiant',      'semestre',  1990.00,  20);

-- ============================================================
-- TABLE: reservations
-- ============================================================

CREATE TABLE reservations (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_id           UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  vehicule_id         UUID NOT NULL REFERENCES vehicules(id) ON DELETE RESTRICT,
  date_debut          TIMESTAMPTZ NOT NULL,
  date_fin            TIMESTAMPTZ NOT NULL,
  statut              statut_reservation NOT NULL DEFAULT 'en_attente',
  km_depart           INTEGER,
  km_retour           INTEGER,
  prix_total          DECIMAL(10,2),
  km_illimites        BOOLEAN NOT NULL DEFAULT FALSE,
  franchise_montant   DECIMAL(10,2) DEFAULT 0,
  notes               TEXT,
  contrat_pdf_url     TEXT,
  contrat_signe_url   TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT reservations_dates_check CHECK (date_fin > date_debut)
);

CREATE INDEX idx_reservations_client ON reservations (client_id);
CREATE INDEX idx_reservations_vehicule ON reservations (vehicule_id);
CREATE INDEX idx_reservations_statut ON reservations (statut);
CREATE INDEX idx_reservations_dates ON reservations (date_debut, date_fin);

-- ============================================================
-- TABLE: paiements
-- ============================================================

CREATE TABLE paiements (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reservation_id   UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  montant          DECIMAL(10,2) NOT NULL,
  mode             mode_paiement NOT NULL,
  type             type_paiement NOT NULL,
  statut           statut_paiement NOT NULL DEFAULT 'recu',
  date_paiement    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note             TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_paiements_reservation ON paiements (reservation_id);
CREATE INDEX idx_paiements_date ON paiements (date_paiement);

-- ============================================================
-- TABLE: cautions
-- ============================================================

CREATE TABLE cautions (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reservation_id     UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  montant_initial    DECIMAL(10,2) NOT NULL,
  montant_restitue   DECIMAL(10,2) DEFAULT 0,
  date_restitution   DATE,
  motif_retenue      TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cautions_reservation ON cautions (reservation_id);

-- ============================================================
-- TABLE: etats_lieux (photos avant/après)
-- ============================================================

CREATE TABLE etats_lieux (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reservation_id  UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  type            TEXT NOT NULL CHECK (type IN ('depart', 'retour')),
  photo_urls      TEXT[] DEFAULT '{}',
  remarques       TEXT,
  kilometrage     INTEGER,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_etats_lieux_reservation ON etats_lieux (reservation_id);

-- ============================================================
-- TABLE: notifications
-- ============================================================

CREATE TABLE notifications (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type              type_notification NOT NULL,
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  vehicule_id       UUID REFERENCES vehicules(id) ON DELETE SET NULL,
  reservation_id    UUID REFERENCES reservations(id) ON DELETE SET NULL,
  message           TEXT NOT NULL,
  canal             canal_notification NOT NULL DEFAULT 'sms',
  statut            statut_notification NOT NULL DEFAULT 'en_attente',
  date_envoi_prevu  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date_envoye       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_statut ON notifications (statut);
CREATE INDEX idx_notifications_client ON notifications (client_id);
CREATE INDEX idx_notifications_date ON notifications (date_envoi_prevu);

-- ============================================================
-- VUE: reservations_avec_details (pour les listes)
-- ============================================================

CREATE OR REPLACE VIEW reservations_avec_details AS
SELECT
  r.*,
  c.nom            AS client_nom,
  c.prenom         AS client_prenom,
  c.email          AS client_email,
  c.telephone      AS client_telephone,
  c.categorie      AS client_categorie,
  v.immatriculation,
  v.marque,
  v.modele,
  v.couleur,
  v.photo_url      AS vehicule_photo_url,
  COALESCE(
    (SELECT SUM(p.montant) FROM paiements p WHERE p.reservation_id = r.id AND p.statut = 'recu'),
    0
  )                AS total_paye,
  COALESCE(r.prix_total, 0) - COALESCE(
    (SELECT SUM(p.montant) FROM paiements p WHERE p.reservation_id = r.id AND p.statut = 'recu'),
    0
  )                AS solde_restant
FROM reservations r
JOIN clients c ON c.id = r.client_id
JOIN vehicules v ON v.id = r.vehicule_id;

-- ============================================================
-- FONCTIONS UTILITAIRES
-- ============================================================

-- Véhicules dont le CT expire dans les 30 jours
CREATE OR REPLACE FUNCTION vehicules_ct_expirant(jours INT DEFAULT 30)
RETURNS SETOF vehicules AS $$
  SELECT * FROM vehicules
  WHERE prochain_ct IS NOT NULL
    AND prochain_ct <= CURRENT_DATE + jours
    AND prochain_ct >= CURRENT_DATE
    AND statut != 'hors_service'
  ORDER BY prochain_ct ASC;
$$ LANGUAGE SQL;

-- Véhicules dont la révision est imminente (à moins de 500 km)
CREATE OR REPLACE FUNCTION vehicules_revision_imminente()
RETURNS SETOF vehicules AS $$
  SELECT * FROM vehicules
  WHERE prochaine_revision_km IS NOT NULL
    AND kilometrage_actuel >= prochaine_revision_km - 500
    AND statut != 'hors_service'
  ORDER BY (prochaine_revision_km - kilometrage_actuel) ASC;
$$ LANGUAGE SQL;

-- Locations longue durée se terminant dans 2 semaines
CREATE OR REPLACE FUNCTION reservations_fin_prochaine(jours INT DEFAULT 14)
RETURNS SETOF reservations_avec_details AS $$
  SELECT * FROM reservations_avec_details
  WHERE statut = 'en_cours'
    AND date_fin <= NOW() + (jours || ' days')::INTERVAL
    AND date_fin >= NOW()
  ORDER BY date_fin ASC;
$$ LANGUAGE SQL;

-- ============================================================
-- TRIGGER: mise à jour automatique du statut véhicule
-- ============================================================

CREATE OR REPLACE FUNCTION update_vehicule_statut()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.statut = 'en_cours' THEN
    UPDATE vehicules SET statut = 'loue' WHERE id = NEW.vehicule_id;
  ELSIF NEW.statut IN ('terminee', 'annulee') THEN
    IF NOT EXISTS (
      SELECT 1 FROM reservations
      WHERE vehicule_id = NEW.vehicule_id
        AND statut = 'en_cours'
        AND id != NEW.id
    ) THEN
      UPDATE vehicules SET statut = 'disponible' WHERE id = NEW.vehicule_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_reservation_statut
AFTER UPDATE OF statut ON reservations
FOR EACH ROW EXECUTE FUNCTION update_vehicule_statut();

-- ============================================================
-- TRIGGER: mise à jour du kilométrage au retour
-- ============================================================

CREATE OR REPLACE FUNCTION update_kilometrage_retour()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.km_retour IS NOT NULL AND NEW.km_retour > 0 THEN
    UPDATE vehicules SET kilometrage_actuel = NEW.km_retour WHERE id = NEW.vehicule_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_km_retour
AFTER UPDATE OF km_retour ON reservations
FOR EACH ROW
WHEN (NEW.km_retour IS NOT NULL AND (OLD.km_retour IS NULL OR NEW.km_retour != OLD.km_retour))
EXECUTE FUNCTION update_kilometrage_retour();

-- ============================================================
-- MIGRATIONS (si base existante — exécuter séparément)
-- ============================================================

-- ALTER TABLE reservations ADD COLUMN IF NOT EXISTS contrat_signe_url TEXT;
-- ALTER TABLE etats_lieux ADD COLUMN IF NOT EXISTS kilometrage INTEGER;
-- ALTER TABLE etats_lieux RENAME COLUMN commentaire TO remarques;
-- CREATE TYPE type_notification AS ENUM (...);  -- voir ci-dessus
-- CREATE TYPE canal_notification AS ENUM (...);
-- CREATE TYPE statut_notification AS ENUM (...);
-- CREATE TABLE notifications (...);             -- voir ci-dessus

-- ============================================================
-- ROW LEVEL SECURITY (désactivé par défaut, à activer si auth)
-- ============================================================

-- ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE vehicules ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE paiements ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE cautions ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- MODULE DE COMMUNICATION UNIFIEE (Email, WhatsApp, IA)
-- ============================================================

CREATE TYPE canal_communication AS ENUM ('email', 'whatsapp');

CREATE TABLE conversations_omnicanal (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  canal             canal_communication NOT NULL,
  contact_id        TEXT NOT NULL, -- Numéro de téléphone ou adresse email
  client_id         UUID REFERENCES clients(id) ON DELETE SET NULL,
  statut            TEXT NOT NULL DEFAULT 'ouvert', -- ouvert, ferme, en_attente
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_convs_canal ON conversations_omnicanal (canal);
CREATE INDEX idx_convs_contact ON conversations_omnicanal (contact_id);

CREATE TABLE messages_omnicanal (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id   UUID NOT NULL REFERENCES conversations_omnicanal(id) ON DELETE CASCADE,
  direction         TEXT NOT NULL CHECK (direction IN ('entrant', 'sortant')),
  contenu           TEXT NOT NULL,
  is_html           BOOLEAN DEFAULT FALSE,
  ia_classification TEXT, -- ex: demande_devis, urgent, spam, divers
  timestamp         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_msgs_conv ON messages_omnicanal (conversation_id);
CREATE INDEX idx_msgs_timestamp ON messages_omnicanal (timestamp);

CREATE TABLE parametres_canaux (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  canal             canal_communication NOT NULL UNIQUE,
  config_json       JSONB NOT NULL DEFAULT '{}',
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

