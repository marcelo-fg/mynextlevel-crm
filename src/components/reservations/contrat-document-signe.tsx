import { Document, Page, Text, View, StyleSheet, Image, Font } from "@react-pdf/renderer";
import { formatDate, formatDateTime, formatCurrency, formatKm } from "@/lib/utils";
import type { ReservationAvecDetails } from "@/types/database";

// Define styles
const styles = StyleSheet.create({
  page: { 
    fontSize: 10, 
    padding: 30, 
    paddingTop: 40,
    color: "#1a1a1a",
    fontFamily: "Helvetica",
  },
  header: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "flex-start",
    marginBottom: 30, 
    borderBottom: "1pt solid #e5e7eb", 
    paddingBottom: 15 
  },
  logo: { 
    width: 140, 
    objectFit: "contain" 
  },
  titleContainer: {
    alignItems: "flex-end",
  },
  title: { 
    fontSize: 24, 
    fontWeight: "bold", 
    color: "#0a0a0a",
    letterSpacing: 1 
  },
  subtitle: { 
    fontSize: 10, 
    color: "#6b7280", 
    marginTop: 4 
  },
  section: { 
    marginBottom: 20 
  },
  sectionTitle: { 
    fontSize: 11, 
    fontWeight: "heavy", 
    marginBottom: 8, 
    color: "#0a0a0a",
    backgroundColor: "#f3f4f6",
    padding: "4 8",
    borderRadius: 4,
    textTransform: "uppercase", 
    letterSpacing: 0.5 
  },
  grid2: { flexDirection: "row", gap: 20 },
  col: { flex: 1 },
  row: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    marginBottom: 6, 
    borderBottom: "0.5pt solid #f9fafb", 
    paddingBottom: 4 
  },
  label: { color: "#6b7280" },
  value: { fontWeight: "bold", textAlign: "right", maxWidth: "60%" },
  totalBox: {
    backgroundColor: "#f8fafc",
    border: "1pt solid #e2e8f0",
    borderRadius: 6,
    padding: 12,
    marginTop: 10
  },
  totalRow: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center"
  },
  totalLabel: { fontSize: 13, fontWeight: "heavy" },
  totalValue: { fontSize: 16, fontWeight: "heavy", color: "#000000" },
  conditions: { 
    fontSize: 8, 
    color: "#6b7280", 
    lineHeight: 1.5,
    textAlign: "justify"
  },
  signatureSection: {
    marginTop: 40,
    paddingTop: 20,
    borderTop: "1pt solid #e5e7eb",
  },
  signatureLabelMain: {
    fontSize: 12,
    fontWeight: "bold",
    marginBottom: 20,
    textAlign: "center"
  },
  signatureContainer: { 
    flexDirection: "row", 
    gap: 30 
  },
  signBox: { 
    flex: 1, 
    border: "0.5pt solid #d1d5db",
    borderRadius: 4,
    padding: 10,
    minHeight: 120,
    position: "relative",
  },
  signLabelTitle: { 
    fontSize: 9, 
    fontWeight: "bold",
    color: "#374151" 
  },
  signLabelSubtitle: {
    fontSize: 8,
    color: "#9ca3af",
    marginTop: 2
  },
  signImage: { 
    height: 70, 
    objectFit: "contain",
    marginTop: 10,
    alignSelf: "center"
  },
  footer: { 
    position: "absolute", 
    bottom: 25, 
    left: 40, 
    right: 40, 
    textAlign: "center", 
    fontSize: 8, 
    color: "#9ca3af",
    borderTop: "0.5pt solid #e5e7eb",
    paddingTop: 8
  },
  badge: { 
    backgroundColor: "#1a1a1a", 
    color: "#ffffff", 
    padding: "2 6", 
    borderRadius: 4, 
    fontSize: 8,
    alignSelf: "flex-start",
    marginTop: 4
  },
});

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export interface ContratPDFProps {
  reservation: ReservationAvecDetails;
  signatureDataUrl?: string;
  agentName?: string;
  agentSignatureUrl?: string;
}

export function ContratDocumentSigne({ reservation: r, signatureDataUrl, agentName, agentSignatureUrl }: ContratPDFProps) {
  const numContrat = `LOC-${r.id.slice(0, 8).toUpperCase()}`;
  return (
    <Document title={`Contrat ${numContrat}`} author="MyNextLevel">
      <Page size="A4" style={styles.page}>
        
        {/* En-tête */}
        <View style={styles.header}>
          <Image src="https://mynextlevel.ch/wp-content/uploads/2022/06/Logo-vecto.png" style={styles.logo} />
           <View style={styles.titleContainer}>
            <Text style={styles.title}>CONTRAT DE LOCATION</Text>
            <Text style={styles.subtitle}>Réf. {numContrat} • Établi le {formatDate(new Date().toISOString())}</Text>
          </View>
        </View>

        {/* Parties */}
        <View style={[styles.section, styles.grid2]}>
          <View style={styles.col}>
            <Text style={styles.sectionTitle}>Loueur</Text>
            <Field label="Société" value={process.env.GARAGE_NOM || "MyNextLevel"} />
            <Field label="Adresse" value="[Adresse Agence]" />
            <Field label="Agent" value={agentName || "Agent MyNextLevel"} />
          </View>
          <View style={styles.col}>
            <Text style={styles.sectionTitle}>Locataire</Text>
            <Field label="Nom complet" value={`${r.client_prenom} ${r.client_nom}`} />
            <Field label="Téléphone" value={r.client_telephone ?? "Non renseigné"} />
            <Field label="Email" value={r.client_email ?? "Non renseigné"} />
          </View>
        </View>

        {/* Véhicule */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Véhicule Loué</Text>
          <View style={styles.grid2}>
            <View style={styles.col}>
              <Field label="Marque & Modèle" value={`${r.marque} ${r.modele}`} />
              <Field label="Plaque d'immatriculation" value={r.immatriculation} />
            </View>
            <View style={styles.col}>
              <Field label="Couleur extérieure" value={r.couleur ?? "—"} />
              <Field label="Kilométrage de départ" value={formatKm(r.km_depart)} />
            </View>
          </View>
        </View>

        {/* Période */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Période de Location</Text>
          <View style={styles.grid2}>
            <View style={styles.col}>
              <Field label="Départ du véhicule" value={formatDateTime(r.date_debut)} />
            </View>
            <View style={styles.col}>
              <Field label="Retour prévu" value={formatDateTime(r.date_fin)} />
            </View>
          </View>
          {r.km_illimites && <Text style={styles.badge}>FORFAIT KILOMÉTRAGE ILLIMITÉ</Text>}
        </View>

        {/* Tarification */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tarification & Conditions</Text>
          <Field label="Prix base de la location" value={formatCurrency(r.prix_total)} />
          <Field label="Franchise assurance sinistre" value={formatCurrency(r.franchise_montant)} />
          
          <View style={styles.totalBox}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>TOTAL NET À PAYER</Text>
              <Text style={styles.totalValue}>{formatCurrency(r.prix_total)}</Text>
            </View>
          </View>
        </View>

        {/* Conditions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Conditions Générales Simplifiées</Text>
          <Text style={styles.conditions}>
            Par la signature de ce document, le locataire s'engage à utiliser le véhicule loué avec précaution et conformément à la législation routière en vigueur sur le territoire. Le véhicule est fourni plein de carburant et doit être restitué dans un état de propreté intérieur et extérieur identique au départ, avec le plein de carburant complété. En cas de non respect de l'heure de retour, une pénalité financière de CHF 50 par heure de retard sera exigée. En cas d'accident ou dommage avec responsabilité civile engagée, la franchise indiquée ci-dessus reste intégralement à la charge du locataire. Il est strictement interdit de fumer à l'intérieur de l'habitacle. La détention d'un permis de conduire physique et valide est obligatoire.
          </Text>
        </View>

        {/* Notes */}
        {r.notes && (
          <View style={[styles.section, { backgroundColor: "#fef3c7", padding: 8, borderRadius: 4 }]}>
            <Text style={[styles.sectionTitle, { backgroundColor: "transparent", padding: 0, marginBottom: 4, color: "#92400e" }]}>Remarques spécifiques</Text>
            <Text style={{ fontSize: 9, color: "#92400e" }}>{r.notes}</Text>
          </View>
        )}

        {/* Signatures Formelles */}
        <View style={styles.signatureSection}>
          <Text style={styles.signatureLabelMain}>SIGNATURES DES PARTIES</Text>
          <View style={styles.signatureContainer}>
            {/* Boîte Loueur */}
            <View style={styles.signBox}>
              <Text style={styles.signLabelTitle}>Le Loueur</Text>
              <Text style={styles.signLabelSubtitle}>MyNextLevel ({agentName})</Text>
              {agentSignatureUrl ? (
                <Image src={agentSignatureUrl} style={styles.signImage} />
              ) : null}
            </View>
            
            {/* Boîte Locataire */}
            <View style={styles.signBox}>
              <Text style={styles.signLabelTitle}>Le Locataire</Text>
              <Text style={styles.signLabelSubtitle}>Lu, validé et approuvé</Text>
              {signatureDataUrl ? (
                <Image src={signatureDataUrl} style={styles.signImage} />
              ) : null}
            </View>
          </View>
        </View>

        <Text style={styles.footer}>MyNextLevel · Document numérique sécurisé et certifié auto-généré · Réf. {numContrat}</Text>
      </Page>
    </Document>
  );
}
