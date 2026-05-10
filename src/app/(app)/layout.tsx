import { Sidebar } from "@/components/layout/sidebar";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full">
      <div className="hidden md:block">
        <Sidebar />
      </div>
      <main className="md:ml-64 flex-1 flex flex-col min-h-screen w-full">
        {children}
      </main>
    </div>
  );
}
