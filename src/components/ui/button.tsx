"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-lime-300 text-zinc-950 hover:bg-lime-200 focus-visible:outline-lime-300",
        secondary: "bg-zinc-800 text-zinc-100 hover:bg-zinc-700 focus-visible:outline-zinc-500",
        outline: "border border-zinc-700 bg-transparent text-zinc-100 hover:bg-zinc-800",
        ghost: "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 px-5 text-base",
        icon: "h-10 w-10 px-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

/**
 * Inside a form, a submit button locks while the form's server action runs and
 * the button that was clicked shows a spinner, so a slow request is visible and
 * a second click cannot send it again.
 */
export function Button({ className, variant, size, disabled, children, ...props }: ButtonProps) {
  const { pending, data } = useFormStatus();
  const isSubmit = props.type === "submit";
  const busy = isSubmit && pending;
  // The clicked submit button's own name/value is part of the submitted data.
  const clicked = busy && (!props.name || data?.get(props.name) === String(props.value ?? ""));

  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...props}
    >
      {clicked ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden /> : null}
      {clicked && size === "icon" ? null : children}
    </button>
  );
}
