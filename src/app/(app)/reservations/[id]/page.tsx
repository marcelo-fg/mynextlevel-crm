import { Topbar } from "@/components/layout/topbar";
import { ReservationDetail } from "@/components/reservations/reservation-detail";

export default async function ReservationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <Topbar title="Réservation" />
      <div className="flex-1 p-6">
        <ReservationDetail id={id} />
      </div>
    </>
  );
}
