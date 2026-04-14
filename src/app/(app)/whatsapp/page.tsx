import { Topbar } from "@/components/layout/topbar";
import { WhatsappWrapper } from "@/components/whatsapp/whatsapp-wrapper";

export default function WhatsappPage() {
  return (
    <>
      <Topbar title="WhatsApp" />
      <div className="flex-1 p-6 overflow-hidden">
        <WhatsappWrapper />
      </div>
    </>
  );
}
