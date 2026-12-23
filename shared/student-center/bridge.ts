import type { SimulatorResultPayload } from "../simulator/types";

// Nama event sementara (stub); sesuaikan jika Brief Proyek Ioda Lab menetapkan kontrak lain.
export const MESSAGE_TYPES = {
  SAVE_RESULT: "IODA_SAVE_RESULT",
  LAST_RESULT: "IODA_LAST_RESULT",
  RESET_RESULT: "IODA_RESET_RESULT",
} as const;

export function getStudentCenterOrigin(): string | null {
  const origin = process.env.NEXT_PUBLIC_STUDENT_CENTER_ORIGIN?.trim();
  return origin ? origin : null;
}

export function isInIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function sendSaveResult(payload: SimulatorResultPayload): boolean {
  const targetOrigin = getStudentCenterOrigin();
  if (!isInIframe() || !targetOrigin) return false;
  window.parent.postMessage(
    { type: MESSAGE_TYPES.SAVE_RESULT, payload },
    targetOrigin
  );
  return true;
}

export function sendResetResult(simulatorId: string, caseId: string): boolean {
  const targetOrigin = getStudentCenterOrigin();
  if (!isInIframe() || !targetOrigin) return false;
  window.parent.postMessage(
    { type: MESSAGE_TYPES.RESET_RESULT, payload: { simulatorId, caseId } },
    targetOrigin
  );
  return true;
}

export function listenLastResult(
  onReceive: (payload: SimulatorResultPayload | null) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const allowedOrigin = getStudentCenterOrigin();

  const handler = (event: MessageEvent) => {
    if (!allowedOrigin || event.origin !== allowedOrigin) return;
    const data = event.data as
      | { type?: string; payload?: SimulatorResultPayload | null }
      | undefined;
    if (data?.type !== MESSAGE_TYPES.LAST_RESULT) return;
    onReceive(data.payload ?? null);
  };

  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}