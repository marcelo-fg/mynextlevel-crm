import { google } from "googleapis";

export function getGoogleOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const redirectUri = `${baseUrl}/api/auth/callback/google`;

  if (!clientId || !clientSecret) {
    throw new Error("Missing Google OAuth credentials in environment variables.");
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export async function getGmailClient(configJson: any) {
  const oauth2Client = getGoogleOAuth2Client();
  oauth2Client.setCredentials(configJson);

  // Écouteur pour mettre à jour le token dans la DB s'il est rafraîchi automatiquement par googleapis
  oauth2Client.on('tokens', (tokens) => {
    if (tokens.refresh_token) {
      console.log("Nouveau refresh token reçu ! À sauvegarder dans la BDD.");
      // L'implémentation de la sauvegarde devrait se faire dans le contexte d'appel
    }
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

