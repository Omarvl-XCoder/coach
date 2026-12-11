"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Dumbbell,
  CalendarDays,
  Utensils,
  TrendingUp,
  ClipboardCheck,
  HeartPulse,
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
      <header className="sticky top-0 z-30 bg-black/75 backdrop-blur-xl px-4 h-14 flex items-center justify-between">
        <div className="max-w-lg mx-auto w-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
            <span className="text-[17px] font-bold tracking-[-0.03em] text-white">
              Coach
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/actividad"
              aria-current={pathname.startsWith("/actividad") ? "page" : undefined}
              className={`tactile inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full ${
                pathname.startsWith("/actividad")
                  ? "bg-white text-black font-semibold"
                  : "bg-[var(--surface-2)] text-[var(--ink-secondary)] hover:text-white"
              }`}
            >
              <HeartPulse
                className={`w-3.5 h-3.5 ${
                  pathname.startsWith("/actividad")
                    ? "text-black"
                    : "text-[var(--accent-danger)]"
                }`}
              />
              Actividad
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              className="tactile inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-white px-3 py-1.5 rounded-full bg-[var(--surface-2)]"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Navegación principal"
        className="fixed bottom-0 inset-x-0 z-30 ios-glass pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 pt-2 px-1.5">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`tactile flex flex-col items-center justify-center gap-1 py-1.5 rounded-2xl text-[11px] min-h-[48px] ${
                  active
                    ? "text-white font-semibold"
                    : "text-[var(--ink-secondary)] hover:text-white"
                }`}
              >
                <span
                  className={`flex items-center justify-center w-11 h-7 rounded-full transition-colors duration-150 ${
                    active ? "bg-white text-black" : "bg-transparent"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.4 : 1.9} />
                </span>
                <span className="leading-none">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}