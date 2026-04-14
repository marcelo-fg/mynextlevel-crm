"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Plus, Calendar, List } from "lucide-react";
import type { ReservationAvecDetails, StatutReservation } from "@/types/database";
import { Modal } from "@/components/ui/modal";
import { ReservationForm } from "./reservation-form";
import { ReservationsList } from "./reservations-list";
import { PlanningCalendar } from "./planning-calendar";
import { useSearchParams } from "next/navigation";

const statutFilters: { value: StatutReservation | "actives" | "tous"; label: string }[] = [
  { value: "actives", label: "Actives" },
  { value: "tous", label: "Toutes" },
  { value: "en_attente", label: "En attente" },
  { value: "confirmee", label: "Confirmées" },
  { value: "en_cours", label: "En cours" },
  { value: "terminee", label: "Terminées" },
  { value: "annulee", label: "Annulées" },
];

export function ReservationsWrapper() {
  const [reservations, setReservations] = useState<ReservationAvecDetails[]>([]);
  const [filter, setFilter] = useState<StatutReservation | "actives" | "tous">("actives");
  const [view, setView] = useState<"liste" | "planning">("liste");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const supabase = createClient();
  const searchParams = useSearchParams();

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("reservations_avec_details")
      .select("*")
      .order("date_debut", { ascending: false });

    if (filter === "actives") {
      query = query.in("statut", ["en_attente", "confirmee", "en_cours"]);
    } else if (filter !== "tous") {
      query = query.eq("statut", filter);
    }

    const { data } = await query;
    setReservations((data ?? []) as ReservationAvecDetails[]);
    setLoading(false);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (searchParams.get("new") === "1") setShowForm(true);
  }, [searchParams]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          {/* Filtres statut */}
          <div className="flex rounded-lg border border-gray-200 overflow-hidden">
            {statutFilters.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === f.value ? "bg-blue-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          {/* Toggle vue */}
          <div className="flex rounded-lg border border-gray-200 overflow-hidden">
            <button
              onClick={() => setView("liste")}
              className={`px-3 py-1.5 transition-colors ${view === "liste" ? "bg-gray-100" : "bg-white hover:bg-gray-50"}`}
              title="Vue liste"
            >
              <List className="h-4 w-4 text-gray-600" />
            </button>
            <button
              onClick={() => setView("planning")}
              className={`px-3 py-1.5 transition-colors ${view === "planning" ? "bg-gray-100" : "bg-white hover:bg-gray-50"}`}
              title="Vue planning"
            >
              <Calendar className="h-4 w-4 text-gray-600" />
            </button>
          </div>
        </div>

        <Button onClick={() => setShowForm(true)}>
          <Plus className="h-4 w-4" />
          Nouvelle réservation
        </Button>
      </div>

      {view === "liste" ? (
        <ReservationsList reservations={reservations} loading={loading} onRefresh={load} />
      ) : (
        <PlanningCalendar reservations={reservations} loading={loading} />
      )}

      <Modal isOpen={showForm} onClose={() => setShowForm(false)} title="Nouvelle réservation" size="xl">
        <ReservationForm
          onSuccess={() => { setShowForm(false); load(); }}
          onCancel={() => setShowForm(false)}
        />
      </Modal>
    </div>
  );
}
