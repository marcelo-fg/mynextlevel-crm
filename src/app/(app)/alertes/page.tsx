import { Topbar } from "@/components/layout/topbar";
import { AlertesWrapper } from "@/components/alertes/alertes-wrapper";

export default function AlertesPage() {
  return (
    <>
      <Topbar title="Alertes" />
      <div className="flex-1 p-6">
        <AlertesWrapper />
      </div>
    </>
  );
}
