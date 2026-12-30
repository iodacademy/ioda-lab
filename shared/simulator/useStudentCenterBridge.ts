"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  getStudentCenterOrigin,
  isInIframe,
  listenLastResult,
  sendResetResult,
  sendSaveResult,
} from "@/shared/student-center";
import type { SimulatorStorage } from "./storage";
import type { SimulatorResultPayload } from "./types";

const subscribeNoop = () => () => {};

function getHasValidOrigin(): boolean {
  return getStudentCenterOrigin() !== null;
}

export interface UseStudentCenterBridgeOptions {
  simulatorId: string;
  storage?: SimulatorStorage;
  onLastResult?: (payload: SimulatorResultPayload | null) => void;
}

export interface UseStudentCenterBridgeReturn {
  lastResult: SimulatorResultPayload | null;
  inIframe: boolean;
  hasValidOrigin: boolean;
  canSync: boolean;
  isSaved: boolean;
  saveError: string | undefined;
  saveResult: (payload: SimulatorResultPayload) => boolean;
  resetResult: (caseId: string) => boolean;
  clearLocalProgress: () => void;
  clearFeedback: () => void;
}

export function useStudentCenterBridge({
  simulatorId,
  storage,
  onLastResult,
}: UseStudentCenterBridgeOptions): UseStudentCenterBridgeReturn {
  const inIframe = useSyncExternalStore(
    subscribeNoop,
    isInIframe,
    () => false
  );
  const hasValidOrigin = useSyncExternalStore(
    subscribeNoop,
    getHasValidOrigin,
    () => false
  );

  const [lastResult, setLastResult] = useState<SimulatorResultPayload | null>(
    null
  );
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | undefined>(undefined);

  const onLastResultRef = useRef(onLastResult);

  useEffect(() => {
    onLastResultRef.current = onLastResult;
  }, [onLastResult]);

  useEffect(() => {
    if (!simulatorId) return;
    return listenLastResult((payload) => {
      if (payload && payload.simulatorId !== simulatorId) return;
      setLastResult(payload);
      onLastResultRef.current?.(payload);
    });
  }, [simulatorId]);

  const clearLocalProgress = useCallback(() => {
    storage?.clearAll();
    setIsSaved(false);
    setSaveError(undefined);
  }, [storage]);

  const clearFeedback = useCallback(() => {
    setIsSaved(false);
    setSaveError(undefined);
  }, []);

  const saveResult = useCallback(
    (payload: SimulatorResultPayload): boolean => {
      const sent = sendSaveResult(payload);
      if (!sent) {
        if (!isInIframe()) {
          setSaveError(
            "Hasil tidak dapat disimpan karena simulator dibuka di luar Student Center. Buka kembali melalui Student Center untuk menyimpan nilai."
          );
        } else {
          setSaveError(
            "Alamat tujuan Student Center belum dikonfigurasi dengan benar. Hubungi tim admin jika kendala ini berlanjut."
          );
        }
        return false;
      }

      storage?.clearAll();
      setLastResult(payload);
      setIsSaved(true);
      setSaveError(undefined);
      return true;
    },
    [storage]
  );

  const resetResult = useCallback(
    (caseId: string): boolean => {
      const sent = sendResetResult(simulatorId, caseId);
      if (!sent) {
        if (!isInIframe()) {
          setSaveError(
            "Reset hasil di Student Center tidak tersedia saat halaman dibuka di luar Student Center."
          );
        } else {
          setSaveError(
            "Alamat tujuan Student Center belum dikonfigurasi dengan benar. Hubungi tim admin jika kendala ini berlanjut."
          );
        }
        return false;
      }

      storage?.clearAll();
      setLastResult(null);
      setIsSaved(false);
      setSaveError(undefined);
      return true;
    },
    [simulatorId, storage]
  );

  return {
    lastResult,
    inIframe,
    hasValidOrigin,
    canSync: inIframe && hasValidOrigin,
    isSaved,
    saveError,
    saveResult,
    resetResult,
    clearLocalProgress,
    clearFeedback,
  };
}