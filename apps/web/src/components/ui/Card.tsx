import { cn } from "@/lib/utils";

interface CardProps {
  children: React.ReactNode;
  variant?: "light" | "surface" | "dark" | "purple";
  className?: string;
}

const CARD_STYLES = {
  light: "bg-white border border-slate-200 text-slate-900",
  surface: "bg-[#F8FAFC] border border-slate-200 text-slate-900",
  purple: "bg-[#F5F3FF] border-2 border-[#7C3AED] text-slate-900",
  dark: "bg-[#111022] border border-[#7C3AED]/60 text-slate-100",
};

export function Card({ children, variant = "surface", className }: CardProps) {
  return (
    <div className={cn("rounded-2xl p-5 shadow-xs", CARD_STYLES[variant], className)}>
      {children}
    </div>
  );
}