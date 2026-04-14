import { Topbar } from "@/components/layout/topbar";
import { ClientsListWrapper } from "@/components/clients/clients-list-wrapper";

export default function ClientsPage() {
  return (
    <>
      <Topbar title="Clients" />
      <div className="flex-1 p-6">
        <ClientsListWrapper />
      </div>
    </>
  );
}
