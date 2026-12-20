import * as React from "react";
import { cn } from "@/lib/utils";

type Varian = "utama" | "garis" | "hantu" | "bahaya";
const VARIAN: Record<Varian, string> = {
  utama: "bg-primary text-primary-foreground hover:bg-zinc-800",
  garis: "border border-input bg-card hover:bg-accent",
  hantu: "hover:bg-accent",
  bahaya: "border border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  varian?: Varian;
  ukuran?: "sm" | "md";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, varian = "utama", ukuran = "md", type = "button", ...props }, ref) => (
  <button
    ref={ref}
    type={type}
    className={cn(
      "inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      ukuran === "sm" ? "min-h-9 px-3 text-[13px]" : "min-h-11 px-4 text-sm",
      VARIAN[varian],
      className,
    )}
    {...props}
  />
));
Button.displayName = "Button";
