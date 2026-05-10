"use client";

import { useState, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ScanLine, Upload, CheckCircle, AlertCircle, ArrowRight,
  ArrowLeft, User, Loader2, X, Camera
} from "lucide-react";
import type { Client } from "@/types/database";

const schema = z.object({
  nom: z.string().min(1, "Obligatoire"),
  prenom: z.string().min(1, "Obligatoire"),
  email: z.string().email("Email invalide").or(z.literal("")).optional(),
  telephone: z.string().optional(),
  adresse: z.string().optional(),
  date_naissance: z.string().optional(),
  numero_permis: z.string().optional(),
  date_expiration_permis: z.string().optional(),
  categorie: z.enum(["nouveau", "fidele", "etudiant"]),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

type Step = "upload" | "processing" | "review" | "success";

interface OcrResult {
  nom?: string;
  prenom?: string;
  date_naissance?: string;
  numero_permis?: string;
  date_expiration_permis?: string;
}

interface ScanPermisModalProps {
  onSuccess: (client: Client) => void;
  onClose: () => void;
}

export function ScanPermisModal({ onSuccess, onClose }: ScanPermisModalProps) {
  const [step, setStep] = useState<Step>("upload");
  const [preview, setPreview] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [extractedFields, setExtractedFields] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [createdClient, setCreatedClient] = useState<Client | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { categorie: "nouveau" },
  });

const processFile = useCallback(async (file: File) => {
    setStep("processing");
    setOcrError(null);

    // Aperçu immédiat
    setPreview(URL.createObjectURL(file));
    console.log("OCR: envoi fichier", file.name, file.type, file.size + "b");

    try {
      const form = new FormData();
      form.append("image", file, file.name || "permis.jpg");

      const res = await fetch("/api/ocr-permis", { method: "POST", body: form });
      if (!res.ok) throw new Error("Erreur serveur");

      const data: OcrResult & { _raw?: string } = await res.json();

      // Pré-remplir le formulaire avec les données extraites
      const filled: string[] = [];
      if (data.nom) { setValue("nom", data.nom); filled.push("Nom"); }
      if (data.prenom) { setValue("prenom", data.prenom); filled.push("Prénom"); }
      if (data.date_naissance) { setValue("date_naissance", data.date_naissance); filled.push("Date de naissance"); }
      if (data.numero_permis) { setValue("numero_permis", data.numero_permis); filled.push("N° permis"); }
      if (data.date_expiration_permis) { setValue("date_expiration_permis", data.date_expiration_permis); filled.push("Expiration"); }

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
      .from("clients")
      .insert({
        nom: data.nom,
        prenom: data.prenom,
        email: data.email || null,
        telephone: data.telephone || null,
        adresse: data.adresse || null,
        date_naissance: data.date_naissance || null,
        numero_permis: data.numero_permis || null,
        date_expiration_permis: data.date_expiration_permis || null,
        categorie: data.categorie,
        notes: data.notes || null,
      })
      .select()
      .single();

    if (created) {
      setCreatedClient(created as Client);
      setStep("success");
    }
    setSaving(false);
  };

  const handleRetry = () => {
    reset({ categorie: "nouveau" });
    setPreview(null);
    setOcrError(null);
    setStep("upload");
    if (fileRef.current) fileRef.current.value = "";
  };

  // ── Étape 1 : Upload ────────────────────────────────────────
  if (step === "upload") {
    return (
      <div className="p-6">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Zone de dépôt */}
        <div
          ref={dropRef}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => {
            if (fileRef.current) {
              fileRef.current.removeAttribute('capture');
              fileRef.current.click();
            }
          }}
          className="flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/50 p-12 cursor-pointer hover:bg-blue-50 hover:border-blue-300 transition-all"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100">
            <ScanLine className="h-8 w-8 text-blue-600" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-gray-800">Scanner le permis de conduire</p>
            <p className="text-sm text-gray-500 mt-1">
              Glissez une image ici, ou cliquez pour choisir un fichier
            </p>
            <p className="text-xs text-gray-400 mt-2">JPG, PNG, HEIC — Photo nette, bien éclairée</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 mt-2">
            <Button 
              type="button" 
              size="sm" 
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                if (fileRef.current) {
                  fileRef.current.removeAttribute('capture');
                  fileRef.current.click();
                }
              }}
            >
              <Upload className="h-4 w-4 mr-2" />
              Choisir une image
            </Button>
            <Button 
              type="button" 
              size="sm" 
              variant="primary"
              onClick={(e) => {
                e.stopPropagation();
                if (fileRef.current) {
                  fileRef.current.setAttribute('capture', 'environment');
                  fileRef.current.click();
                }
              }}
            >
              <Camera className="h-4 w-4 mr-2" />
              Prendre une photo
            </Button>
          </div>
        </div>

        {/* Conseils */}
        <div className="mt-4 rounded-xl bg-amber-50 border border-amber-100 p-4">
          <p className="text-xs font-semibold text-amber-700 mb-2">Pour une meilleure reconnaissance :</p>
          <ul className="text-xs text-amber-600 space-y-1 list-disc list-inside">
            <li>Photographier le permis sur fond sombre, bien à plat</li>
            <li>Éviter les reflets et les ombres</li>
            <li>Inclure les deux côtés si possible (recto avec les infos personnelles)</li>
            <li>Image nette, non floue</li>
          </ul>
        </div>

        <div className="flex justify-end mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
        </div>
      </div>
    );
  }

  // ── Étape 2 : Traitement ─────────────────────────────────────
  if (step === "processing") {
    return (
      <div className="p-12 flex flex-col items-center justify-center gap-6">
        {preview && (
          <div className="relative h-40 w-64 rounded-xl overflow-hidden border border-gray-200 shadow">
            <img src={preview} alt="Permis" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-blue-900/40 flex items-center justify-center">
              <div className="bg-white/90 rounded-xl px-4 py-3 flex items-center gap-3">
                <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                <span className="text-sm font-medium text-blue-800">Analyse en cours…</span>
              </div>
            </div>
          </div>
        )}
        <div className="text-center">
          <p className="font-semibold text-gray-800">Extraction des données</p>
          <p className="text-sm text-gray-500 mt-1">Google Vision analyse le permis…</p>
        </div>
      </div>
    );
  }

  // ── Étape 3 : Vérification ───────────────────────────────────
  if (step === "review") {
    return (
      <form onSubmit={handleSubmit(onSubmit)} className="p-6">
        {/* Header avec aperçu */}
        <div className="flex items-start gap-4 mb-6 p-4 bg-gray-50 rounded-xl">
          {preview && (
            <div className="relative h-20 w-32 rounded-lg overflow-hidden border border-gray-200 shrink-0">
              <img src={preview} alt="Permis scanné" className="w-full h-full object-cover" />
            </div>
          )}
          <div className="flex-1">
            {ocrError ? (
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-700 text-sm">Aucune donnée reconnue</p>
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
                  <p className="text-xs text-green-600 mt-0.5">
                    {extractedFields.join(" · ")}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Vérifiez et complétez les champs manquants</p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-700 text-sm">Extraction partielle</p>
                  <p className="text-xs text-amber-600 mt-0.5">Complétez les champs manuellement</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleRetry}
              className="mt-2 text-xs text-blue-600 hover:underline flex items-center gap-1"
            >
              <ArrowLeft className="h-3 w-3" />
              Rescanner
            </button>
          </div>
        </div>

        {/* Formulaire */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Prénom *" error={errors.prenom?.message} {...register("prenom")} />
            <Input label="Nom *" error={errors.nom?.message} {...register("nom")} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input label="Date de naissance" type="date" {...register("date_naissance")} />
            <Select
              label="Catégorie"
              {...register("categorie")}
              options={[
                { value: "nouveau", label: "Nouveau" },
                { value: "fidele", label: "Fidèle" },
                { value: "etudiant", label: "Étudiant" },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input label="N° Permis" {...register("numero_permis")} />
            <Input label="Expiration permis" type="date" {...register("date_expiration_permis")} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
            <Input label="Téléphone" type="tel" {...register("telephone")} />
          </div>

          <Input label="Adresse" {...register("adresse")} />
          <Textarea label="Notes" rows={2} {...register("notes")} />
        </div>

        <div className="flex justify-between items-center mt-6">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
            Annuler
          </Button>
          <Button type="submit" isLoading={saving}>
            <User className="h-4 w-4" />
            Créer le client
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    );
  }

  // ── Étape 4 : Succès ─────────────────────────────────────────
  if (step === "success" && createdClient) {
    return (
      <div className="p-10 flex flex-col items-center justify-center gap-5 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <CheckCircle className="h-9 w-9 text-green-600" />
        </div>
        <div>
          <p className="text-xl font-bold text-gray-900">
            {createdClient.prenom} {createdClient.nom}
          </p>
          <p className="text-sm text-gray-500 mt-1">Client créé avec succès</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleRetry}>
            <ScanLine className="h-4 w-4" />
            Scanner un autre permis
          </Button>
          <Button onClick={() => onSuccess(createdClient)}>
            Voir la fiche client
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
