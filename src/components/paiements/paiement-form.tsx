"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";

const schema = z.object({
  montant: z.coerce.number().min(0.01, "Montant requis"),
  mode: z.enum(["especes", "carte", "virement", "twint"]),
  type: z.enum(["acompte", "solde", "caution"]),
  date_paiement: z.string().min(1),
  note: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface PaiementFormProps {
  reservationId: string;
  soldeRestant?: number;
  onSuccess: () => void;
  onCancel: () => void;
}

export function PaiementForm({ reservationId, soldeRestant, onSuccess, onCancel }: PaiementFormProps) {
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      montant: soldeRestant ?? 0,
      mode: "especes",
      type: "solde",
      date_paiement: new Date().toISOString().slice(0, 16),
    },
  });

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    await supabase.from("paiements").insert({
      reservation_id: reservationId,
      montant: data.montant,
      mode: data.mode,
      type: data.type,
      statut: "recu",
      date_paiement: new Date(data.date_paiement).toISOString(),
      note: data.note || null,
    });
    setSaving(false);
    onSuccess();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Montant (CHF) *"
          type="number"
          step="0.01"
          error={errors.montant?.message}
          {...register("montant")}
        />
        <Input
          label="Date du paiement"
          type="datetime-local"
          {...register("date_paiement")}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Select
          label="Mode de paiement"
          {...register("mode")}
          options={[
            { value: "especes", label: "Espèces" },
            { value: "carte", label: "Carte bancaire" },
            { value: "virement", label: "Virement" },
            { value: "twint", label: "Twint" },
          ]}
        />
        <Select
          label="Type"
          {...register("type")}
          options={[
            { value: "acompte", label: "Acompte" },
            { value: "solde", label: "Solde" },
            { value: "caution", label: "Caution" },
          ]}
        />
      </div>
      <Textarea label="Note" rows={2} {...register("note")} />
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Annuler</Button>
        <Button type="submit" isLoading={saving}>Enregistrer</Button>
      </div>
    </form>
  );
}
