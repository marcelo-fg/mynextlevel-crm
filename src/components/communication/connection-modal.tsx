"use client";

import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Mail, MessageCircle, AlertCircle } from "lucide-react";

interface ConnectionModalProps {
  type: "email" | "whatsapp";
  onClose: () => void;
  onSuccess: () => void;
}

export function ConnectionModal({ type, onClose, onSuccess }: ConnectionModalProps) {
  const [loading, setLoading] = useState(false);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (type === "email") {
      setLoading(true);
      window.location.href = "/api/auth/google";
    } else {
      // Pour WhatsApp, on attend l'implémentation
      onSuccess();
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose} title={`Connecter ${type === "email" ? "votre Email" : "WhatsApp Pro"}`} size="md">
      <div className="p-6">
        {type === "email" ? (
          <div className="flex flex-col items-center justify-center py-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 mb-4">
              <Mail className="h-8 w-8 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Connexion Google Workspace</h3>
            <p className="text-sm text-gray-500 mb-6">
              Connectez votre compte Gmail ou Google Workspace pour synchroniser vos emails professionnels directement dans le CRM.
            </p>
            <Button 
              type="button" 
              onClick={handleConnect} 
              isLoading={loading}
              className="w-full bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 flex items-center justify-center gap-3 h-12"
            >
              {!loading && (
                <svg className="h-5 w-5" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
              )}
              Se connecter avec Google
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-2 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 mb-4">
              <MessageCircle className="h-8 w-8 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Configuration WhatsApp API</h3>
            <div className="text-sm text-gray-600 space-y-3 text-left bg-gray-50 p-5 rounded-xl border border-gray-200 w-full">
              <p className="font-medium text-gray-800">Pour activer WhatsApp Pro via l'API officielle Meta Cloud :</p>
              <ol className="list-decimal list-inside space-y-2 ml-1">
                <li>Allez sur <a href="https://developers.facebook.com/" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-medium">Meta for Developers</a>.</li>
                <li>Sélectionnez votre application WhatsApp Business.</li>
                <li>Générez un <strong>Token d'accès permanent</strong>.</li>
                <li>Copiez le <strong>Phone Number ID</strong>.</li>
                <li>Copiez le <strong>WhatsApp Business Account ID</strong>.</li>
              </ol>
              <div className="mt-4 pt-4 border-t border-gray-200">
                <p className="font-semibold text-gray-900 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  Veuillez transmettre ces informations à votre développeur pour qu'il configure le webhook sécurisé.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-6 mt-2">
          <Button type="button" variant={type === "email" ? "ghost" : "primary"} onClick={onClose}>
            {type === "email" ? "Annuler" : "J'ai compris"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
