import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "primary" | "secondary" | "gold" | "outline" | "genre" | "genreActive";
}

export const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant = "default", ...props }, ref) => {
    const baseStyles =
      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors select-none border-0";

    const variantStyles = {
      default:
        "bg-elevated text-muted-foreground",
      primary:
        "bg-primary text-primary-foreground font-semibold",
      secondary:
        "bg-elevated text-foreground",
      gold:
        "bg-elevated text-foreground font-semibold",
      outline:
        "bg-elevated/60 text-foreground",
      genre:
        "bg-elevated text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer py-1 px-3 rounded-full text-xs transition-colors",
      genreActive:
        "bg-primary text-primary-foreground font-semibold cursor-pointer py-1 px-3 rounded-full text-xs",
    };

    return (
      <div
        ref={ref}
        className={cn(baseStyles, variantStyles[variant], className)}
        {...props}
      />
    );
  }
);
Badge.displayName = "Badge";
