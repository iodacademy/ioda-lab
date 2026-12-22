import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconClassName?: string;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  iconClassName,
  type = "button",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const classes = [
    "ioda-btn",
    `ioda-btn--${variant}`,
    size === "sm" ? "ioda-btn--sm" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classes} {...props}>
      {iconClassName ? (
        <i className={`${iconClassName} ioda-btn__icon`} aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </button>
  );
}