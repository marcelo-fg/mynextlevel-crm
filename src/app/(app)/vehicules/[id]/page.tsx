import { Topbar } from "@/components/layout/topbar";
import { VehiculeDetail } from "@/components/vehicules/vehicule-detail";

export default async function VehiculeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <Topbar title="Fiche véhicule" />
      <div className="flex-1 p-6">
        <VehiculeDetail id={id} />
      </div>
    </>
  );
}
