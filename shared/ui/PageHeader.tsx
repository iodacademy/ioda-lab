export type AcademyCode = "law" | "sco" | "hcd" | "qar" | "hse";

export interface PageHeaderProps {
  simulatorName: string;
  academyLabel?: string;
  academy?: AcademyCode;
  caseTitle?: string;
  openInNewTabHref?: string;
}

export function PageHeader({
  simulatorName,
  academyLabel,
  academy,
  caseTitle,
  openInNewTabHref,
}: PageHeaderProps) {
  const dotClass = academy
    ? `ioda-academy-dot ioda-academy-dot--${academy}`
    : "ioda-academy-dot";

  return (
    <header className="ioda-page-header">
      <div className="ioda-page-header__meta">
        <div className="ioda-page-header__eyebrow">
          <span className={dotClass} aria-hidden="true" />
          <span>{academyLabel ?? "Ioda Lab"}</span>
        </div>
        <h1 className="ioda-page-header__title">{simulatorName}</h1>
        {caseTitle ? (
          <p className="ioda-page-header__case">{caseTitle}</p>
        ) : null}
      </div>

      {openInNewTabHref ? (
        <a
          href={openInNewTabHref}
          target="_blank"
          rel="noopener noreferrer"
          className="ioda-btn ioda-btn--secondary"
        >
          <i
            className="fa-solid fa-up-right-from-square ioda-btn__icon"
            aria-hidden="true"
          />
          <span>Buka di tab baru</span>
        </a>
      ) : null}
    </header>
  );
}