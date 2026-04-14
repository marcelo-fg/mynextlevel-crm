import { Topbar } from "@/components/layout/topbar";
import { PaiementsPageWrapper } from "@/components/paiements/paiements-page-wrapper";

export default function PaiementsPage() {
  return (
    <>
      <Topbar title="Paiements" />
      <div className="flex-1 p-6">
        <PaiementsPageWrapper />
      </div>
    </>
  );
}
