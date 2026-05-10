import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const heicConvert = require("heic-convert");
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const bucket = (formData.get("bucket") as string) || "etats-des-lieux";
    const path = formData.get("path") as string | null;

    if (!file || !path) {
      return NextResponse.json({ error: "Fichier ou chemin manquant" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let buffer = Buffer.from(bytes as any);

    // Convertir en JPEG (support HEIC iPhone)
    try {
      const isHeic =
        file.type === "image/heic" ||
        file.type === "image/heif" ||
        file.name.toLowerCase().endsWith(".heic") ||
        file.name.toLowerCase().endsWith(".heif");

      if (isHeic) {
        const jpegArrayBuffer = await heicConvert({
          buffer: buffer as unknown as ArrayBuffer,
          format: "JPEG",
          quality: 0.88,
        });
        buffer = Buffer.from(jpegArrayBuffer);
      } else {
        buffer = await sharp(buffer as unknown as Buffer)
          .rotate()
          .resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 88 })
          .toBuffer();
      }
    } catch {
      // Si conversion échoue, on tente l'upload tel quel
    }

    const supabase = await createServerSupabaseClient();
    const storagePath = `${path}/${Date.now()}-${file.name.replace(/[^a-z0-9.]/gi, "_").toLowerCase()}`;

    const { error } = await supabase.storage
      .from(bucket)
      .upload(storagePath, buffer, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Générer une URL signée valide 1 an
    const { data: signedData } = await supabase.storage
      .from(bucket)
      .createSignedUrl(storagePath, 365 * 24 * 3600);

    return NextResponse.json({ url: signedData?.signedUrl ?? storagePath, path: storagePath });
  } catch (err) {
    console.error("upload-photo error:", err);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
