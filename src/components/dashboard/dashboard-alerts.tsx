"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { AlertTriangle, Calendar, Gauge, Clock } from "lucide-react";
import { formatDate, formatKm } from "@/lib/utils";
import type { Vehicule, ReservationAvecDetails } from "@/types/database";
import Link from "next/link";
import { differenceInDays, parseISO } from "date-fns";

interface AlertData {
  ctExpiring: Vehicule[];
  revisionDue: Vehicule[];
  endingSoon: ReservationAvecDetails[];
}

export function DashboardAlerts() {
  const [data, setData] = useState<AlertData | null>(null);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const today = new Date().toISOString().split("T")[0];
      const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

      const [ct, rev, ends] = await Promise.all([
        supabase
          .from("vehicules")
          .select("*")
          .not("prochain_ct", "is", null)
          .lte("prochain_ct", in30Days)
          .gte("prochain_ct", today)
          .neq("statut", "hors_service")
          .order("prochain_ct"),
        supabase
          .from("vehicules")
          .select("*")
          .not("prochaine_revision_km", "is", null)
          .filter("kilometrage_actuel", "gte", "0")
          .neq("statut", "hors_service"),
        supabase
          .from("reservations_avec_details")
          .select("*")
          .eq("statut", "en_cours")
          .lte("date_fin", in14Days)
          .gte("date_fin", new Date().toISOString())
          .order("date_fin"),
      ]);

      const revDue = (rev.data ?? []).filter(
        (v) => v.prochaine_revision_km != null && v.kilometrage_actuel >= v.prochaine_revision_km - 500
      );

      setData({
        ctExpiring: ct.data ?? [],
        revisionDue: revDue,
        endingSoon: (ends.data ?? []) as ReservationAvecDetails[],
      });
    }
    load();
  }, []);

  const totalAlerts = data ? data.ctExpiring.length + data.revisionDue.length + data.endingSoon.length : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Alertes</CardTitle>
        {totalAlerts > 0 && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-100 text-xs font-bold text-red-600">
            {totalAlerts}
          </span>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {!data ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-gray-100 rounded animate-pulse" />)}
          </div>
        ) : totalAlerts === 0 ? (
          <p className="px-6 py-8 text-center text-gray-400 text-sm">Aucune alerte</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {data.ctExpiring.map((v) => (
              <AlertItem
                key={v.id}
                href={`/vehicules/${v.id}`}
                icon={<Calendar className="h-4 w-4 text-amber-500" />}
                title={`CT — ${v.marque} ${v.modele}`}
                subtitle={`Expire le ${formatDate(v.prochain_ct)} (${differenceInDays(parseISO(v.prochain_ct!), new Date())} j)`}
                severity="warning"
              />
            ))}
            {data.revisionDue.map((v) => (
              <AlertItem
                key={v.id}
                href={`/vehicules/${v.id}`}
                icon={<Gauge className="h-4 w-4 text-orange-500" />}
                title={`Révision — ${v.marque} ${v.modele}`}
                subtitle={`${formatKm(v.kilometrage_actuel)} / ${formatKm(v.prochaine_revision_km)}`}
                severity="warning"
              />
            ))}
            {data.endingSoon.map((r) => (
              <AlertItem
                key={r.id}
                href={`/reservations/${r.id}`}
                icon={<Clock className="h-4 w-4 text-blue-500" />}
                title={`Fin de loc — ${r.client_prenom} ${r.client_nom}`}
                subtitle={`${r.marque} ${r.modele} · ${formatDate(r.date_fin)}`}
                severity="info"
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function AlertItem({
  href,
  icon,
  title,
  subtitle,
  severity,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  severity: "warning" | "info" | "danger";
}) {
  const bg = severity === "warning" ? "hover:bg-amber-50" : severity === "danger" ? "hover:bg-red-50" : "hover:bg-blue-50";
  return (
    <li>
      <Link href={href} className={`flex items-start gap-3 px-4 py-3 transition-colors ${bg}`}>
        <div className="mt-0.5">{icon}</div>
        <div>
          <p className="text-sm font-medium text-gray-800">{title}</p>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <AlertTriangle className="ml-auto h-3.5 w-3.5 shrink-0 text-amber-400" />
      </Link>
    </li>
  );
}
