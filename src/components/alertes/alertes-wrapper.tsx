"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatKm, formatDateTime } from "@/lib/utils";
import { Calendar, Gauge, Clock } from "lucide-react";
import type { Vehicule, ReservationAvecDetails } from "@/types/database";
import Link from "next/link";
import { differenceInDays, parseISO } from "date-fns";

export function AlertesWrapper() {
  const [ctExpiring, setCtExpiring] = useState<Vehicule[]>([]);
  const [revisionDue, setRevisionDue] = useState<Vehicule[]>([]);
  const [endingSoon, setEndingSoon] = useState<ReservationAvecDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const today = new Date().toISOString().slice(0, 10);
      const in14 = new Date(Date.now() + 14 * 86400000).toISOString();

      const [ct, rev, ends] = await Promise.all([
        supabase.from("vehicules").select("*").not("prochain_ct", "is", null)
          .lte("prochain_ct", in30).gte("prochain_ct", today).order("prochain_ct"),
        supabase.from("vehicules").select("*").not("prochaine_revision_km", "is", null),
        supabase.from("reservations_avec_details").select("*")
          .eq("statut", "en_cours").lte("date_fin", in14)
          .gte("date_fin", new Date().toISOString()).order("date_fin"),
      ]);

      setCtExpiring(ct.data ?? []);
      const revData = (rev.data ?? []) as Vehicule[];
      setRevisionDue(revData.filter(
        (v) => v.prochaine_revision_km != null && v.kilometrage_actuel >= v.prochaine_revision_km - 500
      ));
      setEndingSoon((ends.data ?? []) as ReservationAvecDetails[]);
      setLoading(false);
    }
    load();
  }, []);

  const today = new Date();

  return (
    <div className="space-y-6">
      {/* CT */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-amber-500" />
            Contrôles techniques dans 30 jours
          </CardTitle>
          <Badge variant={ctExpiring.length > 0 ? "warning" : "success"}>
            {ctExpiring.length} véhicule{ctExpiring.length !== 1 && "s"}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {!loading && ctExpiring.length === 0 ? (
            <p className="px-6 py-6 text-center text-gray-400 text-sm">Aucun CT à prévoir</p>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableTh>Véhicule</TableTh>
                  <TableTh>Immatriculation</TableTh>
                  <TableTh>Date CT</TableTh>
                  <TableTh>Dans</TableTh>
                  <TableTh>Statut</TableTh>
                </TableRow>
              </TableHead>
              <TableBody>
                {ctExpiring.map((v) => {
                  const days = differenceInDays(parseISO(v.prochain_ct!), today);
                  return (
                    <TableRow key={v.id}>
                      <TableTd>
                        <Link href={`/vehicules/${v.id}`} className="font-medium hover:text-blue-600">
                          {v.marque} {v.modele}
                        </Link>
                      </TableTd>
                      <TableTd className="font-mono">{v.immatriculation}</TableTd>
                      <TableTd>{formatDate(v.prochain_ct)}</TableTd>
                      <TableTd>
                        <span className={days <= 7 ? "text-red-600 font-bold" : "text-amber-600 font-medium"}>
                          {days} jour{days !== 1 && "s"}
                        </span>
                      </TableTd>
                      <TableTd><Badge variant={days <= 7 ? "danger" : "warning"}>{days <= 7 ? "Urgent" : "À planifier"}</Badge></TableTd>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Révisions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-orange-500" />
            Révisions imminentes (à moins de 500 km)
          </CardTitle>
          <Badge variant={revisionDue.length > 0 ? "warning" : "success"}>
            {revisionDue.length} véhicule{revisionDue.length !== 1 && "s"}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {!loading && revisionDue.length === 0 ? (
            <p className="px-6 py-6 text-center text-gray-400 text-sm">Aucune révision imminente</p>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableTh>Véhicule</TableTh>
                  <TableTh>Km actuel</TableTh>
                  <TableTh>Révision à</TableTh>
                  <TableTh>Reste</TableTh>
                </TableRow>
              </TableHead>
              <TableBody>
                {revisionDue.map((v) => {
                  const reste = (v.prochaine_revision_km ?? 0) - v.kilometrage_actuel;
                  return (
                    <TableRow key={v.id}>
                      <TableTd>
                        <Link href={`/vehicules/${v.id}`} className="font-medium hover:text-blue-600">
                          {v.marque} {v.modele}
                        </Link>
                        <div className="text-xs font-mono text-gray-400">{v.immatriculation}</div>
                      </TableTd>
                      <TableTd>{formatKm(v.kilometrage_actuel)}</TableTd>
                      <TableTd>{formatKm(v.prochaine_revision_km)}</TableTd>
                      <TableTd>
                        <span className={reste <= 0 ? "text-red-600 font-bold" : "text-orange-600 font-medium"}>
                          {reste <= 0 ? "DÉPASSÉ" : formatKm(reste)}
                        </span>
                      </TableTd>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Fins de location */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-500" />
            Locations se terminant dans 14 jours
          </CardTitle>
          <Badge variant={endingSoon.length > 0 ? "info" : "success"}>
            {endingSoon.length} location{endingSoon.length !== 1 && "s"}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {!loading && endingSoon.length === 0 ? (
            <p className="px-6 py-6 text-center text-gray-400 text-sm">Aucune location se terminant bientôt</p>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableTh>Client</TableTh>
                  <TableTh>Véhicule</TableTh>
                  <TableTh>Fin prévue</TableTh>
                  <TableTh>Dans</TableTh>
                </TableRow>
              </TableHead>
              <TableBody>
                {endingSoon.map((r) => {
                  const days = differenceInDays(parseISO(r.date_fin), today);
                  return (
                    <TableRow key={r.id}>
                      <TableTd>
                        <Link href={`/clients/${r.client_id}`} className="font-medium hover:text-blue-600">
                          {r.client_prenom} {r.client_nom}
                        </Link>
                      </TableTd>
                      <TableTd>
                        <Link href={`/vehicules/${r.vehicule_id}`} className="hover:text-blue-600">
                          {r.marque} {r.modele}
                        </Link>
                        <div className="text-xs font-mono text-gray-400">{r.immatriculation}</div>
                      </TableTd>
                      <TableTd>{formatDateTime(r.date_fin)}</TableTd>
                      <TableTd>
                        <span className={days <= 2 ? "text-red-600 font-bold" : "text-blue-600"}>
                          {days} jour{days !== 1 && "s"}
                        </span>
                      </TableTd>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
