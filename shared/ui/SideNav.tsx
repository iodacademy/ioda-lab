"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import type { AcademyCode } from "./PageHeader";

export interface SideNavSimulatorItem {
  id: string;
  name: string;
  href: string;
  academy: AcademyCode;
}

export interface SideNavProps {
  adminName: string;
  adminCaption?: string;
  homeHref?: string;
  homeLabel?: string;
  simulators: ReadonlyArray<SideNavSimulatorItem>;
  activeHref?: string;
  footerAction?: ReactNode;
}

export function SideNav({
  adminName,
  adminCaption,
  homeHref = "/admin",
  homeLabel = "Beranda admin",
  simulators,
  activeHref,
  footerAction,
}: SideNavProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const panelId = useId();

  const currentPath = activeHref ?? pathname ?? "";
  const isHomeActive = currentPath === homeHref;

  const isSimulatorActive = (href: string): boolean => {
    return currentPath === href || currentPath.startsWith(`${href}/`);
  };

  const closeMobileMenu = () => {
    setMobileOpen(false);
  };

  return (
    <aside className="ioda-sidenav" aria-label="Navigasi admin">
      <div className="ioda-sidenav__mobile-bar">
        <Link
          href={homeHref}
          className="ioda-sidenav__brand-link"
          onClick={closeMobileMenu}
        >
          <span className="ioda-sidenav__brand-mark" aria-hidden="true">
            <i className="fa-solid fa-graduation-cap ioda-sidenav__brand-icon" />
          </span>
          <span className="ioda-sidenav__brand-wordmark">Ioda Academy</span>
        </Link>

        <button
          type="button"
          className="ioda-btn ioda-btn--secondary ioda-btn--sm"
          aria-expanded={mobileOpen}
          aria-controls={panelId}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          <i
            className={`fa-solid ${mobileOpen ? "fa-xmark" : "fa-bars"} ioda-btn__icon`}
            aria-hidden="true"
          />
          <span>{mobileOpen ? "Tutup" : "Menu"}</span>
        </button>
      </div>

      <div className="ioda-sidenav__desktop-brand">
        <Link href={homeHref} className="ioda-sidenav__brand-link">
          <span className="ioda-sidenav__brand-mark" aria-hidden="true">
            <i className="fa-solid fa-graduation-cap ioda-sidenav__brand-icon" />
          </span>
          <span className="ioda-sidenav__brand-wordmark">Ioda Academy</span>
        </Link>
      </div>

      <div
        id={panelId}
        className={`ioda-sidenav__panel ${mobileOpen ? "ioda-sidenav__panel--open" : ""}`}
      >
        <nav className="ioda-sidenav__nav" aria-label="Menu utama admin">
          <div className="ioda-sidenav__group">
            <ul className="ioda-sidenav__list">
              <li>
                <Link
                  href={homeHref}
                  className={`ioda-sidenav__link ${isHomeActive ? "ioda-sidenav__link--active" : ""}`}
                  aria-current={isHomeActive ? "page" : undefined}
                  onClick={closeMobileMenu}
                >
                  <i
                    className="fa-solid fa-house ioda-sidenav__icon"
                    aria-hidden="true"
                  />
                  <span className="ioda-sidenav__link-label">{homeLabel}</span>
                </Link>
              </li>
            </ul>
          </div>

          <div className="ioda-sidenav__group">
            <p className="ioda-sidenav__section-label">Simulator</p>
            {simulators.length > 0 ? (
              <ul className="ioda-sidenav__list">
                {simulators.map((sim) => {
                  const active = isSimulatorActive(sim.href);
                  return (
                    <li key={sim.id}>
                      <Link
                        href={sim.href}
                        prefetch={false}
                        className={`ioda-sidenav__link ${active ? "ioda-sidenav__link--active" : ""}`}
                        aria-current={active ? "page" : undefined}
                        onClick={closeMobileMenu}
                      >
                        <span
                          className={`ioda-academy-dot ioda-academy-dot--${sim.academy}`}
                          aria-hidden="true"
                        />
                        <span className="ioda-sidenav__link-label">
                          {sim.name}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="ioda-sidenav__empty">Belum ada simulator.</p>
            )}
          </div>
        </nav>

        <div className="ioda-sidenav__footer">
          <div className="ioda-sidenav__account">
            <span className="ioda-sidenav__avatar" aria-hidden="true">
              <i className="fa-regular fa-user ioda-sidenav__avatar-icon" />
            </span>
            <div className="ioda-sidenav__account-meta">
              <span className="ioda-sidenav__account-name">{adminName}</span>
              {adminCaption ? (
                <span className="ioda-sidenav__account-caption">
                  {adminCaption}
                </span>
              ) : null}
            </div>
          </div>

          {footerAction ? (
            <div className="ioda-sidenav__footer-action">{footerAction}</div>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
