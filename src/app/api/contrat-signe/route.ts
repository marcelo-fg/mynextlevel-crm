import { NextRequest, NextResponse } from "next/server";
import { pdf } from "@react-pdf/renderer";
import { createElement } from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ContratDocumentSigne } from "@/components/reservations/contrat-document-signe";

export async function POST(req: NextRequest) {
  try {
    const { reservationId, signatureDataUrl, employeId, reservation } = await req.json();

    if (!reservationId || !signatureDataUrl || !reservation || !employeId) {
      return NextResponse.json({ error: "Données manquantes (Employé introuvable)" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();

    // Fetch the employee's details (name & signature url)
    const { data: employe } = await supabase
      .from("employes")
      .select("nom, prenom, signature_url")
      .eq("id", employeId)
      .single();

    const agentName = employe ? `${employe.prenom} ${employe.nom}` : "Agent MyNextLevel";
    const agentSignatureUrl = employe?.signature_url;

    // Générer le PDF avec les deux signatures embarquées
    const element = createElement(ContratDocumentSigne, {
      reservation,
      signatureDataUrl,
      agentName,
      agentSignatureUrl,
    });

    const pdfBlob = await pdf(element as any).toBlob();
    const arrayBuffer = await pdfBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const storagePath = `${reservationId}/contrat_signe_${Date.now()}.pdf`;

    const { error: uploadError } = await supabase.storage
      .from("contrats")
      .upload(storagePath, buffer, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    // URL signée valide 1 an
    const { data: signedData } = await supabase.storage
      .from("contrats")
      .createSignedUrl(storagePath, 365 * 24 * 3600);

    const signedUrl = signedData?.signedUrl ?? storagePath;

    // Mettre à jour la réservation
    const noteAgent = agentName ? `\n[Agent en charge : ${agentName}]` : "";
    const notesDb = reservation.notes ? reservation.notes + noteAgent : noteAgent.trim();

    await supabase
      .from("reservations")
      .update({ 
        contrat_signe_url: signedUrl,
        ...(agentName ? { notes: notesDb } : {})
      })
      .eq("id", reservationId);

    return NextResponse.json({ url: signedUrl });
  } catch (err) {
    console.error("contrat-signe error:", err);
    const errorMessage = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
