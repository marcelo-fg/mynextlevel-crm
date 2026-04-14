"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { formatDate, formatKm } from "@/lib/utils";
import { Plus, Search, Car, AlertTriangle, ScanLine } from "lucide-react";
import type { Vehicule, StatutVehicule } from "@/types/database";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { VehiculeForm } from "./vehicule-form";
import { StatutVehiculeBadge } from "./statut-vehicule-badge";
import { ScanCarteGriseModal } from "./scan-carte-grise-modal";
import { differenceInDays, parseISO } from "date-fns";

const statutFilters: { value: StatutVehicule | "tous"; label: string }[] = [
  { value: "tous", label: "Tous" },
  { value: "disponible", label: "Disponibles" },
  { value: "loue", label: "En location" },
  { value: "entretien", label: "Entretien" },
  { value: "hors_service", label: "Hors service" },
];

export function VehiculesListWrapper() {
  const [vehicules, setVehicules] = useState<Vehicule[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatutVehicule | "tous">("tous");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("vehicules").select("*").order("marque");
    if (filter !== "tous") query = query.eq("statut", filter);
    if (search.trim()) {
      query = query.or(`immatriculation.ilike.%${search}%,marque.ilike.%${search}%,modele.ilike.%${search}%`);
    }
    const { data } = await query;
    setVehicules(data ?? []);
    setLoading(false);
  }, [filter, search]);

  useEffect(() => { load(); }, [load]);

  const today = new Date();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Immatriculation, marque..."
              className="w-64 rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <div className="flex rounded-lg border border-gray-200 overflow-hidden">
            {statutFilters.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === f.value
                    ? "bg-blue-600 text-white"
                    : "bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowScan(true)}>
            <ScanLine className="h-4 w-4" />
            Scanner carte grise
          </Button>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" />
            Saisie manuelle
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="overflow-hidden border-0 shadow-sm animate-pulse">
              <div className="h-48 bg-gray-100" />
              <div className="p-4 space-y-3">
                <div className="h-5 bg-gray-200 rounded w-2/3" />
                <div className="h-4 bg-gray-100 rounded w-1/3" />
                <div className="pt-3 border-t border-gray-50 flex justify-between">
                  <div className="h-4 bg-gray-100 rounded w-1/4" />
                  <div className="h-4 bg-gray-100 rounded w-1/4" />
                </div>
              </div>
            </Card>
          ))
        ) : vehicules.length === 0 ? (
          <div className="col-span-full py-16 text-center text-gray-400 bg-white rounded-xl border border-dashed border-gray-200">
            <Car className="h-10 w-10 mx-auto mb-3 text-gray-300" />
            <p>{search ? "Aucun véhicule ne correspond" : "Aucun véhicule enregistré"}</p>
          </div>
        ) : (
          vehicules.map((v) => {
            const ctAlert = v.prochain_ct && differenceInDays(parseISO(v.prochain_ct), today) <= 30;
            const revAlert = v.prochaine_revision_km && v.kilometrage_actuel >= v.prochaine_revision_km - 500;
            
            return (
              <Card 
                key={v.id} 
                className="overflow-hidden border-gray-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all cursor-pointer group flex flex-col"
                onClick={() => router.push(`/vehicules/${v.id}`)}
              >
                <div className="relative h-48 bg-[#0a0a0a] flex items-center justify-center overflow-hidden">
                  {v.photo_url ? (
                    <img 
                      src={v.photo_url} 
                      alt={`${v.marque} ${v.modele}`} 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  ) : (
                    <Car className="h-16 w-16 text-gray-700" />
                  )}
                  <div className="absolute top-3 right-3 shadow-lg">
                    <StatutVehiculeBadge statut={v.statut} />
                  </div>
                </div>
                
                <div className="p-4 flex-1 flex flex-col">
                  <div className="mb-2">
                    <h3 className="font-bold text-lg text-gray-900 group-hover:text-blue-600 transition-colors">
                      {v.marque} {v.modele}
                    </h3>
                    <p className="text-xs text-gray-500 font-medium">
                      {v.immatriculation} · {v.annee} {v.couleur ? `· ${v.couleur}` : ""}
                    </p>
                  </div>
                  
                  <div className="mt-auto pt-4 border-t border-gray-100 grid grid-cols-2 gap-y-3 gap-x-2 text-xs">
                    <div>
                      <p className="text-gray-400 mb-0.5">Kilométrage</p>
                      <p className="font-medium text-gray-700">{formatKm(v.kilometrage_actuel)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-0.5">Caution</p>
                      <p className="font-medium text-gray-700">{v.caution_montant > 0 ? `CHF ${v.caution_montant}` : "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-0.5">Prochain CT</p>
                      <span className={ctAlert ? "text-amber-600 font-bold flex items-center gap-1" : "font-medium text-gray-700"}>
                        {ctAlert && <AlertTriangle className="h-3 w-3" />}
                        {formatDate(v.prochain_ct)}
                      </span>
                    </div>
                    <div>
                      <p className="text-gray-400 mb-0.5">Révision</p>
                      <span className={revAlert ? "text-orange-600 font-bold flex items-center gap-1" : "font-medium text-gray-700"}>
                        {revAlert && <AlertTriangle className="h-3 w-3" />}
                        {formatKm(v.prochaine_revision_km)}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Modal isOpen={showForm} onClose={() => setShowForm(false)} title="Nouveau véhicule" size="lg">
        <VehiculeForm
          onSuccess={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)}
        />
      </Modal>

      <Modal isOpen={showScan} onClose={() => setShowScan(false)} title="Créer un véhicule par scan de carte grise" size="lg">
        <ScanCarteGriseModal
          onSuccess={(v) => { setShowScan(false); load(); router.push(`/vehicules/${v.id}`); }}
          onClose={() => setShowScan(false)}
        />
      </Modal>
    </div>
  );
}
