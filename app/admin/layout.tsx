import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/shared/ui/app-shell.css";

export const metadata: Metadata = {
  title: "Admin",
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return <>{children}</>;
}
