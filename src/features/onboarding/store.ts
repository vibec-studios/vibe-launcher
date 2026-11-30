// Onboarding (erster Start) und Einführungs-Bubbles (Simple-Modus): manuell startbar aus den Einstellungen.
// Die Einführung läuft über das Tour-System in src/features/help/tour.
import { create } from "zustand";
import { useSettings } from "@/lib/queries";
import { startTour as startHelpTour } from "@/features/help/tour/store";

interface OnboardingState {
  /** Onboarding manuell geöffnet („Einrichtung erneut starten“) */
  open: boolean;
  leaving: boolean;
}

export const useOnboarding = create<OnboardingState>(() => ({ open: false, leaving: false }));

export function useOnboardingActive() {
  const open = useOnboarding((s) => s.open);
  const leaving = useOnboarding((s) => s.leaving);
  const fresh = useSettings().data?.onboarding_done === false;
  return (open || fresh) && !leaving;
}

export function restartOnboarding() {
  useOnboarding.setState({ open: true });
}

export function startTour() {
  startHelpTour("intro");
}
