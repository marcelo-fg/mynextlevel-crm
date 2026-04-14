"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatCurrency } from "@/lib/utils";
import { Download, FileText } from "lucide-react";
import { pdf, Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import type { StatutPaiement } from "@/types/database";

interface PaiementRow {
  id: string;
  montant: number;
  mode: string;
  type: string;
  statut: StatutPaiement;
  date_paiement: string;
  note: string | null;
  reservation_id: string;
  client_prenom?: string;
  client_nom?: string;
  marque?: string;
  modele?: string;
  immatriculation?: string;
}

const statutConfig: Record<StatutPaiement, { label: string; variant: "success" | "danger" | "warning" }> = {
  recu: { label: "Reçu", variant: "success" },
  rembourse: { label: "Remboursé", variant: "danger" },
  partiel: { label: "Partiel", variant: "warning" },
};

export function PaiementsPageWrapper() {
  const [paiements, setPaiements] = useState<PaiementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));
  const supabase = createClient();

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("paiements")
      .select(`
        *,
        reservations:reservation_id (
          client:client_id ( prenom, nom ),
          vehicule:vehicule_id ( marque, modele, immatriculation )
        )
      `)
      .gte("date_paiement", new Date(dateFrom).toISOString())
      .lte("date_paiement", new Date(dateTo + "T23:59:59").toISOString())
      .order("date_paiement", { ascending: false });

    const rows: PaiementRow[] = (data ?? []).map((p: any) => ({
      id: p.id,
      montant: p.montant,
      mode: p.mode,
      type: p.type,
      statut: p.statut,
      date_paiement: p.date_paiement,
      note: p.note,
      reservation_id: p.reservation_id,
      client_prenom: p.reservations?.client?.prenom,
      client_nom: p.reservations?.client?.nom,
      marque: p.reservations?.vehicule?.marque,
      modele: p.reservations?.vehicule?.modele,
      immatriculation: p.reservations?.vehicule?.immatriculation,
    }));
    setPaiements(rows);
    setLoading(false);
  }, [dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  const exportCSV = () => {
    const headers = ["Date", "Client", "Véhicule", "Immatriculation", "Type", "Mode", "Montant CHF", "Statut", "N° Réservation", "Note"];
    const rows = paiements.map((p) => [
      formatDateTime(p.date_paiement),
      `${p.client_prenom ?? ""} ${p.client_nom ?? ""}`.trim(),
      `${p.marque ?? ""} ${p.modele ?? ""}`.trim(),
      p.immatriculation ?? "",
      p.type,
      p.mode,
      p.montant.toFixed(2),
      p.statut,
      p.reservation_id.slice(0, 8).toUpperCase(),
      p.note ?? "",
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paiements_${dateFrom}_${dateTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = async () => {
    const pdfStyles = StyleSheet.create({
      page: { fontSize: 9, padding: 36, color: "#1a1a1a" },
      header: { marginBottom: 20, borderBottom: "2pt solid #2563eb", paddingBottom: 10 },
      title: { fontSize: 18, fontWeight: "bold", color: "#2563eb" },
      subtitle: { fontSize: 9, color: "#6b7280", marginTop: 2 },
      tableHeader: { flexDirection: "row", backgroundColor: "#eff6ff", padding: "6 4", marginTop: 12 },
      tableRow: { flexDirection: "row", borderBottom: "0.5pt solid #f3f4f6", padding: "4 4" },
      col1: { width: "14%" }, col2: { width: "16%" }, col3: { width: "16%" },
      col4: { width: "10%" }, col5: { width: "10%" }, col6: { width: "10%" },
      col7: { width: "12%" }, col8: { width: "12%" },
      th: { fontWeight: "bold", fontSize: 8, color: "#1d4ed8" },
      total: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, paddingTop: 8, borderTop: "1.5pt solid #2563eb" },
      totalLabel: { fontSize: 11, fontWeight: "bold" },
      totalValue: { fontSize: 13, fontWeight: "bold", color: "#2563eb" },
      footer: { position: "absolute", bottom: 24, left: 36, right: 36, textAlign: "center", fontSize: 7, color: "#d1d5db" },
      statsRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
      statBox: { flex: 1, padding: 8, backgroundColor: "#f8fafc", borderRadius: 4, border: "0.5pt solid #e2e8f0" },
      statLabel: { fontSize: 7, color: "#6b7280", marginBottom: 2 },
      statValue: { fontSize: 14, fontWeight: "bold" },
    });

    const totalRecu = paiements.filter(p => p.statut === "recu").reduce((s, p) => s + p.montant, 0);
    const totalRembourse = paiements.filter(p => p.statut === "rembourse").reduce((s, p) => s + p.montant, 0);
    const nbTransactions = paiements.filter(p => p.statut === "recu").length;

    const PdfDoc = () => (
      <Document>
        <Page size="A4" style={pdfStyles.page}>
          <View style={pdfStyles.header}>
            <Text style={pdfStyles.title}>Rapport de paiements</Text>
            <Text style={pdfStyles.subtitle}>Période : {dateFrom} au {dateTo} · Généré le {new Date().toLocaleDateString("fr-CH")}</Text>
          </View>
          <View style={pdfStyles.statsRow}>
            <View style={pdfStyles.statBox}><Text style={pdfStyles.statLabel}>Total encaissé</Text><Text style={[pdfStyles.statValue, { color: "#16a34a" }]}>CHF {totalRecu.toFixed(2)}</Text></View>
            <View style={pdfStyles.statBox}><Text style={pdfStyles.statLabel}>Total remboursé</Text><Text style={[pdfStyles.statValue, { color: "#dc2626" }]}>CHF {totalRembourse.toFixed(2)}</Text></View>
            <View style={pdfStyles.statBox}><Text style={pdfStyles.statLabel}>Transactions</Text><Text style={pdfStyles.statValue}>{nbTransactions}</Text></View>
          </View>
          <View style={pdfStyles.tableHeader}>
            <Text style={[pdfStyles.th, pdfStyles.col1]}>Date</Text>
            <Text style={[pdfStyles.th, pdfStyles.col2]}>Client</Text>
            <Text style={[pdfStyles.th, pdfStyles.col3]}>Véhicule</Text>
            <Text style={[pdfStyles.th, pdfStyles.col4]}>Type</Text>
            <Text style={[pdfStyles.th, pdfStyles.col5]}>Mode</Text>
            <Text style={[pdfStyles.th, pdfStyles.col6]}>Montant</Text>
            <Text style={[pdfStyles.th, pdfStyles.col7]}>Statut</Text>
            <Text style={[pdfStyles.th, pdfStyles.col8]}>N° Résv.</Text>
          </View>
          {paiements.map((p) => (
            <View key={p.id} style={pdfStyles.tableRow}>
              <Text style={pdfStyles.col1}>{new Date(p.date_paiement).toLocaleDateString("fr-CH")}</Text>
              <Text style={pdfStyles.col2}>{`${p.client_prenom ?? ""} ${p.client_nom ?? ""}`.trim()}</Text>
              <Text style={pdfStyles.col3}>{`${p.marque ?? ""} ${p.immatriculation ?? ""}`.trim()}</Text>
              <Text style={pdfStyles.col4}>{p.type}</Text>
              <Text style={pdfStyles.col5}>{p.mode}</Text>
              <Text style={pdfStyles.col6}>CHF {p.montant.toFixed(2)}</Text>
              <Text style={pdfStyles.col7}>{p.statut}</Text>
              <Text style={pdfStyles.col8}>{p.reservation_id.slice(0, 8).toUpperCase()}</Text>
            </View>
          ))}
          <View style={pdfStyles.total}>
            <Text style={pdfStyles.totalLabel}>TOTAL ENCAISSÉ</Text>
            <Text style={pdfStyles.totalValue}>CHF {totalRecu.toFixed(2)}</Text>
          </View>
          <Text style={pdfStyles.footer}>GarageCRM · Rapport comptable · {dateFrom} — {dateTo}</Text>
        </Page>
      </Document>
    );

    const blob = await pdf(<PdfDoc />).toBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapport_paiements_${dateFrom}_${dateTo}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const total = paiements.filter((p) => p.statut === "recu").reduce((s, p) => s + p.montant, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">Du</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
          />
          <label className="text-sm text-gray-600">au</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
          />
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={exportCSV}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="outline" onClick={exportPDF}>
            <FileText className="h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-gray-400">Total encaissé</p>
            <p className="text-2xl font-bold text-green-600">{formatCurrency(total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-gray-400">Nombre de paiements</p>
            <p className="text-2xl font-bold text-gray-900">{paiements.filter((p) => p.statut === "recu").length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-gray-400">Montant moyen</p>
            <p className="text-2xl font-bold text-gray-900">
              {paiements.length > 0 ? formatCurrency(total / paiements.filter((p) => p.statut === "recu").length || 0) : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Paiements ({paiements.length})</CardTitle>
        </CardHeader>
        <Table>
          <TableHead>
            <TableRow>
              <TableTh>Date</TableTh>
              <TableTh>Client</TableTh>
              <TableTh>Véhicule</TableTh>
              <TableTh>Montant</TableTh>
              <TableTh>Mode</TableTh>
              <TableTh>Type</TableTh>
              <TableTh>Statut</TableTh>
              <TableTh>Note</TableTh>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableTd key={j}><div className="h-4 bg-gray-100 rounded animate-pulse" /></TableTd>
                    ))}
                  </TableRow>
                ))
              : paiements.map((p) => (
                  <TableRow key={p.id}>
                    <TableTd className="text-xs">{formatDateTime(p.date_paiement)}</TableTd>
                    <TableTd>
                      <div className="font-medium text-sm">{p.client_prenom} {p.client_nom}</div>
                    </TableTd>
                    <TableTd>
                      <div className="text-sm">{p.marque} {p.modele}</div>
                      <div className="text-xs font-mono text-gray-400">{p.immatriculation}</div>
                    </TableTd>
                    <TableTd className="font-medium">{formatCurrency(p.montant)}</TableTd>
                    <TableTd className="capitalize">{p.mode}</TableTd>
                    <TableTd className="capitalize">{p.type}</TableTd>
                    <TableTd>
                      <Badge variant={statutConfig[p.statut].variant}>
                        {statutConfig[p.statut].label}
                      </Badge>
                    </TableTd>
                    <TableTd className="text-xs text-gray-400">{p.note ?? "—"}</TableTd>
                  </TableRow>
                ))
            }
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
