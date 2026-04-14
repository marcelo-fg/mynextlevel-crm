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
import type { Client } from "@/types/database";
import { OcrPermisButton } from "./ocr-permis-button";

const schema = z.object({
  nom: z.string().min(1, "Obligatoire"),
  prenom: z.string().min(1, "Obligatoire"),
  email: z.string().email("Email invalide").or(z.literal("")),
  telephone: z.string().optional(),
  adresse: z.string().optional(),
  date_naissance: z.string().optional(),
  numero_permis: z.string().optional(),
  date_expiration_permis: z.string().optional(),
  categorie: z.enum(["nouveau", "fidele", "etudiant"]),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface ClientFormProps {
  client?: Client;
  onSuccess: (client: Client) => void;
  onCancel: () => void;
}

export function ClientForm({ client, onSuccess, onCancel }: ClientFormProps) {
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: client
      ? {
          nom: client.nom,
          prenom: client.prenom,
          email: client.email ?? "",
          telephone: client.telephone ?? "",
          adresse: client.adresse ?? "",
          date_naissance: client.date_naissance ?? "",
          numero_permis: client.numero_permis ?? "",
          date_expiration_permis: client.date_expiration_permis ?? "",
          categorie: client.categorie,
          notes: client.notes ?? "",
        }
      : { categorie: "nouveau" },
  });

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const payload = {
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
    };

    if (client) {
      const { data: updated } = await supabase
        .from("clients")
        .update(payload)
        .eq("id", client.id)
        .select()
        .single();
      if (updated) onSuccess(updated);
    } else {
      const { data: created } = await supabase
        .from("clients")
        .insert(payload)
        .select()
        .single();
      if (created) onSuccess(created);
    }
    setSaving(false);
  };

  const handleOcrResult = (result: Partial<FormData>) => {
    Object.entries(result).forEach(([key, value]) => {
      if (value) setValue(key as keyof FormData, value as string);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5">
      {/* OCR */}
      <OcrPermisButton onResult={handleOcrResult} />

      <div className="grid grid-cols-2 gap-4">
        <Input label="Prénom *" error={errors.prenom?.message} {...register("prenom")} />
        <Input label="Nom *" error={errors.nom?.message} {...register("nom")} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
        <Input label="Téléphone" type="tel" {...register("telephone")} />
      </div>

      <Input label="Adresse" {...register("adresse")} />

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
        <Input label="N° Permis de conduire" {...register("numero_permis")} />
        <Input label="Expiration permis" type="date" {...register("date_expiration_permis")} />
      </div>

      <Textarea label="Notes internes" {...register("notes")} />

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Annuler</Button>
        <Button type="submit" isLoading={saving}>
          {client ? "Enregistrer" : "Créer le client"}
        </Button>
      </div>
    </form>
  );
}
