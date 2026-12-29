import { WorkspaceClient } from "@/simulators/payroll/components/WorkspaceClient";

export interface PayrollWorkspaceStepPageProps {
  params: Promise<{
    caseId: string;
    step: string;
  }>;
}

export default async function PayrollWorkspaceStepPage({
  params,
}: PayrollWorkspaceStepPageProps) {
  const { caseId, step } = await params;
  return (
    <WorkspaceClient
      caseId={decodeURIComponent(caseId)}
      stepSlug={decodeURIComponent(step)}
    />
  );
}
