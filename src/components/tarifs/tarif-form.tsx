"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useState } from "react";
import type { Tarif } from "@/types/database";

const schema = z.object({
  nom: z.string().min(1, "Obligatoire"),
  type: z.enum(["journalier", "weekend", "hebdo", "mensuel", "semestre"]),
  prix_base: z.coerce.number().min(0),
  remise_fidelite_pct: z.coerce.number().min(0).max(100),
});

type FormData = z.infer<typeof schema>;

interface TarifFormProps {
  tarif?: Tarif;
  onSuccess: () => void;
  onCancel: () => void;
}

export function TarifForm({ tarif, onSuccess, onCancel }: TarifFormProps) {
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: tarif
      ? { nom: tarif.nom, type: tarif.type, prix_base: tarif.prix_base, remise_fidelite_pct: tarif.remise_fidelite_pct }
      : { type: "journalier", prix_base: 0, remise_fidelite_pct: 0 },
  });

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    if (tarif) {
      await supabase.from("tarifs").update(data).eq("id", tarif.id);
    } else {
      await supabase.from("tarifs").insert(data);
    }
    setSaving(false);
    onSuccess();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
      <Input label="Nom *" error={errors.nom?.message} {...register("nom")} />
      <Select
        label="Type"
        {...register("type")}
        options={[
          { value: "journalier", label: "Journalier" },
          { value: "weekend", label: "Week-end" },
          { value: "hebdo", label: "Hebdomadaire" },
          { value: "mensuel", label: "Mensuel" },
          { value: "semestre", label: "Semestre" },
        ]}
      />
      <Input label="Prix de base (CHF)" type="number" step="0.01" error={errors.prix_base?.message} {...register("prix_base")} />
      <Input label="Remise fidélité (%)" type="number" step="0.1" {...register("remise_fidelite_pct")} />
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Annuler</Button>
        <Button type="submit" isLoading={saving}>{tarif ? "Enregistrer" : "Créer"}</Button>
      </div>
    </form>
  );
}
