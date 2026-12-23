import type { ReactNode } from "react";

export type CalloutTone = "info" | "warning" | "success" | "danger";

const ICON_BY_TONE: Record<CalloutTone, string> = {
  info: "fa-solid fa-circle-info",
  warning: "fa-solid fa-triangle-exclamation",
  success: "fa-solid fa-circle-check",
  danger: "fa-solid fa-circle-xmark",
};

export interface CalloutProps {
  tone?: CalloutTone;
  title?: string;
  children: ReactNode;
}

export function Callout({ tone = "info", title, children }: CalloutProps) {
  return (
    <div
      className={`ioda-callout ioda-callout--${tone}`}
      role={tone === "danger" ? "alert" : "status"}
    >
      <i
        className={`${ICON_BY_TONE[tone]} ioda-callout__icon`}
        aria-hidden="true"
      />
      <div className="ioda-callout__content">
        {title ? <strong className="ioda-callout__title">{title}</strong> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}