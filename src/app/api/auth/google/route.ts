import { NextResponse } from "next/server";
import { getGoogleOAuth2Client } from "@/lib/google/gmail";

export async function GET() {
  try {
    const oauth2Client = getGoogleOAuth2Client();

    // Permissions (scopes) nécessaires pour lire et envoyer des emails
    const scopes = [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.send",
    ];

    // Génération de l'URL d'autorisation
    const authorizationUrl = oauth2Client.generateAuthUrl({
      access_type: "offline", // Nécessaire pour obtenir un refresh_token
      prompt: "consent",      // Force Google à redemander l'autorisation pour s'assurer qu'on reçoit le refresh_token
      scope: scopes,
    });

    return NextResponse.redirect(authorizationUrl);
  } catch (error) {
    console.error("Erreur lors de la génération de l'URL Google OAuth:", error);
    return NextResponse.json({ error: "Configuration Google OAuth manquante ou invalide" }, { status: 500 });
  }
}
