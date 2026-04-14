"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatCurrency } from "@/lib/utils";
import { ArrowUpRight, ArrowDownLeft } from "lucide-react";
import type { ReservationAvecDetails } from "@/types/database";
import Link from "next/link";

export function DashboardToday() {
  const [departures, setDepartures] = useState<ReservationAvecDetails[]>([]);
  const [returns, setReturns] = useState<ReservationAvecDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const today = new Date();
      const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
      const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).toISOString();

      const [dep, ret] = await Promise.all([
        supabase
          .from("reservations_avec_details")
          .select("*")
          .gte("date_debut", start)
          .lt("date_debut", end)
          .in("statut", ["confirmee", "en_cours"])
          .order("date_debut"),
        supabase
          .from("reservations_avec_details")
          .select("*")
          .gte("date_fin", start)
          .lt("date_fin", end)
          .eq("statut", "en_cours")
          .order("date_fin"),
      ]);

      setDepartures((dep.data ?? []) as ReservationAvecDetails[]);
      setReturns((ret.data ?? []) as ReservationAvecDetails[]);
      setLoading(false);
    }
    load();
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mouvements du jour</CardTitle>
        <span className="text-sm text-gray-400">
          {new Date().toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" })}
        </span>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : departures.length === 0 && returns.length === 0 ? (
          <p className="px-6 py-8 text-center text-gray-400 text-sm">Aucun mouvement prévu aujourd&apos;hui</p>
        ) : (
          <div>
            {departures.length > 0 && (
              <div>
                <div className="flex items-center gap-2 px-6 py-2 bg-green-50 border-b border-gray-100">
                  <ArrowUpRight className="h-4 w-4 text-green-600" />
                  <span className="text-xs font-semibold text-green-700 uppercase tracking-wide">
                    Départs ({departures.length})
                  </span>
                </div>
                <ul className="divide-y divide-gray-50">
                  {departures.map((r) => (
                    <ReservationRow key={r.id} r={r} type="depart" />
                  ))}
                </ul>
              </div>
            )}
            {returns.length > 0 && (
              <div>
                <div className="flex items-center gap-2 px-6 py-2 bg-blue-50 border-b border-gray-100">
                  <ArrowDownLeft className="h-4 w-4 text-blue-600" />
                  <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                    Retours ({returns.length})
                  </span>
                </div>
                <ul className="divide-y divide-gray-50">
                  {returns.map((r) => (
                    <ReservationRow key={r.id} r={r} type="retour" />
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ReservationRow({ r, type }: { r: ReservationAvecDetails; type: "depart" | "retour" }) {
  return (
    <li>
      <Link
        href={`/reservations/${r.id}`}
        className="flex items-center justify-between px-6 py-3 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-4">
          <div>
            <p className="font-medium text-gray-900 text-sm">
              {r.client_prenom} {r.client_nom}
            </p>
            <p className="text-xs text-gray-400">
              {r.marque} {r.modele} · {r.immatriculation}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-right">
          <div>
            <p className="text-xs text-gray-500">
              {formatDateTime(type === "depart" ? r.date_debut : r.date_fin)}
            </p>
            {r.solde_restant > 0 && (
              <p className="text-xs font-medium text-red-600">
                Solde : {formatCurrency(r.solde_restant)}
              </p>
            )}
          </div>
          <Badge variant={r.statut === "en_cours" ? "success" : "info"}>
            {r.statut === "en_cours" ? "En cours" : "Confirmée"}
          </Badge>
        </div>
      </Link>
    </li>
  );
}
