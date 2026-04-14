"use client";

import { Card } from "@/components/ui/card";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { formatDateTime, formatCurrency } from "@/lib/utils";
import { CalendarRange } from "lucide-react";
import type { ReservationAvecDetails } from "@/types/database";
import { useRouter } from "next/navigation";
import { StatutBadge } from "./statut-badge";

interface Props {
  reservations: ReservationAvecDetails[];
  loading: boolean;
  onRefresh: () => void;
}

export function ReservationsList({ reservations, loading }: Props) {
  const router = useRouter();

  return (
    <Card>
      <Table>
        <TableHead>
          <TableRow>
            <TableTh>Client</TableTh>
            <TableTh>Véhicule</TableTh>
            <TableTh>Début</TableTh>
            <TableTh>Fin</TableTh>
            <TableTh>Prix total</TableTh>
            <TableTh>Payé</TableTh>
            <TableTh>Reste</TableTh>
            <TableTh>Statut</TableTh>
          </TableRow>
        </TableHead>
        <TableBody>
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i}>
                {Array.from({ length: 8 }).map((_, j) => (
                  <TableTd key={j}><div className="h-4 bg-gray-100 rounded animate-pulse" /></TableTd>
                ))}
              </TableRow>
            ))
          ) : reservations.length === 0 ? (
            <TableRow>
              <TableTd className="text-center text-gray-400 py-12" colSpan={8}>
                <CalendarRange className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                Aucune réservation
              </TableTd>
            </TableRow>
          ) : (
            reservations.map((r) => (
              <TableRow key={r.id} onClick={() => router.push(`/reservations/${r.id}`)}>
                <TableTd>
                  <div className="font-medium text-gray-900">{r.client_prenom} {r.client_nom}</div>
                  <div className="text-xs text-gray-400">{r.client_telephone ?? r.client_email ?? "—"}</div>
                </TableTd>
                <TableTd>
                  <div className="font-medium">{r.marque} {r.modele}</div>
                  <div className="text-xs font-mono text-gray-400">{r.immatriculation}</div>
                </TableTd>
                <TableTd className="text-sm">{formatDateTime(r.date_debut)}</TableTd>
                <TableTd className="text-sm">{formatDateTime(r.date_fin)}</TableTd>
                <TableTd className="font-medium">{formatCurrency(r.prix_total)}</TableTd>
                <TableTd className="text-green-600">{formatCurrency(r.total_paye)}</TableTd>
                <TableTd>
                  {r.solde_restant > 0 ? (
                    <span className="text-red-600 font-medium">{formatCurrency(r.solde_restant)}</span>
                  ) : (
                    <span className="text-gray-300">—</span>
                  )}
                </TableTd>
                <TableTd><StatutBadge statut={r.statut} /></TableTd>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>
  );
}
