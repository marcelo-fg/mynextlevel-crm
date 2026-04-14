"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { Plus, Pencil, Trash2 } from "lucide-react";
import type { Tarif, TypeTarif } from "@/types/database";
import { Modal } from "@/components/ui/modal";
import { TarifForm } from "./tarif-form";

const typeLabels: Record<TypeTarif, string> = {
  journalier: "Journalier",
  weekend: "Week-end",
  hebdo: "Hebdomadaire",
  mensuel: "Mensuel",
  semestre: "Semestre",
};

export function TarifsWrapper() {
  const [tarifs, setTarifs] = useState<Tarif[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editTarif, setEditTarif] = useState<Tarif | undefined>();
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("tarifs").select("*").order("prix_base");
    setTarifs(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const deleteTarif = async (id: string) => {
    if (!confirm("Supprimer ce tarif ?")) return;
    await supabase.from("tarifs").delete().eq("id", id);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => { setEditTarif(undefined); setShowForm(true); }}>
          <Plus className="h-4 w-4" />
          Nouveau tarif
        </Button>
      </div>

      <Card>
        <Table>
          <TableHead>
            <TableRow>
              <TableTh>Nom</TableTh>
              <TableTh>Type</TableTh>
              <TableTh>Prix de base</TableTh>
              <TableTh>Remise fidélité</TableTh>
              <TableTh>{""}</TableTh>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    {[1, 2, 3, 4, 5].map((j) => (
                      <TableTd key={j}><div className="h-4 bg-gray-100 rounded animate-pulse" /></TableTd>
                    ))}
                  </TableRow>
                ))
              : tarifs.map((t) => (
                  <TableRow key={t.id}>
                    <TableTd className="font-medium">{t.nom}</TableTd>
                    <TableTd><Badge variant="neutral">{typeLabels[t.type]}</Badge></TableTd>
                    <TableTd className="font-bold">{formatCurrency(t.prix_base)}</TableTd>
                    <TableTd>{t.remise_fidelite_pct > 0 ? `${t.remise_fidelite_pct}%` : "—"}</TableTd>
                    <TableTd>
                      <div className="flex items-center gap-2 justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setEditTarif(t); setShowForm(true); }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteTarif(t.id)}>
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      </div>
                    </TableTd>
                  </TableRow>
                ))
            }
          </TableBody>
        </Table>
      </Card>

      <Modal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        title={editTarif ? "Modifier le tarif" : "Nouveau tarif"}
        size="sm"
      >
        <TarifForm
          tarif={editTarif}
          onSuccess={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)}
        />
      </Modal>
    </div>
  );
}
