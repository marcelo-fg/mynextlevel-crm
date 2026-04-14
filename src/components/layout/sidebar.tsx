"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, Car, CalendarRange, CreditCard,
  Tag, Bell, Settings, MessageSquare, MessageCircle,
} from "lucide-react";

const navItems = [
  { href: "/dashboard",     label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/clients",       label: "Clients",          icon: Users },
  { href: "/vehicules",     label: "Véhicules",        icon: Car },
  { href: "/reservations",  label: "Réservations",     icon: CalendarRange },
  { href: "/paiements",     label: "Paiements",        icon: CreditCard },
  { href: "/tarifs",        label: "Tarifs",           icon: Tag },
  { href: "/employes",      label: "Équipe",           icon: Users },
  { href: "/notifications", label: "Notifications",    icon: MessageSquare },
  { href: "/whatsapp",      label: "WhatsApp",         icon: MessageCircle, badge: true },
];

export function Sidebar() {
  const pathname = usePathname();
  const [waBadge, setWaBadge] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    async function load() {
      const { count } = await supabase
        .from("conversations_whatsapp")
        .select("id", { count: "exact", head: true })
        .eq("statut", "transfere_humain");
      setWaBadge(count ?? 0);
    }
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-gray-200 bg-white">
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 border-b border-gray-100 px-6">
        <div className="flex h-10 items-center justify-center">
          <img src="https://mynextlevel.ch/wp-content/uploads/2022/06/Logo-vecto.png" alt="MyNextLevel Logo" className="h-8 object-contain" />
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {navItems.map(({ href, label, icon: Icon, badge }) => {
            const isActive = pathname === href || pathname.startsWith(href + "/");
            const showBadge = badge && waBadge > 0;
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                    isActive
                      ? "bg-blue-50 text-blue-700"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  )}
                >
                  <Icon className={cn("h-4.5 w-4.5 shrink-0", isActive ? "text-blue-600" : "text-gray-400")} />
                  {label}
                  {showBadge && (
                    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">
                      {waBadge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="border-t border-gray-100 px-3 py-3 space-y-1">
        <Link
          href="/alertes"
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
            pathname === "/alertes"
              ? "bg-amber-50 text-amber-700"
              : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
          )}
        >
          <Bell className="h-4.5 w-4.5 text-gray-400" />
          Alertes
        </Link>
        <Link
          href="/parametres"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all"
        >
          <Settings className="h-4.5 w-4.5 text-gray-400" />
          Paramètres
        </Link>
      </div>
    </aside>
  );
}
