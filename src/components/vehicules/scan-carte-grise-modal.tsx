"use client";

import { useState, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  ScanLine, Upload, CheckCircle, AlertCircle,
  ArrowRight, ArrowLeft, Car, Loader2, X,
} from "lucide-react";
import type { Vehicule } from "@/types/database";

const schema = z.object({
  immatriculation: z.string().min(1, "Obligatoire"),
  marque: z.string().min(1, "Obligatoire"),
  modele: z.string().min(1, "Obligatoire"),
  annee: z.coerce.number().min(1900).max(2100).optional(),
  couleur: z.string().optional(),
  kilometrage_actuel: z.coerce.number().min(0),
  statut: z.enum(["disponible", "loue", "entretien", "hors_service"]),
  prochain_ct: z.string().optional(),
  prochaine_revision_km: z.coerce.number().optional(),
  caution_montant: z.coerce.number().min(0),
});

type FormData = z.infer<typeof schema>;
type Step = "upload" | "processing" | "review" | "success";

interface OcrResult {
  immatriculation?: string;
  marque?: string;
  modele?: string;
  annee?: string;
  couleur?: string;
  numero_chassis?: string;
  cylindree?: string;
  puissance_kw?: string;
}

interface ScanCarteGriseModalProps {
  onSuccess: (vehicule: Vehicule) => void;
  onClose: () => void;
}

export function ScanCarteGriseModal({ onSuccess, onClose }: ScanCarteGriseModalProps) {
  const [step, setStep] = useState<Step>("upload");
  const [preview, setPreview] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [extractedFields, setExtractedFields] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [createdVehicule, setCreatedVehicule] = useState<Vehicule | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { statut: "disponible", kilometrage_actuel: 0, caution_montant: 0 },
  });

  const processFile = useCallback(async (file: File) => {
    setStep("processing");
    setOcrError(null);
    setPreview(URL.createObjectURL(file));

    try {
      const form = new FormData();
      form.append("image", file, file.name || "carte-grise.jpg");

      const res = await fetch("/api/ocr-carte-grise", { method: "POST", body: form });
      if (!res.ok) throw new Error("Erreur serveur");

      const data: OcrResult & { error?: string } = await res.json();

      if (data.error) {
        setOcrError(data.error);
        setStep("review");
        return;
      }

      const filled: string[] = [];
      if (data.immatriculation) { setValue("immatriculation", data.immatriculation); filled.push("Immatriculation"); }
      if (data.marque) { setValue("marque", data.marque); filled.push("Marque"); }
      if (data.modele) { setValue("modele", data.modele); filled.push("Modèle"); }
      if (data.annee) { setValue("annee", parseInt(data.annee)); filled.push("Année"); }
      if (data.couleur) { setValue("couleur", data.couleur); filled.push("Couleur"); }

      setExtractedFields(filled);

      if (filled.length === 0) {
        setOcrError("Aucune donnée reconnue. Vérifiez la qualité de l'image et remplissez manuellement.");
      }

      setStep("review");
    } catch {
      setOcrError("Impossible de contacter le service OCR. Vérifiez votre connexion.");
      setStep("review");
    }
  }, [setValue]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) processFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const { data: created } = await supabase
      .from("vehicules")
      .insert({
        immatriculation: data.immatriculation.toUpperCase(),
        marque: data.marque,
        modele: data.modele,
        annee: data.annee ?? null,
        couleur: data.couleur || null,
        kilometrage_actuel: data.kilometrage_actuel,
        statut: data.statut,
        prochain_ct: data.prochain_ct || null,
        prochaine_revision_km: data.prochaine_revision_km ?? null,
        caution_montant: data.caution_montant,
        photo_url: null,
      })
      .select()
      .single();

    if (created) {
      setCreatedVehicule(created as Vehicule);
      setStep("success");
    }
    setSaving(false);
  };

  const handleRetry = () => {
    reset({ statut: "disponible", kilometrage_actuel: 0, caution_montant: 0 });
    setPreview(null);
    setOcrError(null);
    setStep("upload");
    if (fileRef.current) fileRef.current.value = "";
  };

  // ── Étape 1 : Upload ─────────────────────────────────────────
  if (step === "upload") {
    return (
      <div className="p-6">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => fileRef.current?.click()}
          className="flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 p-12 cursor-pointer hover:bg-indigo-50 hover:border-indigo-300 transition-all"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100">
            <ScanLine className="h-8 w-8 text-indigo-600" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-gray-800">Scanner la carte grise</p>
            <p className="text-sm text-gray-500 mt-1">
              Glissez une image ici, ou cliquez pour choisir un fichier
            </p>
            <p className="text-xs text-gray-400 mt-2">JPG, PNG, HEIC — Photo nette, bien éclairée</p>
          </div>
          <Button type="button" size="sm" variant="outline">
            <Upload className="h-4 w-4" />
            Choisir une image
          </Button>
        </div>

        <div className="mt-4 rounded-xl bg-amber-50 border border-amber-100 p-4">
          <p className="text-xs font-semibold text-amber-700 mb-2">Pour une meilleure reconnaissance :</p>
          <ul className="text-xs text-amber-600 space-y-1 list-disc list-inside">
            <li>Photographier la page 3 de la carte grise (champs véhicule)</li>
            <li>Image nette, bien éclairée, sans reflets</li>
            <li>Carte à plat sur fond sombre</li>
            <li>Inclure les deux pages pour plus de données</li>
          </ul>
        </div>

        <div className="flex justify-end mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
        </div>
      </div>
    );
  }

  // ── Étape 2 : Traitement ──────────────────────────────────────
  if (step === "processing") {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-6">
        {preview && (
          <div className="relative h-40 w-64 rounded-xl overflow-hidden border border-gray-200 shadow">
            <img src={preview} alt="Carte grise" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-indigo-900/40 flex items-center justify-center">
              <div className="bg-white/90 rounded-xl px-4 py-3 flex items-center gap-3">
                <Loader2 className="h-5 w-5 text-indigo-600 animate-spin" />
                <span className="text-sm font-medium text-indigo-800">Analyse en cours…</span>
              </div>
            </div>
          </div>
        )}
        <div className="text-center">
          <p className="font-semibold text-gray-800">Extraction des données</p>
          <p className="text-sm text-gray-500 mt-1">Google Vision analyse la carte grise…</p>
        </div>
      </div>
    );
  }

  // ── Étape 3 : Vérification ────────────────────────────────────
  if (step === "review") {
    return (
      <form onSubmit={handleSubmit(onSubmit)} className="p-6">
        {/* Header */}
        <div className="flex items-start gap-4 mb-6 p-4 bg-gray-50 rounded-xl">
          {preview && (
            <div className="relative h-20 w-32 rounded-lg overflow-hidden border border-gray-200 shrink-0">
              <img src={preview} alt="Carte grise scannée" className="w-full h-full object-cover" />
            </div>
          )}
          <div className="flex-1">
            {ocrError ? (
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-700 text-sm">Extraction partielle</p>
                  <p className="text-xs text-amber-600 mt-0.5">{ocrError}</p>
                </div>
              </div>
            ) : extractedFields.length > 0 ? (
              <div className="flex items-start gap-2">
                <CheckCircle className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-green-700 text-sm">
                    {extractedFields.length} champ{extractedFields.length > 1 ? "s" : ""} extrait{extractedFields.length > 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-green-600 mt-0.5">{extractedFields.join(" · ")}</p>
                  <p className="text-xs text-gray-400 mt-1">Vérifiez et complétez les champs manquants</p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-700 text-sm">Aucune donnée reconnue</p>
                  <p className="text-xs text-amber-600 mt-0.5">Complétez les champs manuellement</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleRetry}
              className="mt-2 text-xs text-indigo-600 hover:underline flex items-center gap-1"
            >
              <ArrowLeft className="h-3 w-3" />
              Rescanner
            </button>
          </div>
        </div>

        {/* Formulaire */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Immatriculation *"
              error={errors.immatriculation?.message}
              {...register("immatriculation")}
              className="uppercase"
            />
            <Select
              label="Statut"
              {...register("statut")}
              options={[
                { value: "disponible", label: "Disponible" },
                { value: "loue", label: "En location" },
                { value: "entretien", label: "Entretien" },
                { value: "hors_service", label: "Hors service" },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input label="Marque *" error={errors.marque?.message} {...register("marque")} />
            <Input label="Modèle *" error={errors.modele?.message} {...register("modele")} />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Input label="Année" type="number" {...register("annee")} />
            <Input label="Couleur" {...register("couleur")} />
            <Input label="Kilométrage" type="number" {...register("kilometrage_actuel")} />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <Input label="Prochain CT" type="date" {...register("prochain_ct")} />
            <Input label="Révision à (km)" type="number" {...register("prochaine_revision_km")} />
            <Input label="Caution (CHF)" type="number" step="0.01" {...register("caution_montant")} />
          </div>
        </div>

        <div className="flex justify-between items-center mt-6">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
            Annuler
          </Button>
          <Button type="submit" isLoading={saving}>
            <Car className="h-4 w-4" />
            Créer le véhicule
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    );
  }

  // ── Étape 4 : Succès ──────────────────────────────────────────
  if (step === "success" && createdVehicule) {
    return (
      <div className="p-10 flex flex-col items-center justify-center gap-5 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle className="h-9 w-9 text-green-600" />
        </div>
        <div>
          <p className="text-xl font-bold text-gray-900">
            {createdVehicule.marque} {createdVehicule.modele}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {createdVehicule.immatriculation} · Véhicule créé avec succès
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleRetry}>
            <ScanLine className="h-4 w-4" />
            Scanner un autre
          </Button>
          <Button onClick={() => onSuccess(createdVehicule)}>
            Voir la fiche
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
