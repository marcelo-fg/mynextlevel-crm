"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReservationAvecDetails } from "@/types/database";
import { addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, format, isSameDay, parseISO, isWithinInterval, startOfDay, endOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import Link from "next/link";

const COLORS = [
  "bg-blue-200 text-blue-800",
  "bg-green-200 text-green-800",
  "bg-purple-200 text-purple-800",
  "bg-amber-200 text-amber-800",
  "bg-pink-200 text-pink-800",
  "bg-teal-200 text-teal-800",
  "bg-orange-200 text-orange-800",
];

interface Props {
  reservations: ReservationAvecDetails[];
  loading: boolean;
}

export function PlanningCalendar({ reservations, loading }: Props) {
  const [month, setMonth] = useState(new Date());

  const start = startOfMonth(month);
  const end = endOfMonth(month);
  const days = eachDayOfInterval({ start, end });

  // Grouper les réservations actives par véhicule
  const vehiculeMap = new Map<string, { immat: string; label: string; colorIdx: number }>();
  let colorIdx = 0;
  reservations.forEach((r) => {
    if (!vehiculeMap.has(r.vehicule_id)) {
      vehiculeMap.set(r.vehicule_id, {
        immat: r.immatriculation,
        label: `${r.marque} ${r.modele}`,
        colorIdx: colorIdx++ % COLORS.length,
      });
    }
  });

  const vehicules = Array.from(vehiculeMap.entries());

  const getResaForVehiculeAndDay = (vehiculeId: string, day: Date) =>
    reservations.filter((r) => {
      if (r.vehicule_id !== vehiculeId) return false;
      try {
        return isWithinInterval(day, {
          start: startOfDay(parseISO(r.date_debut)),
          end: endOfDay(parseISO(r.date_fin)),
        });
      } catch { return false; }
    });

  if (loading) {
    return <div className="h-64 bg-gray-100 rounded-xl animate-pulse" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Planning — {format(month, "MMMM yyyy", { locale: fr })}</CardTitle>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setMonth(subMonths(month, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setMonth(new Date())}>
            Aujourd&apos;hui
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0 overflow-x-auto">
        {vehicules.length === 0 ? (
          <p className="px-6 py-10 text-center text-gray-400 text-sm">Aucune réservation à afficher</p>
        ) : (
          <table className="min-w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="sticky left-0 z-10 bg-gray-50 border-r border-gray-200 px-4 py-2 text-left font-semibold text-gray-600 min-w-[160px]">
                  Véhicule
                </th>
                {days.map((day) => (
                  <th
                    key={day.toISOString()}
                    className={cn(
                      "px-1 py-2 text-center font-medium text-gray-500 min-w-[32px] border-r border-gray-100",
                      isSameDay(day, new Date()) && "bg-blue-50 text-blue-700 font-bold"
                    )}
                  >
                    <div>{format(day, "d")}</div>
                    <div className="text-gray-400 font-normal">{format(day, "E", { locale: fr }).slice(0, 2)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {vehicules.map(([vehiculeId, info]) => (
                <tr key={vehiculeId} className="hover:bg-gray-50/50">
                  <td className="sticky left-0 z-10 bg-white border-r border-gray-200 px-4 py-2">
                    <Link href={`/vehicules/${vehiculeId}`} className="hover:text-blue-600">
                      <div className="font-semibold text-gray-800">{info.label}</div>
                      <div className="text-gray-400 font-mono">{info.immat}</div>
                    </Link>
                  </td>
                  {days.map((day) => {
                    const resas = getResaForVehiculeAndDay(vehiculeId, day);
                    return (
                      <td
                        key={day.toISOString()}
                        className={cn(
                          "border-r border-gray-100 p-0.5 align-top",
                          isSameDay(day, new Date()) && "bg-blue-50/40"
                        )}
                      >
                        {resas.map((r) => (
                          <Link
                            key={r.id}
                            href={`/reservations/${r.id}`}
                            className={cn(
                              "block rounded px-1 py-0.5 mb-0.5 truncate max-w-[60px] font-medium",
                              COLORS[info.colorIdx]
                            )}
                            title={`${r.client_prenom} ${r.client_nom}`}
                          >
                            {r.client_nom}
                          </Link>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
