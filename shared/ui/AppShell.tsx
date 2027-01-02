import type { ReactNode } from "react";

export interface AppShellProps {
  sideNav: ReactNode;
  children: ReactNode;
}

export function AppShell({ sideNav, children }: AppShellProps) {
  return (
    <div className="ioda-app-shell">
      {sideNav}
      <main className="ioda-app-shell__main">
        <div className="ioda-app-shell__content">{children}</div>
      </main>
    </div>
  );
}
