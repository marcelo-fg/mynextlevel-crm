"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, MessageCircle, Inbox, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";
import { ConnectionModal } from "./connection-modal";

interface CommunicationWrapperProps {
  initialAccounts?: {
    email: boolean;
    whatsapp: boolean;
  };
}

export function CommunicationWrapper({ initialAccounts }: CommunicationWrapperProps) {
  const searchParams = useSearchParams();
  const [showConnectionModal, setShowConnectionModal] = useState<"email" | "whatsapp" | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  
  const [connectedAccounts, setConnectedAccounts] = useState({
    email: initialAccounts?.email || false,
    whatsapp: initialAccounts?.whatsapp || false
  });

  useEffect(() => {
    const success = searchParams.get('success');
    const error = searchParams.get('error');

    if (success === 'email_connected') {
      setStatusMessage({ type: 'success', text: 'Compte Gmail connecté avec succès !' });
      // Remove query param from url visually
      window.history.replaceState({}, '', '/communication');
    } else if (error) {
      setStatusMessage({ type: 'error', text: `Erreur lors de la connexion : ${error}` });
      window.history.replaceState({}, '', '/communication');
    }
  }, [searchParams]);

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div className={`p-4 rounded-md flex items-center gap-3 ${statusMessage.type === 'success' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
          {statusMessage.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          <p className="font-medium">{statusMessage.text}</p>
        </div>
      )}

      {/* Settings / Accounts Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-medium flex items-center gap-2">
              <Mail className="h-5 w-5 text-gray-500" />
              Email Professionnel
            </CardTitle>
            {connectedAccounts.email ? (
              <span className="flex h-2 w-2 rounded-full bg-green-500" />
            ) : (
              <span className="flex h-2 w-2 rounded-full bg-red-500" />
            )}
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-500 mb-4">
              {connectedAccounts.email 
                ? "Votre boîte email est synchronisée." 
                : "Connectez votre adresse email pour recevoir et envoyer des messages depuis le CRM."}
            </p>
            <Button 
              variant={connectedAccounts.email ? "outline" : "primary"}
              onClick={() => setShowConnectionModal("email")}
            >
              {connectedAccounts.email ? "Gérer la connexion" : "Connecter mon Email"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-medium flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-green-500" />
              WhatsApp Business
            </CardTitle>
            {connectedAccounts.whatsapp ? (
              <span className="flex h-2 w-2 rounded-full bg-green-500" />
            ) : (
              <span className="flex h-2 w-2 rounded-full bg-red-500" />
            )}
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-500 mb-4">
              {connectedAccounts.whatsapp 
                ? "Votre compte WhatsApp Business est synchronisé." 
                : "Connectez WhatsApp pour centraliser vos discussions avec les clients."}
            </p>
            <Button 
              variant={connectedAccounts.whatsapp ? "outline" : "primary"}
              onClick={() => setShowConnectionModal("whatsapp")}
            >
              {connectedAccounts.whatsapp ? "Gérer la connexion" : "Connecter WhatsApp Pro"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Inbox Placeholder */}
      <Card className="h-[500px] flex flex-col items-center justify-center border-dashed border-2 bg-gray-50/50">
        <div className="text-center max-w-md">
          <div className="flex justify-center mb-4">
            <div className="relative">
              <Inbox className="h-16 w-16 text-gray-300" />
              <Sparkles className="absolute -top-2 -right-2 h-6 w-6 text-blue-400 animate-pulse" />
            </div>
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Boîte de réception unifiée</h3>
          <p className="text-gray-500 mb-6 text-sm">
            Connectez vos comptes ci-dessus pour centraliser toutes vos communications. L'intelligence artificielle filtrera et triera automatiquement vos messages entrants.
          </p>
          {(connectedAccounts.email || connectedAccounts.whatsapp) && (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 rounded-full text-sm font-medium border border-green-200">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
              </span>
              En attente de synchronisation backend...
            </div>
          )}
        </div>
      </Card>

      {showConnectionModal && (
        <ConnectionModal 
          type={showConnectionModal} 
          onClose={() => setShowConnectionModal(null)}
          onSuccess={() => {
            setConnectedAccounts(prev => ({ ...prev, [showConnectionModal]: true }));
            setShowConnectionModal(null);
          }}
        />
      )}
    </div>
  );
}
