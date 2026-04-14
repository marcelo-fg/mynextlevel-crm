import { Badge } from "@/components/ui/badge";
import type { StatutReservation } from "@/types/database";

const config: Record<StatutReservation, { label: string; variant: "neutral" | "info" | "success" | "warning" | "danger" }> = {
  en_attente: { label: "En attente",  variant: "neutral" },
  confirmee:  { label: "Confirmée",   variant: "info" },
  en_cours:   { label: "En cours",    variant: "success" },
  terminee:   { label: "Terminée",    variant: "warning" },
  annulee:    { label: "Annulée",     variant: "danger" },
};

export function StatutBadge({ statut }: { statut: StatutReservation }) {
  const { label, variant } = config[statut];
  return <Badge variant={variant}>{label}</Badge>;
}
