"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Dumbbell,
  CalendarDays,
  Utensils,
  TrendingUp,
  ClipboardCheck,
  LogOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const links = [
  { href: "/hoy", label: "Hoy", icon: Dumbbell },
  { href: "/rutina", label: "Rutina", icon: CalendarDays },
  { href: "/menu", label: "Menú", icon: Utensils },
  { href: "/checkin", label: "Check-in", icon: ClipboardCheck },
  { href: "/progreso", label: "Progreso", icon: TrendingUp },
];

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-20 bg-neutral-950/90 backdrop-blur border-b border-neutral-800 px-4 h-14 flex items-center justify-between">
        <span className="font-semibold tracking-tight text-white">Coach</span>
        <button
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white px-2.5 py-1.5 rounded-lg border border-neutral-800"
        >
          <LogOut className="w-3.5 h-3.5" />
          Salir
        </button>
      </header>

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-neutral-950/95 backdrop-blur border-t border-neutral-800">
        <div className="max-w-lg mx-auto grid grid-cols-5 h-16">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] transition ${
                  active ? "text-white font-medium" : "text-neutral-500"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}