"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useState } from "react";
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

interface VehiculeFormProps {
  vehicule?: Vehicule;
  onSuccess: (v: Vehicule) => void;
  onCancel: () => void;
}

export function VehiculeForm({ vehicule, onSuccess, onCancel }: VehiculeFormProps) {
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: vehicule
      ? {
          immatriculation: vehicule.immatriculation,
          marque: vehicule.marque,
          modele: vehicule.modele,
          annee: vehicule.annee ?? undefined,
          couleur: vehicule.couleur ?? "",
          kilometrage_actuel: vehicule.kilometrage_actuel,
          statut: vehicule.statut,
          prochain_ct: vehicule.prochain_ct ?? "",
          prochaine_revision_km: vehicule.prochaine_revision_km ?? undefined,
          caution_montant: vehicule.caution_montant,
        }
      : { statut: "disponible", kilometrage_actuel: 0, caution_montant: 0 },
  });

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const payload = {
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
    };

    if (vehicule) {
      const { data: updated } = await supabase
        .from("vehicules").update(payload).eq("id", vehicule.id).select().single();
      if (updated) onSuccess(updated);
    } else {
      const { data: created } = await supabase
        .from("vehicules").insert({ ...payload, photo_url: null }).select().single();
      if (created) onSuccess(created);
    }
    setSaving(false);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <Input label="Immatriculation *" error={errors.immatriculation?.message} {...register("immatriculation")} className="uppercase" />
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
        <Input label="Kilométrage actuel" type="number" error={errors.kilometrage_actuel?.message} {...register("kilometrage_actuel")} />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Input label="Prochain CT" type="date" {...register("prochain_ct")} />
        <Input label="Révision à (km)" type="number" {...register("prochaine_revision_km")} />
        <Input label="Montant caution (CHF)" type="number" step="0.01" {...register("caution_montant")} />
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Annuler</Button>
        <Button type="submit" isLoading={saving}>
          {vehicule ? "Enregistrer" : "Créer le véhicule"}
        </Button>
      </div>
    </form>
  );
}
