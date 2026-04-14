"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { StatCard } from "@/components/ui/stat-card";
import { Car, CheckCircle, Wrench, Users, CreditCard, MessageSquare } from "lucide-react";

interface Stats {
  disponibles: number;
  loues: number;
  entretien: number;
  totalClients: number;
  paiementsEnAttente: number;
  notificationsEnAttente: number;
}

export function DashboardStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const [vRes, cRes, pRes, nRes, waRes] = await Promise.all([
        supabase.from("vehicules").select("statut"),
        supabase.from("clients").select("id", { count: "exact", head: true }),
        supabase
          .from("reservations_avec_details")
          .select("solde_restant")
          .in("statut", ["en_cours", "confirmee"])
          .gt("solde_restant", 0),
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("statut", "en_attente"),
        supabase
          .from("conversations_whatsapp")
          .select("id", { count: "exact", head: true })
          .eq("statut", "transfere_humain"),
      ]);

      const veh = vRes.data ?? [];
      const notificationsCount = (nRes.count ?? 0) + (waRes.count ?? 0);

      setStats({
        disponibles: veh.filter((v) => v.statut === "disponible").length,
        loues: veh.filter((v) => v.statut === "loue").length,
        entretien: veh.filter((v) => v.statut === "entretien" || v.statut === "hors_service").length,
        totalClients: cRes.count ?? 0,
        paiementsEnAttente: pRes.data?.length ?? 0,
        notificationsEnAttente: notificationsCount,
      });
    }
    load();
  }, []);

  if (!stats) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-gray-100 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
      <StatCard title="Disponibles" value={stats.disponibles} icon={CheckCircle} color="green" subtitle="véhicules prêts" />
      <StatCard title="En location" value={stats.loues} icon={Car} color="blue" subtitle="véhicules loués" />
      <StatCard title="Entretien" value={stats.entretien} icon={Wrench} color="amber" subtitle="hors service" />
      <StatCard title="Clients" value={stats.totalClients} icon={Users} color="purple" subtitle="enregistrés" />
      <StatCard title="Soldes à encaisser" value={stats.paiementsEnAttente} icon={CreditCard} color="red" subtitle="réservations" />
      <StatCard title="Notifications" value={stats.notificationsEnAttente} icon={MessageSquare} color="amber" subtitle="en attente" />
    </div>
  );
}
