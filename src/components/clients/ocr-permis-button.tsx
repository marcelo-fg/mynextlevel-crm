"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ScanLine, CheckCircle, AlertCircle } from "lucide-react";

interface OcrResult {
  nom?: string;
  prenom?: string;
  date_naissance?: string;
  numero_permis?: string;
  date_expiration_permis?: string;
}

interface OcrPermisButtonProps {
  onResult: (result: OcrResult) => void;
}

export function OcrPermisButton({ onResult }: OcrPermisButtonProps) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setStatus("idle");

    try {
      const form = new FormData();
      form.append("image", file);

      const res = await fetch("/api/ocr-permis", { method: "POST", body: form });
      if (!res.ok) throw new Error("Erreur OCR");

      const data: OcrResult = await res.json();
      onResult(data);
      setStatus("success");
    } catch {
      setStatus("error");
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="rounded-lg border border-dashed border-blue-200 bg-blue-50/50 p-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          isLoading={loading}
          onClick={() => fileRef.current?.click()}
        >
          <ScanLine className="h-4 w-4" />
          Scanner le permis (OCR)
        </Button>
        {status === "success" && (
          <span className="flex items-center gap-1 text-xs text-green-600">
            <CheckCircle className="h-3.5 w-3.5" />
            Données extraites — vérifiez et confirmez
          </span>
        )}
        {status === "error" && (
          <span className="flex items-center gap-1 text-xs text-red-600">
            <AlertCircle className="h-3.5 w-3.5" />
            Échec de l&apos;extraction — remplissez manuellement
          </span>
        )}
        {status === "idle" && !loading && (
          <span className="text-xs text-gray-400">Photo JPEG/PNG du permis suisse</span>
        )}
      </div>
    </div>
  );
}
