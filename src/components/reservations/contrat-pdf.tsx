"use client";

import { PDFViewer } from "@react-pdf/renderer";
import { ContratDocumentSigne, type ContratPDFProps } from "./contrat-document-signe";

export function ContratPDF({ reservation, signatureDataUrl }: ContratPDFProps) {
  return (
    <div className="p-4">
      <PDFViewer width="100%" height={600} className="rounded-lg">
        <ContratDocumentSigne reservation={reservation} signatureDataUrl={signatureDataUrl} />
      </PDFViewer>
    </div>
  );
}
