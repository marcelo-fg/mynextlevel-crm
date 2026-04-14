"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { MessageSquare, User, Bot, Send, UserCheck, RefreshCw, Phone } from "lucide-react";
import Link from "next/link";

interface Conversation {
  id: string;
  telephone: string;
  statut: "bot" | "transfere_humain";
  etape: string;
  updated_at: string;
  client_id: string | null;
  client_prenom?: string;
  client_nom?: string;
}

interface Message {
  id: string;
  direction: "entrant" | "sortant";
  contenu: string;
  timestamp: string;
}

export function WhatsappWrapper() {
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  const loadConvs = useCallback(async () => {
    const { data } = await supabase
      .from("conversations_whatsapp")
      .select("*, clients:client_id(prenom, nom)")
      .order("updated_at", { ascending: false });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setConvs((data ?? []).map((c: any) => ({
      ...c,
      client_prenom: c.clients?.prenom,
      client_nom: c.clients?.nom,
    })));
    setLoading(false);
  }, []);

  const loadMessages = useCallback(async (convId: string) => {
    const { data } = await supabase
      .from("messages_whatsapp")
      .select("*")
      .eq("conversation_id", convId)
      .order("timestamp", { ascending: true });
    setMessages(data ?? []);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }, []);

  useEffect(() => { loadConvs(); }, [loadConvs]);

  useEffect(() => {
    if (!selected) return;
    loadMessages(selected.id);
    // Polling toutes les 5s
    const interval = setInterval(() => loadMessages(selected.id), 5000);
    return () => clearInterval(interval);
  }, [selected, loadMessages]);

  const handleSelect = (conv: Conversation) => {
    setSelected(conv);
    setMessages([]);
  };

  const handlePrendreEnMain = async () => {
    if (!selected) return;
    await supabase
      .from("conversations_whatsapp")
      .update({ statut: "transfere_humain" })
      .eq("id", selected.id);
    setSelected({ ...selected, statut: "transfere_humain" });
    loadConvs();
  };

  const handleSendReply = async () => {
    if (!reply.trim() || !selected || sending) return;
    setSending(true);
    try {
      // Envoie via notre API Next.js (qui appellera Twilio)
      const res = await fetch("/api/whatsapp-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: selected.id, message: reply, to: selected.telephone }),
      });
      
      if (!res.ok) {
        const errData = await res.json();
        alert(`Erreur d'envoi: ${errData.error || "Impossible d'envoyer le message"}`);
        return;
      }

      setReply("");
      await loadMessages(selected.id);
    } finally {
      setSending(false);
    }
  };

  const nbBot = convs.filter(c => c.statut === "bot").length;
  const nbHumain = convs.filter(c => c.statut === "transfere_humain").length;

  return (
    <div className="flex gap-6 h-[calc(100vh-140px)]">
      {/* Liste conversations */}
      <div className="w-80 flex flex-col gap-4 shrink-0">
        <div className="grid grid-cols-2 gap-3">
          <Card><CardContent className="py-3">
            <p className="text-xs text-gray-400">Bot actif</p>
            <p className="text-xl font-bold text-blue-600">{nbBot}</p>
          </CardContent></Card>
          <Card><CardContent className="py-3">
            <p className="text-xs text-gray-400">En attente</p>
            <p className="text-xl font-bold text-amber-600">{nbHumain}</p>
          </CardContent></Card>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-gray-700">Conversations ({convs.length})</p>
          <Button variant="ghost" size="sm" onClick={loadConvs}><RefreshCw className="h-4 w-4" /></Button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2">
          {loading ? Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
          )) : convs.map(conv => (
            <button
              key={conv.id}
              onClick={() => handleSelect(conv)}
              className={`w-full text-left rounded-xl border p-3 transition-all hover:border-blue-300 hover:bg-blue-50/50 ${selected?.id === conv.id ? "border-blue-400 bg-blue-50" : "border-gray-200 bg-white"}`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MessageSquare className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                  <span className="text-xs font-semibold truncate">
                    {conv.client_prenom ? `${conv.client_prenom} ${conv.client_nom}` : conv.telephone}
                  </span>
                </div>
                <Badge variant={conv.statut === "transfere_humain" ? "warning" : "info"} className="text-[10px] shrink-0">
                  {conv.statut === "transfere_humain" ? "👤 Humain" : "🤖 Bot"}
                </Badge>
              </div>
              {conv.client_prenom && (
                <p className="text-[10px] text-gray-400 font-mono">{conv.telephone}</p>
              )}
              <p className="text-[10px] text-gray-400 mt-1">{formatDateTime(conv.updated_at)}</p>
            </button>
          ))}
          {!loading && convs.length === 0 && (
            <div className="text-center text-gray-400 text-sm py-8">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 text-gray-300" />
              Aucune conversation
            </div>
          )}
        </div>
      </div>

      {/* Zone de chat */}
      <div className="flex-1 flex flex-col rounded-2xl border border-gray-200 bg-white overflow-hidden">
        {!selected ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-gray-400">
              <MessageSquare className="h-12 w-12 mx-auto mb-3 text-gray-200" />
              <p>Sélectionnez une conversation</p>
            </div>
          </div>
        ) : (
          <>
            {/* Header chat */}
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100">
                {selected.client_id ? <User className="h-5 w-5 text-green-600" /> : <Phone className="h-5 w-5 text-green-600" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900">
                  {selected.client_prenom ? `${selected.client_prenom} ${selected.client_nom}` : selected.telephone}
                </p>
                <p className="text-xs text-gray-400">{selected.telephone} · étape: {selected.etape}</p>
              </div>
              <div className="flex items-center gap-2">
                {selected.client_id && (
                  <Link href={`/clients/${selected.client_id}`}>
                    <Button variant="outline" size="sm">
                      <UserCheck className="h-4 w-4" />
                      Fiche client
                    </Button>
                  </Link>
                )}
                {selected.statut === "bot" && (
                  <Button size="sm" onClick={handlePrendreEnMain}>
                    <User className="h-4 w-4" />
                    Prendre en main
                  </Button>
                )}
                <Badge variant={selected.statut === "transfere_humain" ? "warning" : "info"}>
                  {selected.statut === "transfere_humain" ? "👤 Transféré" : "🤖 Bot actif"}
                </Badge>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.direction === "sortant" ? "justify-end" : "justify-start"}`}>
                  <div className={`flex items-end gap-2 max-w-[75%] ${msg.direction === "sortant" ? "flex-row-reverse" : ""}`}>
                    <div className={`flex h-7 w-7 items-center justify-center rounded-full shrink-0 ${msg.direction === "sortant" ? "bg-blue-100" : "bg-green-100"}`}>
                      {msg.direction === "sortant"
                        ? <Bot className="h-4 w-4 text-blue-600" />
                        : <User className="h-4 w-4 text-green-600" />}
                    </div>
                    <div className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${msg.direction === "sortant"
                      ? "bg-blue-600 text-white rounded-br-sm"
                      : "bg-gray-100 text-gray-800 rounded-bl-sm"}`}
                    >
                      {msg.contenu}
                      <p className={`text-[10px] mt-1 ${msg.direction === "sortant" ? "text-blue-200" : "text-gray-400"}`}>
                        {new Date(msg.timestamp).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input réponse manuelle */}
            <div className="px-5 py-4 border-t border-gray-100">
              {selected.statut === "transfere_humain" ? (
                <div className="flex gap-3">
                  <input
                    value={reply}
                    onChange={e => setReply(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && !e.shiftKey && handleSendReply()}
                    placeholder="Répondre au client…"
                    className="flex-1 rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  <Button onClick={handleSendReply} isLoading={sending} disabled={!reply.trim()}>
                    <Send className="h-4 w-4" />
                    Envoyer
                  </Button>
                </div>
              ) : (
                <p className="text-center text-xs text-gray-400 py-1">
                  Le bot gère cette conversation. Cliquez sur <strong>«&nbsp;Prendre en main&nbsp;»</strong> pour répondre manuellement.
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
