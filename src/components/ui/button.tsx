import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "gold" | "danger";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 select-none active:scale-[0.98] border-0";

    const variantStyles = {
      primary:
        "bg-primary text-primary-foreground hover:opacity-90 font-semibold",
      secondary:
        "bg-elevated text-foreground hover:bg-accent",
      outline:
        "bg-elevated/70 text-foreground hover:bg-accent",
      ghost:
        "bg-transparent text-muted-foreground hover:text-foreground hover:bg-elevated",
      gold:
        "bg-primary text-primary-foreground hover:opacity-90 font-semibold",
      danger:
        "bg-rose-600 text-white hover:bg-rose-500",
    };

    const sizeStyles = {
      sm: "h-8 px-3.5 text-xs rounded-full gap-1.5",
      md: "h-10 px-4 text-sm rounded-full gap-2",
      lg: "h-11 px-6 text-sm rounded-full gap-2",
      icon: "h-10 w-10 rounded-full p-0 flex items-center justify-center",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variantStyles[variant], sizeStyles[size], className)}
        {...props}
      >
        {isLoading ? (
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : null}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
