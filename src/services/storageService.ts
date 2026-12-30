import type { AppState } from '../types';

export const STORAGE_KEY = 'flowpilot_workspace_state_v1';

export function loadWorkspaceState(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !Array.isArray(parsed.requests) || !Array.isArray(parsed.rules)) {
      return null;
    }
    return parsed;
  } catch (err) {
    console.warn('FlowPilot: failed to read saved state from localStorage.', err);
    return null;
  }
}

export function saveWorkspaceState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('FlowPilot: failed to save state to localStorage.', err);
  }
}

export function clearWorkspaceState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('FlowPilot: failed to clear state from localStorage.', err);
  }
}
