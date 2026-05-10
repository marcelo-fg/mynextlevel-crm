"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateTime, formatCurrency, formatKm } from "@/lib/utils";
import {
  ArrowLeft, Edit, FileText, CheckCircle, PlayCircle, StopCircle,
  XCircle, User, Car, PenLine, Download, Loader2,
} from "lucide-react";
import type { ReservationAvecDetails, Paiement, StatutReservation, Employe } from "@/types/database";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { ReservationForm } from "./reservation-form";
import { StatutBadge } from "./statut-badge";
import { PaiementForm } from "@/components/paiements/paiement-form";
import { PaiementsList } from "@/components/paiements/paiements-list";
import { ContratPDF } from "./contrat-pdf";
import { SignaturePad } from "./signature-pad";
import { EtatLieuxSection } from "./etat-lieux-section";
import { Input } from "@/components/ui/input";

const transitions: Record<StatutReservation, { to: StatutReservation; label: string; icon: React.ElementType; variant: "primary" | "secondary" | "danger" | "outline" }[]> = {
  en_attente: [
    { to: "confirmee", label: "Confirmer",   icon: CheckCircle, variant: "primary" },
    { to: "annulee",   label: "Annuler",     icon: XCircle,     variant: "danger" },
  ],
  confirmee: [
    { to: "en_cours", label: "Démarrer la location", icon: PlayCircle, variant: "primary" },
    { to: "annulee",  label: "Annuler",               icon: XCircle,   variant: "danger" },
  ],
  en_cours: [
    { to: "terminee", label: "Terminer la location", icon: StopCircle, variant: "primary" },
  ],
  terminee: [],
  annulee:  [],
};

export function ReservationDetail({ id }: { id: string }) {
  const [reservation, setReservation] = useState<ReservationAvecDetails | null>(null);
  const [paiements, setPaiements]     = useState<Paiement[]>([]);
  const [employes, setEmployes]       = useState<Employe[]>([]);
  const [selectedEmploye, setSelectedEmploye] = useState("");
  const [showEdit, setShowEdit]       = useState(false);
  const [showPaiement, setShowPaiement] = useState(false);
  const [showPDF, setShowPDF]         = useState(false);
  const [showSign, setShowSign]       = useState(false);
  const [signingLoading, setSigningLoading] = useState(false);
  const [kmRetour, setKmRetour]       = useState("");
  const [loading, setLoading]         = useState(true);
  const supabase = createClient();

  async function load() {
    const [rRes, pRes, signerRes, empRes] = await Promise.all([
      supabase.from("reservations_avec_details").select("*").eq("id", id).single(),
      supabase.from("paiements").select("*").eq("reservation_id", id).order("date_paiement"),
      supabase.from("reservations").select("contrat_signe_url").eq("id", id).single(),
      supabase.from("employes").select("*").order("nom"),
    ]);
    
    // Fusionner la vraie valeur de contrat_signe_url si elle n'est pas dans la vue
    const finalData = rRes.data as ReservationAvecDetails | null;
    if (finalData && signerRes.data) {
      (finalData as any).contrat_signe_url = signerRes.data.contrat_signe_url;
    }

    setReservation(finalData);
    setPaiements(pRes.data ?? []);
    setEmployes(empRes.data ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, [id]);

  const changeStatut = async (newStatut: StatutReservation) => {
    if (!reservation) return;
    const payload: Record<string, unknown> = { statut: newStatut };
    if (newStatut === "terminee" && kmRetour) {
      payload.km_retour = parseInt(kmRetour);
    }
    await supabase.from("reservations").update(payload).eq("id", id);
    load();
  };

  const handleSign = async (dataUrl: string) => {
    if (!reservation) return;
    setSigningLoading(true);
    setShowSign(false);
    try {
      const res = await fetch("/api/contrat-signe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reservationId: id,
          signatureDataUrl: dataUrl,
          employeId: selectedEmploye,
          reservation,
        }),
      });
      const data = await res.json();
      if (data.url) {
        await load();
      } else if (data.error) {
        alert("Erreur lors de la signature : " + data.error);
      }
    } catch (err) {
      alert("Erreur technique lors de la signature.");
    } finally {
      setSigningLoading(false);
    }
  };

  if (loading) return <div className="space-y-4">{[1, 2, 3].map((i) => <div key={i} className="h-40 bg-gray-100 rounded-xl animate-pulse" />)}</div>;
  if (!reservation) return <p className="text-gray-500">Réservation introuvable.</p>;

  const actions = transitions[reservation.statut] ?? [];
  const canTerminer = reservation.statut === "en_cours";

  // Badge statut contrat
  const contratSigne  = !!(reservation as ReservationAvecDetails & { contrat_signe_url?: string }).contrat_signe_url;
  const contratGenere = !!(reservation as ReservationAvecDetails & { contrat_pdf_url?: string }).contrat_pdf_url || true; // le PDF peut être généré à la volée
  const contratSigneUrl = (reservation as ReservationAvecDetails & { contrat_signe_url?: string }).contrat_signe_url;

  const statutContratLabel = contratSigne ? "Signé" : "Non signé";
  const statutContratVariant: "success" | "warning" | "neutral" = contratSigne ? "success" : contratGenere ? "warning" : "neutral";

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-4 flex-wrap">
        <Link href="/reservations" className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900">
          <ArrowLeft className="h-4 w-4" />
          Réservations
        </Link>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-medium">
          {reservation.client_prenom} {reservation.client_nom} · {reservation.marque} {reservation.modele}
        </span>
        <div className="ml-auto flex items-center gap-2 flex-wrap">
          {/* Badge contrat */}
          <Badge variant={statutContratVariant}>{statutContratLabel}</Badge>

          {/* Bouton signer */}
          {!contratSigne && (
            <Button variant="outline" onClick={() => setShowSign(true)} disabled={signingLoading}>
              {signingLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />}
              Signer le contrat
            </Button>
          )}

          {/* Télécharger contrat signé */}
          {contratSigne && contratSigneUrl && (
            <a
              href={contratSigneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              <Download className="h-4 w-4" />
              Contrat signé
            </a>
          )}

          <Button variant="outline" onClick={() => setShowPDF(true)}>
            <FileText className="h-4 w-4" />
            Contrat PDF
          </Button>
          <Button variant="outline" onClick={() => setShowEdit(true)}>
            <Edit className="h-4 w-4" />
            Modifier
          </Button>
        </div>
      </div>

      {/* Statut + actions */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-4 flex-wrap">
            <StatutBadge statut={reservation.statut} />
            <span className="text-sm text-gray-500">Créée le {formatDate(reservation.created_at)}</span>
            <div className="ml-auto flex items-center gap-3 flex-wrap">
              {canTerminer && (
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Km retour"
                    type="number"
                    value={kmRetour}
                    onChange={(e) => setKmRetour(e.target.value)}
                    className="w-32"
                  />
                </div>
              )}
              {actions.map(({ to, label, icon: Icon, variant }) => (
                <Button key={to} variant={variant} size="sm" onClick={() => changeStatut(to)}>
                  <Icon className="h-4 w-4" />
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Client */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-gray-400" />
              Client
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link href={`/clients/${reservation.client_id}`} className="hover:text-blue-600">
              <p className="font-semibold text-gray-900">{reservation.client_prenom} {reservation.client_nom}</p>
            </Link>
            {reservation.client_telephone && <p className="text-sm text-gray-500 mt-1">{reservation.client_telephone}</p>}
            {reservation.client_email && <p className="text-sm text-gray-500">{reservation.client_email}</p>}
            <Badge variant={reservation.client_categorie === "fidele" ? "success" : "neutral"} className="mt-2">
              {reservation.client_categorie}
            </Badge>
          </CardContent>
        </Card>

        {/* Véhicule */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Car className="h-4 w-4 text-gray-400" />
              Véhicule
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link href={`/vehicules/${reservation.vehicule_id}`} className="hover:text-blue-600">
              <p className="font-semibold text-gray-900">{reservation.marque} {reservation.modele}</p>
            </Link>
            <p className="text-lg font-mono font-medium text-blue-600">{reservation.immatriculation}</p>
            <p className="text-sm text-gray-500">{reservation.couleur ?? "—"}</p>
          </CardContent>
        </Card>

        {/* Période & prix */}
        <Card>
          <CardHeader><CardTitle>Période &amp; tarification</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <p className="text-xs text-gray-400">Début</p>
                <p className="font-medium">{formatDateTime(reservation.date_debut)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Fin</p>
                <p className="font-medium">{formatDateTime(reservation.date_fin)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Km départ</p>
                <p className="font-medium">{formatKm(reservation.km_depart)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Km retour</p>
                <p className="font-medium">{formatKm(reservation.km_retour)}</p>
              </div>
            </div>
            <div className="border-t border-gray-100 pt-3 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Prix total</span>
                <span className="font-bold text-gray-900">{formatCurrency(reservation.prix_total)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Payé</span>
                <span className="text-green-600 font-medium">{formatCurrency(reservation.total_paye)}</span>
              </div>
              {reservation.solde_restant > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Reste dû</span>
                  <span className="text-red-600 font-bold">{formatCurrency(reservation.solde_restant)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm text-gray-400">
                <span>Franchise</span>
                <span>{formatCurrency(reservation.franchise_montant)}</span>
              </div>
              {reservation.km_illimites && <Badge variant="info" className="mt-1">Km illimités</Badge>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Paiements */}
      <Card>
        <CardHeader>
          <CardTitle>Paiements</CardTitle>
          <Button size="sm" onClick={() => setShowPaiement(true)}>Enregistrer un paiement</Button>
        </CardHeader>
        <CardContent className="p-0">
          <PaiementsList paiements={paiements} onRefresh={load} />
        </CardContent>
      </Card>

      {/* États des lieux */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <EtatLieuxSection reservationId={id} type="depart" />
        <EtatLieuxSection reservationId={id} type="retour" onKmSaved={() => load()} />
      </div>

      {/* Notes */}
      {reservation.notes && (
        <Card>
          <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-gray-700">{reservation.notes}</p></CardContent>
        </Card>
      )}

      {/* Modals */}
      <Modal isOpen={showEdit} onClose={() => setShowEdit(false)} title="Modifier la réservation" size="xl">
        <ReservationForm
          reservation={reservation}
          onSuccess={() => { setShowEdit(false); load(); }}
          onCancel={() => setShowEdit(false)}
        />
      </Modal>

      <Modal isOpen={showPaiement} onClose={() => setShowPaiement(false)} title="Enregistrer un paiement" size="md">
        <PaiementForm
          reservationId={id}
          soldeRestant={reservation.solde_restant}
          onSuccess={() => { setShowPaiement(false); load(); }}
          onCancel={() => setShowPaiement(false)}
        />
      </Modal>

      <Modal isOpen={showPDF} onClose={() => setShowPDF(false)} title="Contrat de location" size="xl">
        <ContratPDF reservation={reservation} signatureDataUrl={contratSigneUrl ?? undefined} />
      </Modal>

      <Modal isOpen={showSign} onClose={() => { setShowSign(false); setSelectedEmploye(""); }} title="Signature du contrat" size="md">
        {!selectedEmploye ? (
          <div className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <User className="h-5 w-5 text-blue-600" />
              <h3 className="font-semibold text-gray-900">Étape 1 : Agent en charge</h3>
            </div>
            
            {employes.length === 0 ? (
              <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md border border-red-100">
                Vous devez d'abord ajouter des collaborateurs dans le menu "Équipe" pour pouvoir signer des contrats.
              </div>
            ) : (
              <>
                <p className="text-sm text-gray-500">Sélectionnez le collaborateur qui gère le véhicule avec le client :</p>
                <select 
                  className="w-full border rounded-md p-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  value={selectedEmploye} 
                  onChange={e => setSelectedEmploye(e.target.value)}
                >
                  <option value="" disabled hidden>-- Choisir un agent --</option>
                  {employes.map(e => <option key={e.id} value={e.id}>{e.prenom} {e.nom}</option>)}
                </select>
                <div className="pt-2" />
              </>
            )}
          </div>
        ) : (
          <SignaturePad
            onSign={handleSign}
            onCancel={() => { setShowSign(false); setSelectedEmploye(""); }}
            title="Étape 2 : Signature Locataire"
            subtitle="Le client atteste l'état des lieux et les conditions."
          />
        )}
      </Modal>
    </div>
  );
}
