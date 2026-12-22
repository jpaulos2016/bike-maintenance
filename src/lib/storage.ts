import { createStarterLocalState } from '../constants/mtbTemplate.ts';
import type { WorkshopStoreState } from '../types.ts';

const STORAGE_KEY = 'oficina_mtb_workspace_v1';
const ACTIVE_BIKE_KEY = 'oficina_mtb_active_bike_v1';

export function loadLocalWorkshopState(): WorkshopStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createStarterLocalState();
      saveLocalWorkshopState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<WorkshopStoreState>;
    if (
      !Array.isArray(parsed.bikes) ||
      !Array.isArray(parsed.components) ||
      !Array.isArray(parsed.activities) ||
      !Array.isArray(parsed.history)
    ) {
      const initial = createStarterLocalState();
      saveLocalWorkshopState(initial);
      return initial;
    }
    return {
      bikes: parsed.bikes,
      components: parsed.components,
      activities: parsed.activities,
      history: parsed.history,
    };
  } catch {
    return createStarterLocalState();
  }
}

export function saveLocalWorkshopState(state: WorkshopStoreState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully in fallback mode
  }
}

export function loadActiveBikeId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_BIKE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveBikeId(bikeId: string): void {
  try {
    window.localStorage.setItem(ACTIVE_BIKE_KEY, bikeId);
  } catch {
    // Ignore storage quota errors
  }
}
