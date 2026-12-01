import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "portal-button inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "button-brand button-filled",
        success: "button-success button-outline border",
        info: "button-info button-outline border",
        warning: "button-warning button-outline border",
        destructive: "button-danger button-filled",
        destructiveOutline: "button-danger button-outline border",
        pdf: "button-pdf button-outline border",
        excel: "button-excel button-outline border",
        export: "button-export button-outline border",
        upload: "button-upload button-filled",
        outline: "button-info button-outline border",
        secondary: "button-brand button-outline border",
        ghost: "button-brand button-ghost",
        link: "button-brand button-link underline-offset-4 hover:underline",
      },
      effect: {
        fill: "button-fill",
        // Backward-compatible file-action prop: every action now shares the fill sweep.
        glow: "button-fill",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      effect: "fill",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, effect, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, effect, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
