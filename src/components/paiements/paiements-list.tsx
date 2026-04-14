"use client";

import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatCurrency } from "@/lib/utils";
import type { Paiement, ModePaiement, TypePaiement, StatutPaiement } from "@/types/database";

const modeLabels: Record<ModePaiement, string> = {
  especes: "Espèces",
  carte: "Carte",
  virement: "Virement",
  twint: "Twint",
};

const typeLabels: Record<TypePaiement, string> = {
  acompte: "Acompte",
  solde: "Solde",
  caution: "Caution",
};

const statutConfig: Record<StatutPaiement, { label: string; variant: "success" | "danger" | "warning" }> = {
  recu: { label: "Reçu", variant: "success" },
  rembourse: { label: "Remboursé", variant: "danger" },
  partiel: { label: "Partiel", variant: "warning" },
};

interface Props {
  paiements: Paiement[];
  onRefresh: () => void;
}

export function PaiementsList({ paiements }: Props) {
  if (paiements.length === 0) {
    return <p className="px-6 py-8 text-center text-gray-400 text-sm">Aucun paiement enregistré</p>;
  }

  const total = paiements.reduce((sum, p) => sum + (p.statut === "recu" ? p.montant : 0), 0);

  return (
    <>
      <Table>
        <TableHead>
          <TableRow>
            <TableTh>Date</TableTh>
            <TableTh>Montant</TableTh>
            <TableTh>Mode</TableTh>
            <TableTh>Type</TableTh>
            <TableTh>Statut</TableTh>
            <TableTh>Note</TableTh>
          </TableRow>
        </TableHead>
        <TableBody>
          {paiements.map((p) => (
            <TableRow key={p.id}>
              <TableTd>{formatDateTime(p.date_paiement)}</TableTd>
              <TableTd className="font-medium">{formatCurrency(p.montant)}</TableTd>
              <TableTd>{modeLabels[p.mode]}</TableTd>
              <TableTd>{typeLabels[p.type]}</TableTd>
              <TableTd>
                <Badge variant={statutConfig[p.statut].variant}>
                  {statutConfig[p.statut].label}
                </Badge>
              </TableTd>
              <TableTd className="text-gray-400 text-xs">{p.note ?? "—"}</TableTd>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">
        <span className="text-sm font-semibold text-gray-700">
          Total encaissé : {formatCurrency(total)}
        </span>
      </div>
    </>
  );
}
