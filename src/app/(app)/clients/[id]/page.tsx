import { Topbar } from "@/components/layout/topbar";
import { ClientDetail } from "@/components/clients/client-detail";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <Topbar title="Fiche client" />
      <div className="flex-1 p-6">
        <ClientDetail id={id} />
      </div>
    </>
  );
}
