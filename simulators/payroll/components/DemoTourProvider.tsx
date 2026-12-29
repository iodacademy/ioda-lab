"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  DEMO_TOUR_STEPS,
  DEMO_TOUR_TOTAL_STEPS,
  resolvePostDemoRoute,
  type DemoTourDrawerKind,
  type DemoTourStep,
} from "../data/demo-tour";
import {
  applyFinishDemoToMeta,
  savePayrollMeta,
  subscribePayrollReset,
  usePayrollMeta,
} from "../storage";
import { DemoTourOverlay } from "./DemoTourOverlay";

export interface DemoTourContextValue {
  isActive: boolean;
  stepIndex: number;
  currentStep: DemoTourStep | null;
  activeDrawer: DemoTourDrawerKind;
  isFirstRun: boolean;
  startTour: (fromIndex?: number) => void;
  maybeAutoStartFirstTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  closeTour: () => void;
  finishTour: () => void;
}

const DemoTourContext = createContext<DemoTourContextValue | null>(null);

export type TourRouteSyncAction = "none" | "sync_route" | "close_tour";

export function resolveTourRouteSyncAction(params: {
  isActive: boolean;
  isFirstRun: boolean;
  inFlightRoute: string | null;
  pathname: string;
  stepRoute: string | null;
}): TourRouteSyncAction {
  const { isActive, isFirstRun, inFlightRoute, pathname, stepRoute } = params;
  if (!isActive || !stepRoute) return "none";
  if (pathname === stepRoute) return "none";
  if (inFlightRoute === stepRoute) return "none";
  return isFirstRun ? "sync_route" : "close_tour";
}

export function DemoTourProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const meta = usePayrollMeta();

  const [isActive, setIsActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const hasAutoStartedRef = useRef(false);
  const inFlightRouteRef = useRef<string | null>(null);

  // Bila peserta menjalankan Reset progres, izinkan tur pertama otomatis aktif lagi saat membuka Demo.
  useEffect(() => {
    return subscribePayrollReset(() => {
      hasAutoStartedRef.current = false;
      inFlightRouteRef.current = null;
      setIsActive(false);
      setStepIndex(0);
    });
  }, []);

  const isFirstRun = !meta?.demoReviewed;
  const currentStep = isActive ? (DEMO_TOUR_STEPS[stepIndex] ?? null) : null;

  // Pastikan route aktif selalu sesuai dengan langkah tur yang sedang berjalan.
  const navigateToStep = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(DEMO_TOUR_TOTAL_STEPS - 1, index));
      const step = DEMO_TOUR_STEPS[clamped];
      if (!step) return;
      setStepIndex(clamped);
      setIsActive(true);
      if (pathname !== step.route) {
        inFlightRouteRef.current = step.route;
        router.push(step.route);
      } else {
        inFlightRouteRef.current = null;
      }
    },
    [pathname, router]
  );

  // Sinkronisasi ketika peserta menekan tombol Back / Forward browser di tengah tur.
  useEffect(() => {
    if (!isActive || !currentStep) {
      inFlightRouteRef.current = null;
      return undefined;
    }

    if (pathname === currentStep.route) {
      inFlightRouteRef.current = null;
      return undefined;
    }

    const action = resolveTourRouteSyncAction({
      isActive,
      isFirstRun,
      inFlightRoute: inFlightRouteRef.current,
      pathname,
      stepRoute: currentStep.route,
    });

    if (action === "sync_route") {
      inFlightRouteRef.current = currentStep.route;
      router.replace(currentStep.route);
      return undefined;
    }

    if (action === "close_tour") {
      inFlightRouteRef.current = null;
      const rafId = window.requestAnimationFrame(() => {
        setIsActive(false);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    return undefined;
  }, [isActive, currentStep, pathname, isFirstRun, router]);

  const startTour = useCallback(
    (fromIndex?: number) => {
      hasAutoStartedRef.current = true;
      const targetIndex =
        typeof fromIndex === "number"
          ? fromIndex
          : meta?.demoReviewed
            ? 0
            : stepIndex;
      navigateToStep(targetIndex);
    },
    [meta?.demoReviewed, navigateToStep, stepIndex]
  );

  const maybeAutoStartFirstTour = useCallback(() => {
    if (!meta?.participant || meta.demoReviewed) return;
    if (isActive || hasAutoStartedRef.current) return;
    hasAutoStartedRef.current = true;
    navigateToStep(0);
  }, [meta, isActive, navigateToStep]);

  const nextStep = useCallback(() => {
    if (stepIndex >= DEMO_TOUR_TOTAL_STEPS - 1) return;
    navigateToStep(stepIndex + 1);
  }, [navigateToStep, stepIndex]);

  const prevStep = useCallback(() => {
    if (stepIndex <= 0) return;
    navigateToStep(stepIndex - 1);
  }, [navigateToStep, stepIndex]);

  const closeTour = useCallback(() => {
    if (!meta?.demoReviewed) return;
    inFlightRouteRef.current = null;
    setIsActive(false);
  }, [meta?.demoReviewed]);

  // `applyFinishDemoToMeta()` HANYA dipanggil ketika tombol "Buka Payroll November 2026" ditekan.
  const finishTour = useCallback(() => {
    inFlightRouteRef.current = null;
    setIsActive(false);
    setStepIndex(0);
    if (meta) {
      const nextMeta = applyFinishDemoToMeta(meta);
      if (nextMeta !== meta) {
        savePayrollMeta(nextMeta);
      }
    }
    router.push(resolvePostDemoRoute());
  }, [meta, router]);

  // Jika peserta keluar dari sesi (participant === null), hentikan overlay tur agar tidak menutupi EntryForm.
  useEffect(() => {
    if (meta && !meta.participant && isActive) {
      const rafId = window.requestAnimationFrame(() => {
        setIsActive(false);
        setStepIndex(0);
      });
      return () => window.cancelAnimationFrame(rafId);
    }
    return undefined;
  }, [meta, isActive]);

  const value = useMemo<DemoTourContextValue>(
    () => ({
      isActive,
      stepIndex,
      currentStep,
      activeDrawer: currentStep?.drawer ?? null,
      isFirstRun,
      startTour,
      maybeAutoStartFirstTour,
      nextStep,
      prevStep,
      closeTour,
      finishTour,
    }),
    [
      isActive,
      stepIndex,
      currentStep,
      isFirstRun,
      startTour,
      maybeAutoStartFirstTour,
      nextStep,
      prevStep,
      closeTour,
      finishTour,
    ]
  );

  const isRouteReady = Boolean(currentStep && pathname === currentStep.route);

  return (
    <DemoTourContext.Provider value={value}>
      {children}
      {currentStep ? (
        <DemoTourOverlay
          open={isActive}
          step={currentStep}
          isFirstRun={isFirstRun}
          isRouteReady={isRouteReady}
          onPrev={prevStep}
          onNext={nextStep}
          onClose={closeTour}
          onFinish={finishTour}
        />
      ) : null}
    </DemoTourContext.Provider>
  );
}

const NOOP_TOUR_CONTEXT: DemoTourContextValue = {
  isActive: false,
  stepIndex: 0,
  currentStep: null,
  activeDrawer: null,
  isFirstRun: false,
  startTour: () => {},
  maybeAutoStartFirstTour: () => {},
  nextStep: () => {},
  prevStep: () => {},
  closeTour: () => {},
  finishTour: () => {},
};

export function useDemoTour(): DemoTourContextValue {
  return useContext(DemoTourContext) ?? NOOP_TOUR_CONTEXT;
}
