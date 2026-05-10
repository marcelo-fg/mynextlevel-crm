"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState } from "react";
import type { Client, Vehicule, Tarif, Reservation } from "@/types/database";
import { differenceInDays, parseISO, isWeekend } from "date-fns";
import { Calculator, AlertTriangle, Tag, ScanLine } from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/modal";
import { ClientForm } from "@/components/clients/client-form";
import { Plus } from "lucide-react";

const schema = z.object({
  client_id: z.string().min(1, "Sélectionnez un client"),
  vehicule_id: z.string().min(1, "Sélectionnez un véhicule"),
  date_debut: z.string().min(1, "Obligatoire"),
  date_fin: z.string().min(1, "Obligatoire"),
  prix_total: z.coerce.number().min(0),
  km_illimites: z.boolean(),
  franchise_montant: z.coerce.number().min(0),
  km_depart: z.coerce.number().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

interface PrixDetail {
  tarifNom: string;
  tarifBase: number;
  nbJours: number;
  unite: string;
  sousTotal: number;
  remisePct: number;
  remiseMontant: number;
  total: number;
}

interface ReservationFormProps {
  reservation?: Reservation;
  defaultClientId?: string;
  defaultVehiculeId?: string;
  onSuccess: (r: Reservation) => void;
  onCancel: () => void;
}

export function ReservationForm({ reservation, defaultClientId, defaultVehiculeId, onSuccess, onCancel }: ReservationFormProps) {
  const [saving, setSaving] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [vehicules, setVehicules] = useState<Vehicule[]>([]);
  const [tarifs, setTarifs] = useState<Tarif[]>([]);
  const [prixDetail, setPrixDetail] = useState<PrixDetail | null>(null);
  const supabase = createClient();

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: reservation
      ? {
          client_id: reservation.client_id,
          vehicule_id: reservation.vehicule_id,
          date_debut: reservation.date_debut.slice(0, 16),
          date_fin: reservation.date_fin.slice(0, 16),
          prix_total: reservation.prix_total ?? 0,
          km_illimites: reservation.km_illimites,
          franchise_montant: reservation.franchise_montant,
          km_depart: reservation.km_depart ?? undefined,
          notes: reservation.notes ?? "",
        }
      : {
          client_id: defaultClientId ?? "",
          vehicule_id: defaultVehiculeId ?? "",
          km_illimites: false,
          franchise_montant: 500,
          prix_total: 0,
        },
  });

  useEffect(() => {
    async function load() {
      const [c, v, t] = await Promise.all([
        supabase.from("clients").select("id, prenom, nom, categorie").order("nom"),
        supabase.from("vehicules").select("id, marque, modele, immatriculation, statut, kilometrage_actuel").order("marque"),
        supabase.from("tarifs").select("*").order("prix_base"),
      ]);
      setClients((c.data ?? []) as Client[]);
      setVehicules((v.data ?? []) as Vehicule[]);
      setTarifs((t.data ?? []) as Tarif[]);
    }
    load();
  }, []);

  const dateDebut = watch("date_debut");
  const dateFin   = watch("date_fin");
  const clientId  = watch("client_id");
  const vehiculeId = watch("vehicule_id");

  // Auto-remplissage du kilométrage de départ selon le véhicule
  useEffect(() => {
    if (vehiculeId && !reservation) { // Seulement pour une nouvelle réservation
      const v = vehicules.find(v => v.id === vehiculeId);
      if (v && v.kilometrage_actuel !== null) {
        setValue("km_depart", v.kilometrage_actuel);
      }
    }
  }, [vehiculeId, vehicules, setValue, reservation]);

  // Calcul automatique du prix
  useEffect(() => {
    if (!dateDebut || !dateFin || tarifs.length === 0) {
      setPrixDetail(null);
      return;
    }
    try {
      const debut = parseISO(dateDebut);
      const fin   = parseISO(dateFin);
      const days  = differenceInDays(fin, debut);
      if (days <= 0) { setPrixDetail(null); return; }

      // Sélection automatique du bon tarif selon durée
      let tarifType: string;
      let unite: string;
      let multiplier: number;

      // Detect weekend (ven soir → lun matin, ≤ 3 jours)
      const isWE = days <= 3 && (isWeekend(debut) || isWeekend(fin) || debut.getDay() === 5);

      if (isWE) {
        tarifType = "weekend"; unite = "week-end"; multiplier = 1;
      } else if (days < 7) {
        tarifType = "journalier"; unite = "jour"; multiplier = days;
      } else if (days < 30) {
        tarifType = "hebdo"; unite = "semaine"; multiplier = Math.ceil(days / 7);
      } else if (days < 60) {
        tarifType = "mensuel"; unite = "mois"; multiplier = Math.ceil(days / 30);
      } else {
        tarifType = "semestre"; unite = "semestre"; multiplier = 1;
      }

      const tarif = tarifs.find(t => t.type === tarifType) ?? tarifs[0];
      if (!tarif) { setPrixDetail(null); return; }

      const sousTotal = tarif.prix_base * multiplier;

      // Remise fidélité
      const client = clients.find(c => c.id === clientId);
      const remisePct = (client?.categorie === "fidele") ? (tarif.remise_fidelite_pct ?? 0) : 0;
      const remiseMontant = Math.round(sousTotal * remisePct) / 100;
      const total = Math.round((sousTotal - remiseMontant) * 100) / 100;

      const detail: PrixDetail = {
        tarifNom: tarif.nom,
        tarifBase: tarif.prix_base,
        nbJours: days,
        unite,
        sousTotal,
        remisePct,
        remiseMontant,
        total,
      };

      setPrixDetail(detail);
      setValue("prix_total", total);
    } catch {
      setPrixDetail(null);
    }
  }, [dateDebut, dateFin, clientId, tarifs, clients]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const payload = {
      client_id: data.client_id,
      vehicule_id: data.vehicule_id,
      date_debut: new Date(data.date_debut).toISOString(),
      date_fin: new Date(data.date_fin).toISOString(),
      statut: reservation?.statut ?? "en_attente" as const,
      prix_total: data.prix_total,
      km_illimites: data.km_illimites,
      franchise_montant: data.franchise_montant,
      km_depart: data.km_depart ?? null,
      km_retour: reservation?.km_retour ?? null,
      notes: data.notes || null,
      contrat_pdf_url: reservation?.contrat_pdf_url ?? null,
    };

    if (reservation) {
      const { data: updated } = await supabase
        .from("reservations").update(payload).eq("id", reservation.id).select().single();
      if (updated) onSuccess(updated);
    } else {
      const { data: created } = await supabase
        .from("reservations").insert(payload).select().single();
      if (created) onSuccess(created);
    }

    // Mise à jour du kilométrage du véhicule si modifié au départ
    if (data.km_depart) {
      const v = vehicules.find(v => v.id === data.vehicule_id);
      if (v && v.kilometrage_actuel !== data.km_depart) {
        await supabase.from("vehicules").update({ kilometrage_actuel: data.km_depart }).eq("id", data.vehicule_id);
      }
    }

    setSaving(false);
  };

  const noTarifs = tarifs.length === 0;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5">
      {noTarifs && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          <p className="text-sm text-amber-700">
            Aucun tarif configuré.{" "}
            <Link href="/tarifs" className="font-semibold underline hover:no-underline">
              Configurer les tarifs →
            </Link>
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1 w-full">
          <label className="text-sm font-medium text-gray-700">Client *</label>
          <div className="flex gap-2">
            <div className="flex-1">
              <Select
                error={errors.client_id?.message}
                placeholder="Sélectionner un client"
                {...register("client_id")}
                options={clients.map((c) => ({ value: c.id, label: `${c.prenom} ${c.nom}` }))}
              />
            </div>
            <Button 
              type="button" 
              variant="outline" 
              className="h-[38px] px-3 shrink-0" 
              onClick={() => setShowScan(true)}
              title="Ajouter un nouveau client"
            >
              <Plus className="h-4 w-4 mr-2" />
              Nouveau client
            </Button>
          </div>
        </div>
        <Select
          label="Véhicule *"
          error={errors.vehicule_id?.message}
          placeholder="Sélectionner un véhicule"
          {...register("vehicule_id")}
          options={vehicules.map((v) => ({
            value: v.id,
            label: `${v.marque} ${v.modele} (${v.immatriculation}) — ${v.statut}`,
          }))}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Input label="Date/heure de début *" type="datetime-local" error={errors.date_debut?.message} {...register("date_debut")} />
        <Input label="Date/heure de fin *" type="datetime-local" error={errors.date_fin?.message} {...register("date_fin")} />
      </div>

      {/* Détail du calcul automatique */}
      {prixDetail ? (
        <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 space-y-2">
          <div className="flex items-center gap-2 mb-3">
            <Calculator className="h-4 w-4 text-blue-600" />
            <p className="text-sm font-semibold text-blue-800">Calcul automatique du prix</p>
          </div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between text-gray-600">
              <span className="flex items-center gap-1">
                <Tag className="h-3.5 w-3.5" />
                {prixDetail.tarifNom}
              </span>
              <span>CHF {prixDetail.tarifBase.toFixed(2)} / {prixDetail.unite}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Durée</span>
              <span>{prixDetail.nbJours} jour{prixDetail.nbJours > 1 ? "s" : ""} ({Math.ceil(prixDetail.nbJours / (prixDetail.unite === "semaine" ? 7 : 1))} {prixDetail.unite}{Math.ceil(prixDetail.nbJours / 7) > 1 ? "s" : ""})</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Sous-total</span>
              <span>CHF {prixDetail.sousTotal.toFixed(2)}</span>
            </div>
            {prixDetail.remisePct > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Remise fidélité ({prixDetail.remisePct}%)</span>
                <span>− CHF {prixDetail.remiseMontant.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-blue-800 border-t border-blue-200 pt-2 mt-1">
              <span>TOTAL</span>
              <span>CHF {prixDetail.total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      ) : (dateDebut && dateFin) ? (
        <div className="rounded-xl bg-gray-50 border border-gray-100 px-4 py-3 flex items-center gap-2">
          <Calculator className="h-4 w-4 text-gray-300" />
          <p className="text-sm text-gray-400">Sélectionnez client + dates pour calculer le prix automatiquement</p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4">
        <Input label="Prix total (CHF) *" type="number" step="0.01" error={errors.prix_total?.message} {...register("prix_total")} />
        <Input label="Franchise (CHF)" type="number" step="0.01" {...register("franchise_montant")} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Input label="Km au départ" type="number" {...register("km_depart")} />
        <div className="flex items-center gap-3 mt-6">
          <input
            type="checkbox"
            id="km_illimites"
            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            {...register("km_illimites")}
          />
          <label htmlFor="km_illimites" className="text-sm font-medium text-gray-700">
            Kilométrage illimité
          </label>
        </div>
      </div>

      <Textarea label="Notes" {...register("notes")} />

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Annuler</Button>
        <Button type="submit" isLoading={saving}>
          {reservation ? "Enregistrer" : "Créer la réservation"}
        </Button>
      </div>

      <Modal isOpen={showScan} onClose={() => setShowScan(false)} title="Nouveau client" size="lg">
        <ClientForm
          onSuccess={(client) => {
            setShowScan(false);
            setClients(prev => [...prev, client].sort((a, b) => a.nom.localeCompare(b.nom)));
            setValue("client_id", client.id); // Auto-sélectionne le nouveau client
          }}
          onCancel={() => setShowScan(false)}
        />
      </Modal>
    </form>
  );
}
