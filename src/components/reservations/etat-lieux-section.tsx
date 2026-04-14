"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PhotosGallery } from "./photos-gallery";
import { Camera, Loader2, Save, ArrowDown, ArrowUp } from "lucide-react";

interface EtatLieuxSectionProps {
  reservationId: string;
  type: "depart" | "retour";
  onKmSaved?: (km: number) => void;
}

interface EtatLieux {
  id?: string;
  photo_urls: string[];
  remarques: string;
  kilometrage: number | string;
}

export function EtatLieuxSection({ reservationId, type, onKmSaved }: EtatLieuxSectionProps) {
  const [etat, setEtat] = useState<EtatLieux>({ photo_urls: [], remarques: "", kilometrage: "" });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  const isDepart = type === "depart";
  const color = isDepart ? "blue" : "green";
  const icon = isDepart ? ArrowUp : ArrowDown;
  const Icon = icon;
  const label = isDepart ? "Départ" : "Retour";

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("etats_lieux")
      .select("*")
      .eq("reservation_id", reservationId)
      .eq("type", type)
      .maybeSingle();

    if (data) {
      setEtat({
        id: data.id,
        photo_urls: data.photo_urls ?? [],
        remarques: data.remarques ?? "",
        kilometrage: data.kilometrage ?? "",
      });
    }
    setLoading(false);
  }, [reservationId, type]);

  useEffect(() => { load(); }, [load]);

  const handleFiles = async (files: FileList) => {
    setUploading(true);
    const newUrls: string[] = [];

    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", file, file.name);
      fd.append("bucket", "etats-des-lieux");
      fd.append("path", `${reservationId}/${type}`);

      const res = await fetch("/api/upload-photo", { method: "POST", body: fd });
      const data = await res.json();
      if (data.url) newUrls.push(data.url);
    }

    setEtat((prev) => ({ ...prev, photo_urls: [...prev.photo_urls, ...newUrls] }));
    setUploading(false);
  };

  const handleRemovePhoto = (url: string) => {
    setEtat((prev) => ({ ...prev, photo_urls: prev.photo_urls.filter((u) => u !== url) }));
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      reservation_id: reservationId,
      type,
      photo_urls: etat.photo_urls,
      remarques: etat.remarques || null,
      kilometrage: etat.kilometrage ? Number(etat.kilometrage) : null,
    };

    if (etat.id) {
      await supabase.from("etats_lieux").update(payload).eq("id", etat.id);
    } else {
      const { data } = await supabase.from("etats_lieux").insert(payload).select().single();
      if (data) setEtat((prev) => ({ ...prev, id: data.id }));
    }

    // Si retour, mettre à jour km_retour de la réservation
    if (type === "retour" && etat.kilometrage) {
      await supabase
        .from("reservations")
        .update({ km_retour: Number(etat.kilometrage) })
        .eq("id", reservationId);
      onKmSaved?.(Number(etat.kilometrage));
    }

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  if (loading) {
    return <div className="h-24 bg-gray-100 rounded-xl animate-pulse" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <div className={`flex h-7 w-7 items-center justify-center rounded-lg bg-${color}-100`}>
            <Icon className={`h-4 w-4 text-${color}-600`} />
          </div>
          État des lieux — {label}
          {etat.photo_urls.length > 0 && (
            <span className="ml-auto text-xs font-normal text-gray-400">
              {etat.photo_urls.length} photo{etat.photo_urls.length > 1 ? "s" : ""}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Upload */}
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 rounded-lg border-2 border-dashed border-gray-200 px-4 py-3 text-sm text-gray-500 hover:border-blue-300 hover:text-blue-600 hover:bg-blue-50/50 transition-all w-full justify-center disabled:opacity-50"
          >
            {uploading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Upload en cours…</>
            ) : (
              <><Camera className="h-4 w-4" /> Ajouter des photos</>
            )}
          </button>
        </div>

        {/* Galerie */}
        {etat.photo_urls.length > 0 && (
          <PhotosGallery urls={etat.photo_urls} onRemove={handleRemovePhoto} />
        )}

        {/* Kilométrage */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            Kilométrage {label.toLowerCase()}
          </label>
          <input
            type="number"
            value={etat.kilometrage}
            onChange={(e) => setEtat((prev) => ({ ...prev, kilometrage: e.target.value }))}
            placeholder="ex: 45200"
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        {/* Remarques */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Remarques</label>
          <textarea
            value={etat.remarques}
            onChange={(e) => setEtat((prev) => ({ ...prev, remarques: e.target.value }))}
            placeholder="État général, dommages constatés, carburant…"
            rows={3}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
          />
        </div>

        {/* Sauvegarde */}
        <div className="flex justify-end">
          <Button size="sm" onClick={handleSave} isLoading={saving} variant={saved ? "secondary" : "primary"}>
            {saved ? (
              "✓ Enregistré"
            ) : (
              <><Save className="h-3.5 w-3.5" /> Enregistrer l&apos;état des lieux</>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
