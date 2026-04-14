import { Badge } from "@/components/ui/badge";
import type { StatutVehicule } from "@/types/database";

const config: Record<StatutVehicule, { label: string; variant: "success" | "default" | "warning" | "danger" }> = {
  disponible:   { label: "Disponible",    variant: "success" },
  loue:         { label: "En location",   variant: "default" },
  entretien:    { label: "Entretien",     variant: "warning" },
  hors_service: { label: "Hors service",  variant: "danger" },
};

export function StatutVehiculeBadge({ statut }: { statut: StatutVehicule }) {
  const { label, variant } = config[statut];
  return <Badge variant={variant}>{label}</Badge>;
}
