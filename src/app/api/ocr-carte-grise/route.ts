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

    console.log(`Carte grise: ${file.name}, type: ${file.type}, size: ${buffer.length} bytes`);

    if (buffer.length < 100) {
      return NextResponse.json({ error: "Image trop petite" }, { status: 400 });
    }

    // Convertir en JPEG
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
          quality: 0.92,
        });
        buffer = Buffer.from(jpegArrayBuffer);
      } else {
        buffer = await sharp(buffer as unknown as Buffer)
          .rotate()
          .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 95 })
          .toBuffer();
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
              features: [{ type: "DOCUMENT_TEXT_DETECTION", maxResults: 1 }],
            },
          ],
        }),
      }
    );

    const visionData = await visionRes.json();
    console.log("=== OCR CARTE GRISE ===");
    console.log(JSON.stringify(visionData, null, 2).slice(0, 3000));

    const rawText: string =
      visionData?.responses?.[0]?.fullTextAnnotation?.text ??
      visionData?.responses?.[0]?.textAnnotations?.[0]?.description ??
      "";

    console.log("=== RAW TEXT ===\n", rawText || "(vide)", "\n================");

    if (!rawText) {
      return NextResponse.json({ error: "Aucun texte détecté" });
    }

    const result: Record<string, string> = {};

    // ══════════════════════════════════════════════════════════════
    // Structure de la carte grise suisse (Fahrzeugausweis)
    // ──────────────────────────────────────────────────────────────
    // Champ A / 15 : Plaque d'immatriculation  (ex: GE 123456)
    // Champ D / 21 : Marque et type             (ex: VOLKSWAGEN GOLF)
    // Champ E / 23 : N° châssis / VIN           (17 caractères)
    // Champ 26     : Couleur
    // Champ B / 36 : 1ère mise en circulation   (DD.MM.YYYY → année)
    // Champ 37     : Cylindrée cm³
    // Champ 79     : Puissance kW
    // ══════════════════════════════════════════════════════════════

    // ── A/15 : Plaque d'immatriculation ──────────────────────────
    // Format suisse : 2 lettres canton + espace + 1-6 chiffres  (ex: GE 123456, BE 12345)
    const plaquePatterns = [
      // Champ 15 explicite
      /(?:^|\n)\s*(?:A\s*[|/]?\s*)?15[.,]?\s*([A-Z]{2}\s?\d{1,6}(?:\s?[A-Z])?)/m,
      // Plaque standalone (format CH)
      /\b([A-Z]{2}\s\d{1,6}(?:\s?[A-Z])?)\b/,
      // Canton connu + chiffres
      /\b(AG|AI|AR|BE|BL|BS|FR|GE|GL|GR|JU|LU|NE|NW|OW|SG|SH|SO|SZ|TG|TI|UR|VD|VS|ZG|ZH)\s*(\d{1,6})\b/,
    ];
    for (const pat of plaquePatterns) {
      const m = rawText.match(pat);
      if (m) {
        // Si 3e groupe (canton séparé des chiffres)
        result.immatriculation = (m[3] ? `${m[1]} ${m[2]}` : (m[1] ?? m[0]))
          .replace(/\s+/g, " ")
          .trim()
          .toUpperCase();
        break;
      }
    }

    // ── D/21 : Marque et type ─────────────────────────────────────
    // Sur la carte grise, le champ 21 contient "Marque Type" sur une ou deux lignes
    const marquePatterns = [
      /(?:^|\n)\s*(?:D\s*[|/]?\s*)?21[.,]?\s*([A-ZÀÄÖÜ][A-Z0-9ÀÄÖÜ\s\-]{1,30})/m,
      /(?:marque\s*(?:et\s*type|e\s*tipo)?|marca\s*e\s*tipo|marke\s*und\s*typ)[:\s]+([A-Z][A-Z0-9\s\-]{1,30})/i,
    ];
    for (const pat of marquePatterns) {
      const m = rawText.match(pat);
      if (m) {
        const raw = m[1].trim();
        const words = raw.split(/\s+/);
        // Premier mot = marque, reste = modèle
        result.marque = words[0];
        if (words.length > 1) result.modele = words.slice(1).join(" ");
        break;
      }
    }

    // ── E/23 : Numéro de châssis / VIN ───────────────────────────
    // VIN = 17 caractères alphanumériques (sans I, O, Q)
    const vinPatterns = [
      /(?:^|\n)\s*(?:E\s*[|/]?\s*)?23[.,]?\s*([A-HJ-NPR-Z0-9]{17})/m,
      /\b([A-HJ-NPR-Z0-9]{17})\b/,
    ];
    for (const pat of vinPatterns) {
      const m = rawText.match(pat);
      if (m) { result.numero_chassis = m[1]; break; }
    }

    // ── 26 : Couleur ──────────────────────────────────────────────
    const couleurPatterns = [
      /(?:^|\n)\s*26[.,]?\s*([A-ZÀÄÖÜa-zàäöü][A-Za-zÀÄÖÜàäöü\s\-]{1,20})/m,
      /(?:couleur|farbe|colore|collur)[:\s]+([A-Za-zÀÄÖÜàäöü][A-Za-zÀÄÖÜàäöü\s\-]{1,20})/i,
    ];
    for (const pat of couleurPatterns) {
      const m = rawText.match(pat);
      if (m) { result.couleur = m[1].trim(); break; }
    }

    // ── B/36 : 1ère mise en circulation → année ───────────────────
    const miseEnCirculationPatterns = [
      /(?:^|\n)\s*(?:B\s*[|/]?\s*)?36[.,]?\s*(\d{2}[./]\d{2}[./](\d{4}))/m,
      /(?:1[eè]re?\s*mise\s*en\s*circulation|1\.\s*inverkehrsetzung|1[aª]\s*messa|1\.\s*entrada)[:\s]*(\d{2}[./]\d{2}[./](\d{4}))/i,
    ];
    for (const pat of miseEnCirculationPatterns) {
      const m = rawText.match(pat);
      if (m) {
        // On extrait l'année (4 chiffres)
        const anneeStr = m[2] ?? m[1].split(/[./]/).pop();
        if (anneeStr && /^\d{4}$/.test(anneeStr)) {
          result.annee = anneeStr;
        }
        break;
      }
    }

    // Fallback année : chercher une 4ème séquence isolée ≥ 1950 ≤ année courante+1
    if (!result.annee) {
      const currentYear = new Date().getFullYear();
      const anneeMatch = rawText.match(/\b(19[5-9]\d|20[0-2]\d)\b/g);
      if (anneeMatch) {
        const valid = anneeMatch
          .map(Number)
          .filter((y) => y >= 1950 && y <= currentYear + 1);
        if (valid.length > 0) result.annee = String(Math.max(...valid));
      }
    }

    // ── 37 : Cylindrée (cm³) ─────────────────────────────────────
    const cylindreeMatch = rawText.match(
      /(?:^|\n)\s*37[.,]?\s*(\d{3,5})\s*cm|(?:hubraum|cylindr[ée]e|cilindrata|cilindrada)[:\s]*(\d{3,5})\s*cm/im
    );
    if (cylindreeMatch) result.cylindree = cylindreeMatch[1] ?? cylindreeMatch[2];

    // ── 79 : Puissance (kW) ───────────────────────────────────────
    const puissanceMatch = rawText.match(
      /(?:^|\n)\s*79[.,]?\s*(\d{2,4})\s*kW|(?:leistung|puissance|potenza|prestaziun)[:\s]*(\d{2,4})\s*kW/im
    );
    if (puissanceMatch) result.puissance_kw = puissanceMatch[1] ?? puissanceMatch[2];

    console.log("=== RÉSULTAT PARSÉ ===", result);
    return NextResponse.json(result);
  } catch (err) {
    console.error("OCR carte grise error:", err);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
