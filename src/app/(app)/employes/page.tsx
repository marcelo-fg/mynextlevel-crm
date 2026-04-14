import { createServerSupabaseClient } from "@/lib/supabase/server";
import { EmployesList } from "@/components/employes/employes-list";

export const dynamic = "force-dynamic";

export default async function EmployesPage() {
  const supabase = await createServerSupabaseClient();

  const { data: employes } = await supabase
    .from("employes")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight">Mon Équipe</h2>
      </div>
      
      <div className="rounded-md border bg-white shadow-sm p-6">
        <p className="text-gray-500 mb-6">
          Ajoutez vos collaborateurs ici. Leurs signatures seront automatiquement ajoutées en bas des contrats de location lorsqu'ils les valident.
        </p>
        <EmployesList initialData={employes || []} />
      </div>
    </div>
  );
}
