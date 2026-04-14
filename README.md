# MyNextLevel CRM

> Système de gestion complet pour les entreprises de location de véhicules — réservations, clients, paiements, contrats PDF, OCR et chatbot WhatsApp.

![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.x-06B6D4?logo=tailwindcss)

---

## Table des matières

- [Aperçu](#aperçu)
- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Variables d'environnement](#variables-denvironnement)
- [Base de données](#base-de-données)
- [Fonctions Edge (Supabase)](#fonctions-edge-supabase)
- [API Routes](#api-routes)
- [Scripts utilitaires](#scripts-utilitaires)
- [Structure du projet](#structure-du-projet)
- [Déploiement](#déploiement)

---

## Aperçu

MyNextLevel CRM est une application web full-stack conçue pour les garages et sociétés de location de véhicules. Elle couvre l'ensemble du cycle de vie d'une location : gestion du parc auto, dossiers clients, réservations avec vue calendrier, cautions, paiements, génération de contrats PDF avec signature, états des lieux photo, alertes de maintenance, et un chatbot WhatsApp intégré pour la prise de réservation automatisée.

L'interface est entièrement en français, la devise par défaut est le CHF (franc suisse), et l'application supporte les plaques d'immatriculation suisses ainsi que la lecture automatique des permis de conduire et des cartes grises par OCR (Google Vision).

---

## Fonctionnalités

### Gestion du parc véhicules
- Inventaire complet avec statuts en temps réel : `disponible`, `loué`, `entretien`, `hors service`
- Suivi kilométrique (départ / retour)
- Upload de photos avec conversion automatique HEIC → JPEG (compatibilité iPhone)
- OCR sur carte grise : extraction automatique du numéro d'immatriculation, marque, modèle, VIN, année, couleur, puissance
- Alertes proactives : contrôle technique expirant (< 30 jours), révision imminente (< 500 km)

### Gestion des clients
- Fiche client complète : coordonnées, date de naissance, numéro de permis, catégorie (`nouveau`, `fidèle`, `étudiant`)
- OCR permis de conduire : extraction automatique nom, DOB, expiry, numéro
- Historique de toutes les locations par client

### Réservations
- Vue liste + vue calendrier planning
- Statuts complets : `en_attente` → `confirmée` → `en_cours` → `terminée` / `annulée`
- Gestion des kilomètres illimités et franchise
- Génération de contrat PDF avec champ de signature
- Upload du contrat signé
- Mise à jour automatique du statut véhicule via triggers PostgreSQL

### États des lieux
- Photos avant départ et après retour
- Optimisation automatique des images (resize 1920×1920, qualité 80%)
- Remarques et relevé kilométrique

### Paiements & Cautions
- Modes acceptés : `espèces`, `carte`, `virement`, `Twint`
- Types : `acompte`, `solde`, `caution`
- Statuts : `reçu`, `remboursé`, `partiel`
- Vue solde restant en temps réel

### Tarification
- Grilles tarifaires par type : `journalier`, `weekend`, `hebdomadaire`, `mensuel`, `semestriel`
- Remise fidélité configurable en %

### Alertes & Notifications
- Notifications SMS et WhatsApp via Twilio
- Types d'alertes : rappel révision, rappel CT, fin de location, confirmation réservation
- File d'attente avec statuts `en_attente` / `envoyé` / `échec`
- Renvoi manuel possible

### Chatbot WhatsApp
- Bot conversationnel multi-étapes via Twilio WhatsApp
- Flux : date souhaitée → type de véhicule → disponibilité → création de demande
- Transfert vers opérateur humain
- Interface de gestion des conversations dans l'app

### Dashboard
- Statistiques globales : revenus, taux d'occupation, retours du jour
- Section alertes prioritaires
- Graphiques (Recharts)

---

## Stack technique

| Catégorie | Technologie |
|---|---|
| Framework | Next.js 14 (App Router) |
| Langage | TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Base de données | Supabase (PostgreSQL) |
| Auth / SSR | @supabase/ssr |
| Requêtes client | TanStack React Query 5 |
| Formulaires | React Hook Form + Zod |
| PDF | @react-pdf/renderer |
| OCR | Google Vision API |
| SMS / WhatsApp | Twilio |
| Dates | date-fns (locale `fr`) |
| Icônes | Lucide React |
| Graphiques | Recharts |
| Images | Sharp + heic-convert |
| Edge Functions | Supabase Edge (Deno) |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Next.js 14 App                      │
│  App Router · Server Components · API Routes · RSC      │
├──────────────┬──────────────────────┬───────────────────┤
│   Frontend   │    API Routes        │  Supabase Edge    │
│  (React/TS)  │  /api/upload-photo   │  whatsapp-webhook │
│  Tailwind 4  │  /api/ocr-permis     │  send-notifs      │
│  RQ v5       │  /api/ocr-carte-grise│  create-notifs    │
│              │  /api/whatsapp-reply │                   │
└──────┬───────┴──────────┬───────────┴────────┬──────────┘
       │                  │                    │
       ▼                  ▼                    ▼
  Supabase DB       Google Vision          Twilio
  PostgreSQL           API (OCR)       SMS / WhatsApp
  Storage
```

### Modèle de données (simplifié)

```
clients ──────────┐
                  ├── reservations ── paiements
vehicules ────────┘         │          cautions
                            │          etats_lieux
tarifs                      │
                   notifications
                   conversations_whatsapp ── messages_whatsapp
```

---

## Prérequis

- **Node.js** ≥ 18.17
- **npm** ≥ 9
- Un projet **Supabase** (gratuit suffisant pour dev)
- Un compte **Twilio** avec numéro SMS et sandbox WhatsApp
- Une clé API **Google Vision**

---

## Installation

```bash
# 1. Cloner le repo
git clone https://github.com/marcelo-fg/mynextlevel-crm.git
cd mynextlevel-crm

# 2. Installer les dépendances
npm install

# 3. Configurer les variables d'environnement
cp .env.example .env.local
# Éditer .env.local avec vos valeurs (voir section ci-dessous)

# 4. Initialiser la base de données
# Dans le dashboard Supabase → SQL Editor, exécuter :
# supabase/schema.sql
# puis les migrations dans supabase/migrations/ dans l'ordre

# 5. (Optionnel) Seed de véhicules de test
npx ts-node seed-vehicules.ts

# 6. Lancer le serveur de développement
npm run dev
```

L'application est accessible sur [http://localhost:3000](http://localhost:3000).

---

## Variables d'environnement

Créer un fichier `.env.local` à la racine :

```env
# ─── Supabase ──────────────────────────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...        # Utilisé côté serveur uniquement

# ─── Google Vision API (OCR) ────────────────────────────────────
GOOGLE_VISION_API_KEY=AIza...

# ─── Twilio (SMS & WhatsApp) ────────────────────────────────────
TWILIO_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+41xxxxxxxxx          # Numéro SMS sortant
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886  # Sandbox ou numéro WA approuvé

# ─── Configuration garage ───────────────────────────────────────
GARAGE_NOM=MyNextLevel
GARAGE_HORAIRES=Lundi-Vendredi 8h-18h, Samedi 9h-13h
```

> `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_VISION_API_KEY`, `TWILIO_TOKEN` ne doivent jamais être exposés côté client. Ils sont utilisés exclusivement dans les API Routes Next.js et les Edge Functions.

---

## Base de données

### Initialisation

Exécuter dans cet ordre dans le SQL Editor Supabase :

```
supabase/schema.sql              # Tables, enums, vues, fonctions, triggers
supabase/migrations/004_whatsapp.sql  # Tables WhatsApp
```

### Schéma principal

| Table | Description |
|---|---|
| `clients` | Dossiers clients (coordonnées, permis, catégorie) |
| `vehicules` | Parc auto (statut, kilométrage, CT, révision) |
| `reservations` | Bookings avec statut et suivi km |
| `tarifs` | Grilles tarifaires par type |
| `paiements` | Paiements liés aux réservations |
| `cautions` | Dépôts de garantie |
| `etats_lieux` | Photos d'état des lieux (départ/retour) |
| `notifications` | File de notifications SMS/WhatsApp |
| `conversations_whatsapp` | Sessions chatbot WhatsApp |
| `messages_whatsapp` | Messages entrants/sortants WhatsApp |

### Vues

- `reservations_avec_details` — Réservations enrichies avec infos client, véhicule, total payé et solde restant

### Fonctions PostgreSQL

- `vehicules_ct_expirant()` — Véhicules avec CT expirant dans les 30 jours
- `vehicules_revision_imminente()` — Véhicules nécessitant une révision (< 500 km)
- `reservations_fin_prochaine()` — Locations se terminant dans les 14 jours

### Triggers

- Mise à jour automatique du statut véhicule (`disponible` ↔ `loué`) selon le statut de la réservation
- Mise à jour automatique du kilométrage véhicule au retour

---

## Fonctions Edge (Supabase)

Déployées avec Deno, dans `supabase/functions/` :

### `whatsapp-webhook`
Orchestrateur principal du chatbot WhatsApp. Reçoit les messages entrants via webhook Twilio, gère le flux de conversation multi-étapes, vérifie les disponibilités, crée des demandes de réservation, et transfère vers un opérateur humain si nécessaire.

```bash
supabase functions deploy whatsapp-webhook
```

Configurer le webhook Twilio sur : `https://<project>.supabase.co/functions/v1/whatsapp-webhook`

### `send-notifications`
Envoie les notifications en attente (SMS/WhatsApp). À planifier via un cron Supabase (ex: toutes les heures).

```bash
supabase functions deploy send-notifications
```

### `create-notifications`
Génère automatiquement les notifications d'alerte : rappels CT, révision, fin de location. À planifier quotidiennement.

```bash
supabase functions deploy create-notifications
```

---

## API Routes

| Route | Méthode | Description |
|---|---|---|
| `/api/upload-photo` | `POST` | Upload photo état des lieux, conversion HEIC→JPEG, resize 1920px |
| `/api/ocr-permis` | `POST` | Extraction données permis de conduire (Google Vision) |
| `/api/ocr-carte-grise` | `POST` | Extraction données carte grise (Google Vision) |
| `/api/whatsapp-reply` | `POST` | Envoi message WhatsApp via Twilio + sauvegarde en DB |
| `/api/contrat-signe` | `POST` | Upload contrat signé vers Supabase Storage |
| `/api/resend-notification` | `POST` | Renvoi manuel d'une notification |

---

## Scripts utilitaires

```bash
# Vérifier la connexion à la base de données
npx ts-node check-db.ts

# Peupler la DB avec 27 véhicules de test (Mercedes, Audi, Tesla, Volvo, Land Rover...)
npx ts-node seed-vehicules.ts
```

---

## Structure du projet

```
.
├── src/
│   ├── app/
│   │   ├── (app)/                  # Groupe de routes avec layout sidebar
│   │   │   ├── dashboard/
│   │   │   ├── vehicules/
│   │   │   │   └── [id]/
│   │   │   ├── clients/
│   │   │   │   └── [id]/
│   │   │   ├── reservations/
│   │   │   │   └── [id]/
│   │   │   ├── paiements/
│   │   │   ├── tarifs/
│   │   │   ├── alertes/
│   │   │   ├── notifications/
│   │   │   ├── employes/
│   │   │   └── whatsapp/
│   │   ├── api/                    # API Routes Next.js
│   │   │   ├── upload-photo/
│   │   │   ├── ocr-permis/
│   │   │   ├── ocr-carte-grise/
│   │   │   ├── whatsapp-reply/
│   │   │   ├── contrat-signe/
│   │   │   └── resend-notification/
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   │   ├── layout/                 # Sidebar, Topbar
│   │   ├── clients/
│   │   ├── vehicules/
│   │   ├── reservations/
│   │   ├── paiements/
│   │   ├── tarifs/
│   │   ├── dashboard/
│   │   ├── notifications/
│   │   ├── whatsapp/
│   │   ├── employes/
│   │   ├── alertes/
│   │   └── ui/                     # Primitives : Button, Input, Card, Modal...
│   ├── lib/
│   │   └── supabase/               # Clients browser & server
│   └── types/                      # Types TypeScript (Database)
├── supabase/
│   ├── schema.sql                  # Schéma complet PostgreSQL
│   ├── migrations/
│   │   └── 004_whatsapp.sql
│   └── functions/
│       ├── whatsapp-webhook/
│       ├── send-notifications/
│       └── create-notifications/
├── seed-vehicules.ts
├── check-db.ts
├── next.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

---

## Déploiement

### Vercel (recommandé)

```bash
npm i -g vercel
vercel --prod
```

Ajouter toutes les variables d'environnement dans le dashboard Vercel (Settings → Environment Variables).

### Supabase Edge Functions

```bash
# Installer Supabase CLI
npm i -g supabase

# Lier au projet
supabase link --project-ref <project-ref>

# Déployer toutes les fonctions
supabase functions deploy
```

### Planification des notifications (Supabase Cron)

Dans le dashboard Supabase → Database → Extensions, activer `pg_cron`, puis :

```sql
-- Envoi notifications toutes les heures
SELECT cron.schedule('send-notifs', '0 * * * *',
  $$SELECT net.http_post(url := 'https://<project>.supabase.co/functions/v1/send-notifications', headers := '{"Authorization":"Bearer <anon-key>"}') $$
);

-- Création alertes chaque matin à 8h
SELECT cron.schedule('create-notifs', '0 8 * * *',
  $$SELECT net.http_post(url := 'https://<project>.supabase.co/functions/v1/create-notifications', headers := '{"Authorization":"Bearer <anon-key>"}') $$
);
```

---

## Licence

MIT — voir [LICENSE](LICENSE)
