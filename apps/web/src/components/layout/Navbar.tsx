"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { USE_MOCKS } from "@/lib/api/client";
import { Badge } from "@/components/ui/Badge";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Overview & Pricing" },
  { href: "/playground", label: "Live Playground" },
  { href: "/dashboard", label: "Control Plane" },
  { href: "/docs", label: "Docs" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="text-lg tracking-tight">
            Agent<span className="text-[#7C3AED]">Ready</span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#F5F3FF] text-[#7C3AED]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Badge variant={USE_MOCKS ? "amber" : "green"}>
            {USE_MOCKS ? "Mock Fixture Mode" : "Live FastAPI Connected"}
          </Badge>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}