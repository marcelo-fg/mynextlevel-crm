"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import { Plus, Search, UserCheck, ScanLine } from "lucide-react";
import type { Client, CategorieClient } from "@/types/database";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { ClientForm } from "./client-form";
import { ScanPermisModal } from "./scan-permis-modal";

const categorieColors: Record<CategorieClient, "default" | "success" | "info"> = {
  nouveau:  "info",
  fidele:   "success",
  etudiant: "default",
};

const categorieLabels: Record<CategorieClient, string> = {
  nouveau:  "Nouveau",
  fidele:   "Fidèle",
  etudiant: "Étudiant",
};

export function ClientsListWrapper() {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("clients").select("*").order("nom");
    if (search.trim()) {
      query = query.or(
        `nom.ilike.%${search}%,prenom.ilike.%${search}%,numero_permis.ilike.%${search}%,email.ilike.%${search}%`
      );
    }
    const { data } = await query;
    setClients(data ?? []);
    setLoading(false);
  }, [search]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, permis, email..."
            className="w-80 rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowScan(true)}>
            <ScanLine className="h-4 w-4" />
            Scanner un permis
          </Button>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" />
            Nouveau client
          </Button>
        </div>
      </div>

      <Card>
        <Table>
          <TableHead>
            <TableRow>
              <TableTh>Client</TableTh>
              <TableTh>Téléphone</TableTh>
              <TableTh>N° Permis</TableTh>
              <TableTh>Expiration permis</TableTh>
              <TableTh>Catégorie</TableTh>
              <TableTh>Inscrit le</TableTh>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 6 }).map((_, j) => (
                    <TableTd key={j}><div className="h-4 bg-gray-100 rounded animate-pulse" /></TableTd>
                  ))}
                </TableRow>
              ))
            ) : clients.length === 0 ? (
              <TableRow>
                <TableTd className="text-center text-gray-400 py-12" colSpan={6}>
                  <UserCheck className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  {search ? "Aucun résultat pour cette recherche" : "Aucun client enregistré"}
                </TableTd>
              </TableRow>
            ) : (
              clients.map((c) => (
                <TableRow key={c.id} onClick={() => router.push(`/clients/${c.id}`)}>
                  <TableTd>
                    <div className="font-medium text-gray-900">
                      {c.prenom} {c.nom}
                    </div>
                    <div className="text-xs text-gray-400">{c.email ?? "—"}</div>
                  </TableTd>
                  <TableTd>{c.telephone ?? "—"}</TableTd>
                  <TableTd className="font-mono text-xs">{c.numero_permis ?? "—"}</TableTd>
                  <TableTd>
                    {c.date_expiration_permis ? (
                      <span className={new Date(c.date_expiration_permis) < new Date() ? "text-red-600 font-medium" : ""}>
                        {formatDate(c.date_expiration_permis)}
                      </span>
                    ) : "—"}
                  </TableTd>
                  <TableTd>
                    <Badge variant={categorieColors[c.categorie]}>
                      {categorieLabels[c.categorie]}
                    </Badge>
                  </TableTd>
                  <TableTd className="text-gray-400">{formatDate(c.created_at)}</TableTd>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={showForm} onClose={() => setShowForm(false)} title="Nouveau client" size="lg">
        <ClientForm
          onSuccess={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)}
        />
      </Modal>

      <Modal isOpen={showScan} onClose={() => setShowScan(false)} title="Créer un client par scan du permis" size="lg">
        <ScanPermisModal
          onSuccess={(client) => {
            setShowScan(false);
            load();
            router.push(`/clients/${client.id}`);
          }}
          onClose={() => setShowScan(false)}
        />
      </Modal>
    </div>
  );
}
