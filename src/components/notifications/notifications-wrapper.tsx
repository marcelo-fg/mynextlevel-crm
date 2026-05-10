"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableHead, TableBody, TableRow, TableTh, TableTd } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { Plus, RefreshCw, Send, MessageSquare } from "lucide-react";

type StatutNotif = "en_attente" | "envoye" | "echec";
type TypeNotif = "rappel_revision" | "rappel_ct" | "fin_location" | "confirmation_reservation";
type CanalNotif = "sms" | "whatsapp" | "email";

interface NotifRow {
  id: string;
  type: TypeNotif;
  message: string;
  canal: CanalNotif;
  statut: StatutNotif;
  date_envoi_prevu: string;
  date_envoye: string | null;
  created_at: string;
  client_prenom?: string;
  client_nom?: string;
  client_telephone?: string;
}

const typeLabels: Record<TypeNotif, string> = {
  rappel_revision: "Révision",
  rappel_ct: "Contrôle technique",
  fin_location: "Fin de location",
  confirmation_reservation: "Confirmation",
};

const canalLabels: Record<CanalNotif, string> = {
  sms: "SMS",
  whatsapp: "WhatsApp",
  email: "Email",
};

const statutConfig: Record<StatutNotif, { label: string; variant: "success" | "danger" | "warning" }> = {
  en_attente: { label: "En attente", variant: "warning" },
  envoye:     { label: "Envoyé",     variant: "success" },
  echec:      { label: "Échec",      variant: "danger" },
};

interface ManualNotifForm {
  client_id: string;
  message: string;
  canal: CanalNotif;
}

export function NotificationsWrapper() {
  const [notifs, setNotifs] = useState<NotifRow[]>([]);
  const [clients, setClients] = useState<{ id: string; nom: string; prenom: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatut, setFilterStatut] = useState<StatutNotif | "tous">("tous");
  const [filterType, setFilterType] = useState<TypeNotif | "tous">("tous");
  const [showManual, setShowManual] = useState(false);
  const [form, setForm] = useState<ManualNotifForm>({ client_id: "", message: "", canal: "sms" });
  const [sending, setSending] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const supabase = createClient();

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase
      .from("notifications")
      .select("*, clients:client_id(prenom, nom, telephone)")
      .order("created_at", { ascending: false })
      .limit(200);

    if (filterStatut !== "tous") q = q.eq("statut", filterStatut);
    if (filterType !== "tous") q = q.eq("type", filterType);

    const { data } = await q;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setNotifs((data ?? []).map((n: any) => ({
      ...n,
      client_prenom: n.clients?.prenom,
      client_nom: n.clients?.nom,
      client_telephone: n.clients?.telephone,
    })));
    setLoading(false);
  }, [filterStatut, filterType]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    supabase.from("clients").select("id, nom, prenom").order("nom").then(({ data }) => {
      setClients(data ?? []);
    });
  }, []);

  const handleResend = async (notif: NotifRow) => {
    setSending(notif.id);
    await fetch("/api/resend-notification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: notif.id }),
    });
    await load();
    setSending(null);
  };

  const handleCreateManual = async () => {
    if (!form.client_id || !form.message) return;
    setSaving(true);
    await supabase.from("notifications").insert({
      type: "confirmation_reservation",
      client_id: form.client_id,
      message: form.message,
      canal: form.canal,
      statut: "en_attente",
      date_envoi_prevu: new Date().toISOString(),
    });
    setShowManual(false);
    setForm({ client_id: "", message: "", canal: "sms" });
    await load();
    setSaving(false);
  };

  const enAttente = notifs.filter(n => n.statut === "en_attente").length;
  const envoyes   = notifs.filter(n => n.statut === "envoye").length;
  const echecs    = notifs.filter(n => n.statut === "echec").length;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card><CardContent className="py-4">
          <p className="text-xs text-gray-400">En attente</p>
          <p className="text-2xl font-bold text-amber-600">{enAttente}</p>
        </CardContent></Card>
        <Card><CardContent className="py-4">
          <p className="text-xs text-gray-400">Envoyées</p>
          <p className="text-2xl font-bold text-green-600">{envoyes}</p>
        </CardContent></Card>
        <Card><CardContent className="py-4">
          <p className="text-xs text-gray-400">Échecs</p>
          <p className="text-2xl font-bold text-red-600">{echecs}</p>
        </CardContent></Card>
      </div>

      {/* Filtres + actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={filterStatut}
          onChange={(e) => setFilterStatut(e.target.value as StatutNotif | "tous")}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
        >
          <option value="tous">Tous les statuts</option>
          <option value="en_attente">En attente</option>
          <option value="envoye">Envoyé</option>
          <option value="echec">Échec</option>
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as TypeNotif | "tous")}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
        >
          <option value="tous">Tous les types</option>
          <option value="rappel_ct">Contrôle technique</option>
          <option value="rappel_revision">Révision</option>
          <option value="fin_location">Fin de location</option>
          <option value="confirmation_reservation">Confirmation</option>
        </select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={load}>
            <RefreshCw className="h-4 w-4" />
            Actualiser
          </Button>
          <Button onClick={() => setShowManual(true)}>
            <Plus className="h-4 w-4" />
            Notification manuelle
          </Button>
        </div>
      </div>

      {/* Liste */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-gray-400" />
            Notifications ({notifs.length})
          </CardTitle>
        </CardHeader>
        <Table>
          <TableHead>
            <TableRow>
              <TableTh>Client</TableTh>
              <TableTh>Type</TableTh>
              <TableTh>Canal</TableTh>
              <TableTh>Message</TableTh>
              <TableTh>Prévu le</TableTh>
              <TableTh>Statut</TableTh>
              <TableTh>&nbsp;</TableTh>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableTd key={j}><div className="h-4 bg-gray-100 rounded animate-pulse" /></TableTd>
                  ))}
                </TableRow>
              ))
            ) : notifs.length === 0 ? (
              <TableRow>
                <TableTd colSpan={7} className="text-center text-gray-400 py-12">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  Aucune notification
                </TableTd>
              </TableRow>
            ) : notifs.map((n) => (
              <TableRow key={n.id}>
                <TableTd>
                  <div className="font-medium text-sm">{n.client_prenom} {n.client_nom}</div>
                  {n.client_telephone && <div className="text-xs text-gray-400">{n.client_telephone}</div>}
                </TableTd>
                <TableTd><span className="text-xs">{typeLabels[n.type]}</span></TableTd>
                <TableTd><Badge variant="neutral">{canalLabels[n.canal]}</Badge></TableTd>
                <TableTd className="max-w-xs">
                  <p className="text-xs text-gray-600 truncate">{n.message}</p>
                </TableTd>
                <TableTd className="text-xs">{formatDateTime(n.date_envoi_prevu)}</TableTd>
                <TableTd>
                  <Badge variant={statutConfig[n.statut].variant}>{statutConfig[n.statut].label}</Badge>
                </TableTd>
                <TableTd>
                  {n.statut === "echec" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleResend(n)}
                      isLoading={sending === n.id}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Renvoyer
                    </Button>
                  )}
                </TableTd>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Modal notification manuelle */}
      <Modal isOpen={showManual} onClose={() => setShowManual(false)} title="Créer une notification" size="md">
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Client *</label>
            <select
              value={form.client_id}
              onChange={(e) => setForm(f => ({ ...f, client_id: e.target.value }))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="">Sélectionner un client…</option>
              {clients.map(c => (
                <option key={c.id} value={c.id}>{c.prenom} {c.nom}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Canal</label>
            <select
              value={form.canal}
              onChange={(e) => setForm(f => ({ ...f, canal: e.target.value as CanalNotif }))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
            >
              <option value="sms">SMS</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Message *</label>
            <textarea
              value={form.message}
              onChange={(e) => setForm(f => ({ ...f, message: e.target.value }))}
              rows={4}
              placeholder="Votre message…"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-blue-400 focus:outline-none resize-none"
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setShowManual(false)}>Annuler</Button>
            <Button onClick={handleCreateManual} isLoading={saving} disabled={!form.client_id || !form.message}>
              <Send className="h-4 w-4" />
              Créer la notification
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
