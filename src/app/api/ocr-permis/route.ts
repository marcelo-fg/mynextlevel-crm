import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const heicConvert = require("heic-convert");

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("image") as File | null;

    if (!file) return NextResponse.json({ error: "No image" }, { status: 400 });

    const bytes = await file.arrayBuffer();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let buffer = Buffer.from(bytes as any);

    console.log(`File: ${file.name}, type: ${file.type}, size: ${buffer.length} bytes`);

    if (buffer.length < 100) {
      return NextResponse.json({ error: "Image trop petite" }, { status: 400 });
    }

    // Convertir en JPEG
    try {
      const isHeic = file.type === "image/heic" || file.type === "image/heif"
        || file.name.toLowerCase().endsWith(".heic") || file.name.toLowerCase().endsWith(".heif");

      if (isHeic) {
        // heic-convert pour les fichiers iPhone
        const jpegArrayBuffer = await heicConvert({
          buffer: buffer as unknown as ArrayBuffer,
          format: "JPEG",
          quality: 0.92,
        });
        buffer = Buffer.from(jpegArrayBuffer);
        console.log(`HEIC → JPEG: ${buffer.length} bytes`);
      } else {
        // sharp pour PNG, WEBP, etc.
        buffer = await sharp(buffer as unknown as Buffer)
          .rotate()
          .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 92 })
          .toBuffer();
        console.log(`Converti en JPEG: ${buffer.length} bytes`);
      }
    } catch (convErr) {
      console.error("Conversion échouée:", convErr);
      return NextResponse.json({ error: "Format d'image non supporté" }, { status: 400 });
    }

    const base64 = buffer.toString("base64");

    const apiKey = process.env.GOOGLE_VISION_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "Clé API manquante" }, { status: 500 });

    const visionRes = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requests: [
            {
              image: { content: base64 },
              features: [
                { type: "DOCUMENT_TEXT_DETECTION", maxResults: 1 },
              ],
            },
          ],
        }),
      }
    );

    const visionData = await visionRes.json();
    console.log("=== VISION RESPONSE ===");
    console.log(JSON.stringify(visionData, null, 2).slice(0, 2000));
    console.log("=======================");

    const rawText: string =
      visionData?.responses?.[0]?.fullTextAnnotation?.text ??
      visionData?.responses?.[0]?.textAnnotations?.[0]?.description ??
      "";

    console.log("=== OCR RAW TEXT ===\n", rawText || "(vide)", "\n===================");

    if (!rawText) {
      return NextResponse.json({ error: "Aucun texte détecté" });
    }

    const result: Record<string, string> = {};
    const lines = rawText.split("\n").map((l: string) => l.trim()).filter(Boolean);

    // ── Format permis suisse numéroté ────────────────────────────
    // Structure officielle (recto) :
    //   1.  Nom
    //   2.  Prénom
    //   3.  Date de naissance + lieu d'origine
    //   4a. Date de délivrance   ← PAS l'expiration
    //   4b. Date d'échéance      ← expiration
    //   4c. Autorité d'émission
    //   5.  Numéro du permis
    //   7.  Signature
    //   9.  Catégories (recto bas / verso)

    // Champ 1 : nom de famille
    const nomMatch = rawText.match(/(?:^|\n)\s*1[.,]\s*([A-Za-zÀ-öø-ÿ][A-Za-zÀ-öø-ÿ\s'\-]{1,40})/m);
    if (nomMatch) result.nom = nomMatch[1].trim();

    // Champ 2 : prénom
    const prenomMatch = rawText.match(/(?:^|\n)\s*2[.,]\s*([A-Za-zÀ-öø-ÿ][A-Za-zÀ-öø-ÿ\s'\-]{1,40})/m);
    if (prenomMatch) result.prenom = prenomMatch[1].trim();

    // Champ 3 : date de naissance  →  format DD.MM.YYYY
    const dobField = rawText.match(/(?:^|\n)\s*3[.,]\s*(\d{2}[./]\d{2}[./]\d{4})/m);
    if (dobField) {
      const [d, mo, y] = dobField[1].split(/[./]/);
      result.date_naissance = `${y}-${mo}-${d}`;
    }

    // ── Champ 4a : date de DÉLIVRANCE ────────────────────────────
    // On l'isole pour ne pas la confondre avec l'expiration dans le fallback.
    let dateDelivrance: string | null = null;
    const delivPatterns = [
      /4\s*[aA]\s*[.,]?\s*(\d{2}[./]\d{2}[./]\d{4})/,
      /(?:d[eé]livrance|ausstellungsdatum|data\s+di\s+rilascio)[:\s]+(\d{2}[./]\d{2}[./]\d{4})/i,
    ];
    for (const pat of delivPatterns) {
      const m = rawText.match(pat);
      if (m) {
        const [d, mo, y] = m[1].split(/[./]/);
        dateDelivrance = `${y}-${mo}-${d}`;
        break;
      }
    }

    // ── Champ 4b : date d'ÉCHÉANCE (expiration) ──────────────────
    // Regex flexibles pour couvrir les variantes OCR : "4b", "4 b", "4B", "Ab", etc.
    const expPatterns = [
      /4\s*[bB]\s*[.,]?\s*(\d{2}[./]\d{2}[./]\d{4})/,
      /[eé]ch[eé]ance\s*[:\s]+(\d{2}[./]\d{2}[./]\d{4})/i,
      /ablauf\s*[:\s]+(\d{2}[./]\d{2}[./]\d{4})/i,       // allemand
      /scadenza\s*[:\s]+(\d{2}[./]\d{2}[./]\d{4})/i,     // italien
    ];
    for (const pat of expPatterns) {
      const m = rawText.match(pat);
      if (m) {
        const [d, mo, y] = m[1].split(/[./]/);
        result.date_expiration_permis = `${y}-${mo}-${d}`;
        break;
      }
    }

    // Champ 5 : numéro du permis (5. XXXXXXXX)
    const numField = rawText.match(/(?:^|\n)\s*5[.,]\s*([\dA-Z][\dA-Z\s\-\.]{4,20})/m);
    if (numField) result.numero_permis = numField[1].replace(/\s/g, "").trim();

    // ── Collect toutes les dates DD.MM.YYYY du texte ─────────────
    const dates: string[] = [];
    const rx = /(\d{2})[./](\d{2})[./](\d{4})/g;
    let dm;
    while ((dm = rx.exec(rawText)) !== null) {
      dates.push(`${dm[3]}-${dm[2]}-${dm[1]}`);
    }

    // Fallback naissance = date la plus ancienne
    const sorted = [...dates].sort();
    if (!result.date_naissance && sorted[0]) result.date_naissance = sorted[0];

    // Fallback expiration :
    //   1. Priorité aux dates FUTURES (le permis est encore valide) hors délivrance
    //   2. En dernier recours : date la plus récente hors délivrance/naissance
    if (!result.date_expiration_permis) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Exclure la date de délivrance et la date de naissance
      const candidates = dates.filter(
        (d) => d !== dateDelivrance && d !== result.date_naissance
      );

      const futureDates = candidates
        .filter((d) => new Date(d) > today)
        .sort(); // croissant → le plus éloigné est à la fin

      if (futureDates.length > 0) {
        // La date future la plus lointaine = fin de validité du permis
        result.date_expiration_permis = futureDates[futureDates.length - 1];
      } else if (candidates.length > 0) {
        // Aucune date future → prendre la plus récente (permis expiré ou mal lu)
        result.date_expiration_permis = [...candidates].sort().pop()!;
      }
    }

    // ── N° permis fallback (séquence de chiffres) ────────────────
    if (!result.numero_permis) {
      const patterns = [
        /\b\d{12,14}[A-Z]?\b/,           // format CH long (068367480003 ou avec lettre finale)
        /756[.\s]?\d{4}[.\s]?\d{4}[.\s]?\d{2}/,
        /\b\d{9,11}\b/,
        /\b[A-Z]{2}\d{6,9}\b/,
      ];
      for (const p of patterns) {
        const m = rawText.match(p);
        if (m) { result.numero_permis = m[0].replace(/\s/g, ""); break; }
      }
    }

    // ── Fallback labels visuels (permis étrangers) ───────────────
    if (!result.nom) {
      const m = rawText.match(/(?:nom|name|nachname|cognome)[:\s\n]+([A-ZÀÂÄÉÈÊËÎÏÔÙÛÜÇ][A-ZÀÂÄÉÈÊËÎÏÔÙÛÜÇ\s\-]{1,30})/i);
      if (m) result.nom = m[1].trim();
    }
    if (!result.prenom) {
      const m = rawText.match(/(?:pr[ée]nom|vorname|first\s*name)[:\s\n]+([A-Za-zàâäéèêëîïôùûüç\s\-]{2,30})/i);
      if (m) result.prenom = m[1].trim();
    }

    // ── MRZ (passeports / anciens permis) ────────────────────────
    const mrzLines = lines.filter((l: string) => /^[A-Z0-9<]{20,}$/.test(l));
    if (mrzLines.length >= 2 && !result.nom) {
      const mrzLine1 = mrzLines[mrzLines.length - 2];
      const mrzLine2 = mrzLines[mrzLines.length - 1];
      const namePart = mrzLine1.replace(/^.{5}/, "");
      const nameSplit = namePart.split("<<");
      if (nameSplit[0]) result.nom = nameSplit[0].replace(/</g, " ").trim();
      if (nameSplit[1]) result.prenom = nameSplit[1].replace(/</g, " ").trim().split(" ")[0];
      const dob = mrzLine2.slice(13, 19);
      if (/^\d{6}$/.test(dob)) {
        const y = parseInt(dob.slice(0, 2));
        if (!result.date_naissance)
          result.date_naissance = `${y > 30 ? 1900 + y : 2000 + y}-${dob.slice(2, 4)}-${dob.slice(4, 6)}`;
      }
      const exp = mrzLine2.slice(19, 25);
      if (/^\d{6}$/.test(exp)) {
        const y = parseInt(exp.slice(0, 2));
        if (!result.date_expiration_permis)
          result.date_expiration_permis = `${y > 50 ? 1900 + y : 2000 + y}-${exp.slice(2, 4)}-${exp.slice(4, 6)}`;
      }
    }

    // Nettoyage
    if (result.nom) result.nom = result.nom.replace(/[^A-Za-zÀ-öø-ÿ\s'\-]/g, "").trim();
    if (result.prenom) result.prenom = result.prenom.replace(/[^A-Za-zÀ-öø-ÿ\s'\-]/g, "").trim();

    return NextResponse.json(result);

  } catch (err) {
    console.error("OCR error:", err);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
