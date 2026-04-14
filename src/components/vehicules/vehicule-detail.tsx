"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { formatDate, formatDateTime, formatCurrency, formatKm } from "@/lib/utils";
import { Edit, ArrowLeft, AlertTriangle } from "lucide-react";
import type { Vehicule, ReservationAvecDetails } from "@/types/database";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { VehiculeForm } from "./vehicule-form";
import { StatutVehiculeBadge } from "./statut-vehicule-badge";
import { StatutBadge } from "@/components/reservations/statut-badge";
import { differenceInDays, parseISO } from "date-fns";

export function VehiculeDetail({ id }: { id: string }) {
  const [vehicule, setVehicule] = useState<Vehicule | null>(null);
  const [reservations, setReservations] = useState<ReservationAvecDetails[]>([]);
  const [showEdit, setShowEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const [vRes, rRes] = await Promise.all([
        supabase.from("vehicules").select("*").eq("id", id).single(),
        supabase
          .from("reservations_avec_details")
          .select("*")
          .eq("vehicule_id", id)
          .order("date_debut", { ascending: false }),
      ]);
      setVehicule(vRes.data);
      setReservations((rRes.data ?? []) as ReservationAvecDetails[]);
      setLoading(false);
    }
    load();
  }, [id]);

  if (loading) return <div className="space-y-4">{[1, 2].map((i) => <div key={i} className="h-40 bg-gray-100 rounded-xl animate-pulse" />)}</div>;
  if (!vehicule) return <p className="text-gray-500">Véhicule introuvable.</p>;

  const today = new Date();
  const ctDays = vehicule.prochain_ct ? differenceInDays(parseISO(vehicule.prochain_ct), today) : null;
  const ctAlert = ctDays !== null && ctDays <= 30;
  const revAlert = vehicule.prochaine_revision_km != null && vehicule.kilometrage_actuel >= vehicule.prochaine_revision_km - 500;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/vehicules" className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900">
          <ArrowLeft className="h-4 w-4" />
          Véhicules
        </Link>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-medium">{vehicule.marque} {vehicule.modele} · {vehicule.immatriculation}</span>
        <div className="ml-auto">
          <Button variant="outline" onClick={() => setShowEdit(true)}>
            <Edit className="h-4 w-4" />
            Modifier
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
            <StatutVehiculeBadge statut={vehicule.statut} />
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <p className="text-2xl font-bold">{vehicule.marque} {vehicule.modele}</p>
                <p className="text-sm text-gray-500">{vehicule.annee} · {vehicule.couleur ?? "—"}</p>
                <p className="text-lg font-mono font-medium text-blue-600 mt-1">{vehicule.immatriculation}</p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-gray-400 text-xs">Kilométrage actuel</p>
                  <p className="font-semibold">{formatKm(vehicule.kilometrage_actuel)}</p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs">Caution</p>
                  <p className="font-semibold">{formatCurrency(vehicule.caution_montant)}</p>
                </div>
              </div>

              {/* CT */}
              <div className={`rounded-lg p-3 ${ctAlert ? "bg-amber-50 border border-amber-200" : "bg-gray-50"}`}>
                <div className="flex items-center gap-2">
                  {ctAlert && <AlertTriangle className="h-4 w-4 text-amber-500" />}
                  <p className="text-xs font-medium text-gray-600">Contrôle technique</p>
                </div>
                <p className={`text-sm font-semibold mt-0.5 ${ctAlert ? "text-amber-700" : "text-gray-800"}`}>
                  {formatDate(vehicule.prochain_ct)}
                  {ctDays !== null && ctDays >= 0 && ` (dans ${ctDays} j)`}
                  {ctDays !== null && ctDays < 0 && " — EXPIRÉ"}
                </p>
              </div>

              {/* Révision */}
              <div className={`rounded-lg p-3 ${revAlert ? "bg-orange-50 border border-orange-200" : "bg-gray-50"}`}>
                <div className="flex items-center gap-2">
                  {revAlert && <AlertTriangle className="h-4 w-4 text-orange-500" />}
                  <p className="text-xs font-medium text-gray-600">Prochaine révision</p>
                </div>
                <p className={`text-sm font-semibold mt-0.5 ${revAlert ? "text-orange-700" : "text-gray-800"}`}>
                  à {formatKm(vehicule.prochaine_revision_km)}
                  {vehicule.prochaine_revision_km && (
                    <span className="font-normal text-gray-400 ml-1">
                      (reste {formatKm(vehicule.prochaine_revision_km - vehicule.kilometrage_actuel)})
                    </span>
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Historique des locations ({reservations.length})</CardTitle>
            <Link href={`/reservations/new?vehicule=${id}`}>
              <Button size="sm">Nouvelle réservation</Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {reservations.length === 0 ? (
              <p className="px-6 py-10 text-center text-gray-400 text-sm">Aucune location enregistrée</p>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableTh>Client</TableTh>
                    <TableTh>Période</TableTh>
                    <TableTh>Km départ → retour</TableTh>
                    <TableTh>Prix</TableTh>
                    <TableTh>Statut</TableTh>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {reservations.map((r) => (
                    <TableRow key={r.id} onClick={() => {}}>
                      <TableTd>
                        <Link href={`/reservations/${r.id}`} className="font-medium hover:text-blue-600">
                          {r.client_prenom} {r.client_nom}
                        </Link>
                      </TableTd>
                      <TableTd>
                        <div className="text-xs">{formatDateTime(r.date_debut)}</div>
                        <div className="text-xs text-gray-400">{formatDateTime(r.date_fin)}</div>
                      </TableTd>
                      <TableTd className="text-xs">
                        {formatKm(r.km_depart)} → {r.km_retour ? formatKm(r.km_retour) : "—"}
                      </TableTd>
                      <TableTd>{formatCurrency(r.prix_total)}</TableTd>
                      <TableTd><StatutBadge statut={r.statut} /></TableTd>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal isOpen={showEdit} onClose={() => setShowEdit(false)} title="Modifier le véhicule" size="lg">
        <VehiculeForm
          vehicule={vehicule}
          onSuccess={(updated) => { setVehicule(updated); setShowEdit(false); }}
          onCancel={() => setShowEdit(false)}
        />
      </Modal>
    </div>
  );
}
