import { cn } from "@/lib/utils";

type BadgeVariant = "purple" | "green" | "amber" | "red" | "slate" | "dark";

const VARIANTS: Record<BadgeVariant, string> = {
  purple: "bg-[#F5F3FF] text-[#7C3AED] border-[#DDD6FE]",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-rose-50 text-rose-700 border-rose-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
  dark: "bg-[#1E1B3A] text-purple-200 border-purple-500/40",
};

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = "slate", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight",
        VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  );
}