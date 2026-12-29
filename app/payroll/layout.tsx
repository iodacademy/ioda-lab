import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DemoTourProvider } from "@/simulators/payroll/components/DemoTourProvider";
import { SIMULATOR_NAME } from "@/simulators/payroll/constants";

export const metadata: Metadata = {
  title: {
    absolute: `${SIMULATOR_NAME} · Ioda Lab`,
  },
};

export default function PayrollLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return <DemoTourProvider>{children}</DemoTourProvider>;
}
