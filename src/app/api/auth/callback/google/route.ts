import { NextResponse } from "next/server";
import { getGoogleOAuth2Client } from "@/lib/google/gmail";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const error = searchParams.get("error");

    if (error) {
      console.error("Google OAuth error from query:", error);
      return NextResponse.redirect(new URL("/communication?error=google_auth_failed", request.url));
    }

    if (!code) {
      return NextResponse.redirect(new URL("/communication?error=no_code", request.url));
    }

    const oauth2Client = getGoogleOAuth2Client();
    
    // Échange du code contre les tokens
    const { tokens } = await oauth2Client.getToken(code);
    
    // On a besoin du refresh token pour un accès hors-ligne continu
    if (!tokens.refresh_token) {
      // S'il n'y a pas de refresh token, c'est probablement parce que Google 
      // estime qu'il a déjà été donné précédemment et n'a pas été révoqué.
      console.warn("Pas de refresh_token dans la réponse. L'utilisateur a peut-être déjà autorisé l'app.");
      // Pour une première intégration simple, si on a un access_token, on l'utilise
      // Dans l'idéal, il faudrait forcer l'utilisateur à révoquer l'accès depuis son compte Google.
    }

    // Sauvegarde sécurisée dans la base de données Supabase
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const configJson = {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiry_date: tokens.expiry_date,
      token_type: tokens.token_type,
      scope: tokens.scope,
    };

    // Upsert dans la table parametres_canaux
    const { error: dbError } = await supabase
      .from("parametres_canaux")
      .upsert({
        canal: "email",
        config_json: configJson,
        updated_at: new Date().toISOString()
      }, { onConflict: "canal" });

    if (dbError) {
      console.error("Erreur lors de la sauvegarde du token:", dbError);
      return NextResponse.redirect(new URL("/communication?error=db_save_failed", request.url));
    }

    // Redirection vers le hub avec un paramètre de succès
    return NextResponse.redirect(new URL("/communication?success=email_connected", request.url));

  } catch (error) {
    console.error("Erreur callback Google OAuth:", error);
    return NextResponse.redirect(new URL("/communication?error=internal_auth_error", request.url));
  }
}
