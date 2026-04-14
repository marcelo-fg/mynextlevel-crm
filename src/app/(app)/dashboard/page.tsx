import { Topbar } from "@/components/layout/topbar";
import { DashboardStats } from "@/components/dashboard/dashboard-stats";
import { DashboardToday } from "@/components/dashboard/dashboard-today";
import { DashboardAlerts } from "@/components/dashboard/dashboard-alerts";

export default function DashboardPage() {
  return (
    <>
      <Topbar title="Tableau de bord" />
      <div className="flex-1 p-6 space-y-6">
        <DashboardStats />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <DashboardToday />
          </div>
          <div>
            <DashboardAlerts />
          </div>
        </div>
      </div>
    </>
  );
}
