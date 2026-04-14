import { Topbar } from "@/components/layout/topbar";
import { ReservationsWrapper } from "@/components/reservations/reservations-wrapper";

export default function ReservationsPage() {
  return (
    <>
      <Topbar title="Réservations" />
      <div className="flex-1 p-6">
        <ReservationsWrapper />
      </div>
    </>
  );
}
