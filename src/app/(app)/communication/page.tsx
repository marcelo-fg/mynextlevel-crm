import { Suspense } from "react";
import { CommunicationWrapper } from "@/components/communication/communication-wrapper";
import { Topbar } from "@/components/layout/topbar";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Communication | MyNextLevel CRM",
};

export default async function CommunicationPage() {
  const supabase = await createServerSupabaseClient();
  
  const { data: canaux } = await supabase
    .from("parametres_canaux")
    .select("canal");

  const connectedAccounts = {
    email: canaux?.some(c => c.canal === 'email') || false,
    whatsapp: canaux?.some(c => c.canal === 'whatsapp') || false,
  };

  return (
    <>
      <Topbar title="Hub de Communication" />
      <div className="flex-1 p-6">
        <Suspense fallback={<div>Chargement...</div>}>
          <CommunicationWrapper initialAccounts={connectedAccounts} />
        </Suspense>
      </div>
    </>
  );
}
