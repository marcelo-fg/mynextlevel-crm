"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { formatDate, formatDateTime, formatCurrency } from "@/lib/utils";
import { Edit, ArrowLeft, Mail, Phone, MapPin, CreditCard, Star, CalendarRange, TrendingUp, Clock } from "lucide-react";
import type { Client, ReservationAvecDetails } from "@/types/database";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { ClientForm } from "./client-form";
import { StatutBadge } from "@/components/reservations/statut-badge";
import { differenceInDays, parseISO } from "date-fns";

const categorieLabels = { nouveau: "Nouveau", fidele: "Fidèle", etudiant: "Étudiant" } as const;

export function ClientDetail({ id }: { id: string }) {
  const [client, setClient] = useState<Client | null>(null);
  const [reservations, setReservations] = useState<ReservationAvecDetails[]>([]);
  const [showEdit, setShowEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const [cRes, rRes] = await Promise.all([
        supabase.from("clients").select("*").eq("id", id).single(),
        supabase
          .from("reservations_avec_details")
          .select("*")
          .eq("client_id", id)
          .order("date_debut", { ascending: false }),
      ]);
      setClient(cRes.data);
      setReservations((rRes.data ?? []) as ReservationAvecDetails[]);
      setLoading(false);
    }
    load();
  }, [id]);

  if (loading) return <div className="space-y-4">{[1, 2].map((i) => <div key={i} className="h-40 bg-gray-100 rounded-xl animate-pulse" />)}</div>;
  if (!client) return <p className="text-gray-500">Client introuvable.</p>;

  const permisExpire = client.date_expiration_permis && new Date(client.date_expiration_permis) < new Date();

  // Statistiques
  const totalLocations   = reservations.filter(r => r.statut !== "annulee").length;
  const totalEncaisse    = reservations.reduce((sum, r) => sum + (r.total_paye ?? 0), 0);
  const derniereLocation = reservations.find(r => r.statut !== "annulee");
  const isFidele         = client.categorie === "fidele";

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-4">
        <Link href="/clients" className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-900">
          <ArrowLeft className="h-4 w-4" />
          Clients
        </Link>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-medium text-gray-900">{client.prenom} {client.nom}</span>
        <div className="ml-auto flex items-center gap-2">
          {isFidele && (
            <div className="flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-3 py-1.5">
              <Star className="h-3.5 w-3.5 text-green-600 fill-green-600" />
              <span className="text-xs font-semibold text-green-700">
                Client fidèle · {totalLocations} location{totalLocations > 1 ? "s" : ""}
              </span>
            </div>
          )}
          <Button variant="outline" onClick={() => setShowEdit(true)}>
            <Edit className="h-4 w-4" />
            Modifier
          </Button>
        </div>
      </div>

      {/* Indicateurs rapides */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="py-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
              <CalendarRange className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Locations totales</p>
              <p className="text-2xl font-bold text-gray-900">{totalLocations}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50">
              <TrendingUp className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Total encaissé</p>
              <p className="text-2xl font-bold text-green-700">{formatCurrency(totalEncaisse)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50">
              <Clock className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-xs text-gray-400">Dernière location</p>
              <p className="text-sm font-semibold text-gray-900 mt-0.5">
                {derniereLocation ? formatDate(derniereLocation.date_debut) : "—"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Identité */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Identité</CardTitle>
            <Badge variant={client.categorie === "fidele" ? "success" : client.categorie === "etudiant" ? "info" : "neutral"}>
              {categorieLabels[client.categorie]}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-2xl font-bold text-gray-900">{client.prenom} {client.nom}</p>
              {client.date_naissance && (
                <p className="text-sm text-gray-500">Né(e) le {formatDate(client.date_naissance)}</p>
              )}
            </div>

            {client.email && (
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <Mail className="h-4 w-4 text-gray-400" />
                <a href={`mailto:${client.email}`} className="hover:text-blue-600">{client.email}</a>
              </div>
            )}
            {client.telephone && (
              <div className="flex items-center gap-2 text-sm text-gray-700">
                <Phone className="h-4 w-4 text-gray-400" />
                <a href={`tel:${client.telephone}`} className="hover:text-blue-600">{client.telephone}</a>
              </div>
            )}
            {client.adresse && (
              <div className="flex items-start gap-2 text-sm text-gray-700">
                <MapPin className="h-4 w-4 text-gray-400 mt-0.5" />
                <span>{client.adresse}</span>
              </div>
            )}

            <div className="border-t border-gray-100 pt-3">
              <div className="flex items-center gap-2 text-sm">
                <CreditCard className="h-4 w-4 text-gray-400" />
                <span className="text-gray-600">Permis :</span>
                <span className="font-mono font-medium">{client.numero_permis ?? "—"}</span>
              </div>
              {client.date_expiration_permis && (
                <p className={`mt-1 text-xs ${permisExpire ? "text-red-600 font-medium" : "text-gray-400"}`}>
                  Exp. {formatDate(client.date_expiration_permis)}
                  {permisExpire && " — EXPIRÉ"}
                </p>
              )}
            </div>

            {client.notes && (
              <div className="border-t border-gray-100 pt-3">
                <p className="text-xs text-gray-400 mb-1">Notes internes</p>
                <p className="text-sm text-gray-700">{client.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Historique */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Historique des locations ({totalLocations})</CardTitle>
            <Link href={`/reservations/new?client=${id}`}>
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
                    <TableTh>N° Réservation</TableTh>
                    <TableTh>Véhicule</TableTh>
                    <TableTh>Période</TableTh>
                    <TableTh>Durée</TableTh>
                    <TableTh>Montant</TableTh>
                    <TableTh>Statut</TableTh>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {reservations.map((r) => {
                    const duree = differenceInDays(parseISO(r.date_fin), parseISO(r.date_debut));
                    return (
                      <TableRow
                        key={r.id}
                        onClick={() => router.push(`/reservations/${r.id}`)}
                        className="cursor-pointer hover:bg-blue-50/50 transition-colors"
                      >
                        <TableTd>
                          <span className="font-mono text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-1 rounded">
                            LOC-{r.id.slice(0, 8).toUpperCase()}
                          </span>
                        </TableTd>
                        <TableTd>
                          <div className="font-medium text-sm">{r.marque} {r.modele}</div>
                          <div className="text-xs text-gray-400 font-mono">{r.immatriculation}</div>
                        </TableTd>
                        <TableTd>
                          <div className="text-xs">{formatDateTime(r.date_debut)}</div>
                          <div className="text-xs text-gray-400">{formatDateTime(r.date_fin)}</div>
                        </TableTd>
                        <TableTd>
                          <span className="text-sm font-medium">
                            {duree} jour{duree > 1 ? "s" : ""}
                          </span>
                        </TableTd>
                        <TableTd>
                          <div className="font-medium">{formatCurrency(r.prix_total)}</div>
                          {r.solde_restant > 0 && (
                            <div className="text-xs text-red-500">Reste {formatCurrency(r.solde_restant)}</div>
                          )}
                        </TableTd>
                        <TableTd><StatutBadge statut={r.statut} /></TableTd>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal isOpen={showEdit} onClose={() => setShowEdit(false)} title="Modifier le client" size="lg">
        <ClientForm
          client={client}
          onSuccess={(updated) => { setClient(updated); setShowEdit(false); }}
          onCancel={() => setShowEdit(false)}
        />
      </Modal>
    </div>
  );
}
