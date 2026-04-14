"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { createClient } from "@/lib/supabase/client";
import { Employe } from "@/types/database";
import { SignaturePad } from "@/components/reservations/signature-pad";

interface EmployesListProps {
  initialData: Employe[];
}

export function EmployesList({ initialData }: EmployesListProps) {
  const [employes, setEmployes] = useState<Employe[]>(initialData);
  const [isOpen, setIsOpen] = useState(false);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [step, setStep] = useState<"infos" | "signature">("infos");
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleNext = () => {
    if (!nom.trim() || !prenom.trim()) {
      alert("Veuillez remplir le nom et le prénom.");
      return;
    }
    setStep("signature");
  };

  const handleSignAndSave = async (dataUrl: string) => {
    setLoading(true);
    try {
      // Create a dummy UUID for storage path
      const tempId = Date.now().toString(36) + Math.random().toString(36).substring(2);
      const storagePath = `employes/${tempId}_${Date.now()}.png`;

      // Upload base64 signature
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("signatures_employes")
        .upload(storagePath, blob, { contentType: "image/png" });

      if (uploadError) throw new Error("Erreur upload: " + uploadError.message);

      const { data: signedData } = await supabase.storage
        .from("signatures_employes")
        .createSignedUrl(storagePath, 365 * 24 * 3600);

      const signature_url = signedData?.signedUrl ?? storagePath;

      // Insert employee
      const { data: newEmploye, error: insertError } = await supabase
        .from("employes")
        .insert({ nom, prenom, signature_url })
        .select()
        .single();

      if (insertError) throw new Error("Erreur BD: " + insertError.message);

      setEmployes([newEmploye, ...employes]);
      alert("Collaborateur ajouté avec succès !");
      setIsOpen(false);
      
      // Reset state
      setNom("");
      setPrenom("");
      setStep("infos");
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="flex justify-end mb-4">
        <Button onClick={() => setIsOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Ajouter un collaborateur
        </Button>
        <Modal 
          isOpen={isOpen} 
          onClose={() => { setIsOpen(false); setStep("infos"); }} 
          title="Nouveau collaborateur" 
          size="md"
        >
          {step === "infos" ? (
            <div className="grid gap-4 py-4 px-6 mb-4">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold">Prénom</label>
                <Input value={prenom} onChange={(e) => setPrenom(e.target.value)} placeholder="Jean" />
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold">Nom</label>
                <Input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Dupont" />
              </div>
              <Button className="mt-4" onClick={handleNext}>Continuer vers signature</Button>
            </div>
          ) : (
            <div className="relative">
              {loading && <div className="absolute inset-0 z-10 bg-white/50 flex items-center justify-center">Création...</div>}
              <SignaturePad 
                title={`Signature de ${prenom}`} 
                subtitle="Dessinez la signature officielle"
                onSign={handleSignAndSave} 
                onCancel={() => setIsOpen(false)} 
              />
            </div>
          )}
        </Modal>
      </div>

      {employes.length === 0 ? (
        <div className="text-center py-10 border border-dashed rounded-lg bg-gray-50">
          <p className="text-gray-500">Aucun collaborateur enregistré pour l'instant.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mt-6">
          {employes.map(emp => (
            <div key={emp.id} className="border rounded-xl p-5 shadow-sm bg-white flex flex-col items-center text-center">
              <div className="h-12 w-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-lg mb-3">
                {emp.prenom[0]}{emp.nom[0]}
              </div>
              <h3 className="font-semibold text-gray-900">{emp.prenom} {emp.nom}</h3>
              <p className="text-xs text-gray-400 mb-4">Ajouté le {new Date(emp.created_at).toLocaleDateString()}</p>
              
              <div className="border border-dashed bg-gray-50 w-full rounded p-2 pt-4 relative">
                <div className="absolute top-1 left-2 text-[10px] uppercase font-bold text-gray-400">Signature</div>
                {emp.signature_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={emp.signature_url} alt="Signature" className="h-12 object-contain mx-auto" />
                ) : (
                  <span className="text-gray-400 text-sm h-12 flex items-center justify-center">Aucune</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
