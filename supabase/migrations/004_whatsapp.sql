-- Enums
CREATE TYPE statut_conversation AS ENUM ('bot', 'transfere_humain');
CREATE TYPE direction_message AS ENUM ('entrant', 'sortant');

-- Conversations WhatsApp
CREATE TABLE IF NOT EXISTS conversations_whatsapp (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  telephone TEXT NOT NULL UNIQUE,
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  statut statut_conversation NOT NULL DEFAULT 'bot',
  etape TEXT NOT NULL DEFAULT 'accueil',
  contexte JSONB NOT NULL DEFAULT '{}',
  tentatives_incomprehension INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Messages WhatsApp
CREATE TABLE IF NOT EXISTS messages_whatsapp (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations_whatsapp(id) ON DELETE CASCADE,
  direction direction_message NOT NULL,
  contenu TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_messages_whatsapp_conv ON messages_whatsapp(conversation_id, timestamp);
