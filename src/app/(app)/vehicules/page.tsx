import { Topbar } from "@/components/layout/topbar";
import { VehiculesListWrapper } from "@/components/vehicules/vehicules-list-wrapper";

export default function VehiculesPage() {
  return (
    <>
      <Topbar title="Véhicules" />
      <div className="flex-1 p-6">
        <VehiculesListWrapper />
      </div>
    </>
  );
}
