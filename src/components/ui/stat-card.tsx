import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color?: "blue" | "green" | "amber" | "red" | "purple";
  subtitle?: string;
}

const colorMap = {
  blue:   { bg: "bg-blue-50",   icon: "text-blue-600",   border: "border-blue-100" },
  green:  { bg: "bg-green-50",  icon: "text-green-600",  border: "border-green-100" },
  amber:  { bg: "bg-amber-50",  icon: "text-amber-600",  border: "border-amber-100" },
  red:    { bg: "bg-red-50",    icon: "text-red-600",    border: "border-red-100" },
  purple: { bg: "bg-purple-50", icon: "text-purple-600", border: "border-purple-100" },
};

export function StatCard({ title, value, icon: Icon, color = "blue", subtitle }: StatCardProps) {
  const c = colorMap[color];
  return (
    <div className={cn("rounded-xl border bg-white p-5 shadow-sm flex items-center gap-4", c.border)}>
      <div className={cn("rounded-xl p-3", c.bg)}>
        <Icon className={cn("h-6 w-6", c.icon)} />
      </div>
      <div>
        <p className="text-sm text-gray-500">{title}</p>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}
