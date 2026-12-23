"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type PortalTheme = "blue" | "green";

export interface PortalToast {
  id: string;
  message: string;
  tone: "default" | "success";
  exiting: boolean;
  /** One optional follow-up, e.g. Undo. Running it dismisses the toast. */
  action?: { label: string; onClick: () => void };
}

interface PortalStateContextValue {
  theme: PortalTheme;
  setTheme: (next: PortalTheme) => void;
  savedJobIds: string[];
  toggleSaveJob: (jobId: string, jobTitle?: string) => void;
  isJobSaved: (jobId: string) => boolean;
  /** Removes these saved ids at once, with one Undo. */
  removeSavedJobs: (jobIds: string[]) => void;
  clearSavedJobs: () => void;
  savedDrawerOpen: boolean;
  setSavedDrawerOpen: (open: boolean) => void;
  resumeSkills: string[];
  lastAtsScore: number | null;
  saveScannedResumeProfile: (skills: string[], score: number) => void;
  clearScannedResumeProfile: () => void;
  toasts: PortalToast[];
  pushToast: (message: string, tone?: PortalToast["tone"], action?: PortalToast["action"]) => void;
  dismissToast: (id: string) => void;
}

const PortalStateContext = createContext<PortalStateContextValue | null>(null);

const THEME_KEY = "expressjobs:theme";
const SAVED_JOBS_KEY = "expressjobs:saved-jobs:v1";
const RESUME_PROFILE_KEY = "expressjobs:resume-profile:v1";

// The app was called CareerSetu before; carry anything stored under the old keys across once.
const LEGACY_KEYS: [string, string][] = [
  ["careersetu:theme", THEME_KEY],
  ["careersetu:saved-jobs:v1", SAVED_JOBS_KEY],
  ["careersetu:resume-profile:v1", RESUME_PROFILE_KEY],
];

function migrateLegacyStorage() {
  for (const [oldKey, newKey] of LEGACY_KEYS) {
    const value = window.localStorage.getItem(oldKey);
    if (value === null) continue;
    if (window.localStorage.getItem(newKey) === null) window.localStorage.setItem(newKey, value);
    window.localStorage.removeItem(oldKey);
  }
}

const TOAST_LIFETIME_MS = 3600;
// Toasts with an action stay longer so there is time to reach the button.
const TOAST_ACTION_LIFETIME_MS = 6000;
const TOAST_EXIT_MS = 400;
const MAX_TOASTS = 3;

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode, quota). The UI still works for this visit.
  }
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Swaps the theme attribute. With View Transitions available, the whole page crossfades once;
 * otherwise every transition is suppressed for one frame so components don't tween colours
 * at different speeds and smear between palettes.
 */
function applyTheme(next: PortalTheme) {
  const root = document.documentElement;
  if (root.dataset.theme === next) return;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  if (typeof doc.startViewTransition === "function" && !prefersReducedMotion()) {
    doc.startViewTransition(() => {
      root.dataset.theme = next;
    });
    return;
  }

  const style = document.createElement("style");
  style.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.appendChild(style);
  root.dataset.theme = next;
  void window.getComputedStyle(document.body).opacity;
  requestAnimationFrame(() => requestAnimationFrame(() => style.remove()));
}

export function PortalStateProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<PortalTheme>("blue");
  const [savedJobIds, setSavedJobIds] = useState<string[]>([]);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [resumeSkills, setResumeSkills] = useState<string[]>([]);
  const [lastAtsScore, setLastAtsScore] = useState<number | null>(null);
  const [toasts, setToasts] = useState<PortalToast[]>([]);

  const savedRef = useRef<string[]>([]);
  savedRef.current = savedJobIds;
  const toastsRef = useRef<PortalToast[]>([]);
  toastsRef.current = toasts;

  // Toast timers track remaining time so they can pause while the tab is hidden.
  const toastTimers = useRef(
    new Map<string, { timer: ReturnType<typeof setTimeout> | null; remaining: number; startedAt: number }>(),
  );

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_EXIT_MS);
  }, []);

  const startToastTimer = useCallback(
    (id: string, ms: number) => {
      const entry = { remaining: ms, startedAt: Date.now(), timer: null as ReturnType<typeof setTimeout> | null };
      entry.timer = setTimeout(() => {
        toastTimers.current.delete(id);
        removeToast(id);
      }, ms);
      toastTimers.current.set(id, entry);
    },
    [removeToast],
  );

  const dismissToast = useCallback(
    (id: string) => {
      const entry = toastTimers.current.get(id);
      if (entry?.timer) clearTimeout(entry.timer);
      toastTimers.current.delete(id);
      removeToast(id);
    },
    [removeToast],
  );

  const pushToast = useCallback(
    (message: string, tone: PortalToast["tone"] = "default", action?: PortalToast["action"]) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      // Retire the oldest live toast instead of letting the stack grow.
      const live = toastsRef.current.filter((t) => !t.exiting);
      if (live.length >= MAX_TOASTS) dismissToast(live[live.length - 1].id);
      setToasts((prev) => [{ id, message, tone, exiting: false, action }, ...prev]);
      startToastTimer(id, action ? TOAST_ACTION_LIFETIME_MS : TOAST_LIFETIME_MS);
    },
    [dismissToast, startToastTimer],
  );

  useEffect(() => {
    try {
      migrateLegacyStorage();
      const domTheme = document.documentElement.dataset.theme;
      setThemeState(domTheme === "green" ? "green" : "blue");

      const storedSaved = window.localStorage.getItem(SAVED_JOBS_KEY);
      if (storedSaved) {
        const parsed: unknown = JSON.parse(storedSaved);
        if (Array.isArray(parsed)) {
          setSavedJobIds(parsed.filter((item): item is string => typeof item === "string"));
        }
      }

      const storedProfile = window.localStorage.getItem(RESUME_PROFILE_KEY);
      if (storedProfile) {
        const parsed = JSON.parse(storedProfile) as { skills?: unknown; score?: unknown };
        if (parsed && Array.isArray(parsed.skills)) {
          setResumeSkills(parsed.skills.filter((s): s is string => typeof s === "string"));
          setLastAtsScore(typeof parsed.score === "number" ? parsed.score : null);
        }
      }
    } catch {
      // Corrupt or unavailable storage: start fresh.
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY && (e.newValue === "blue" || e.newValue === "green")) {
        applyTheme(e.newValue);
        setThemeState(e.newValue);
      }
      if (e.key === RESUME_PROFILE_KEY) {
        try {
          const parsed = e.newValue ? (JSON.parse(e.newValue) as { skills?: unknown; score?: unknown }) : null;
          const skills = parsed && Array.isArray(parsed.skills) ? parsed.skills.filter((s): s is string => typeof s === "string") : [];
          setResumeSkills(skills);
          setLastAtsScore(parsed && typeof parsed.score === "number" ? parsed.score : null);
        } catch {
          // Ignore malformed cross-tab writes.
        }
      }
      if (e.key === SAVED_JOBS_KEY) {
        try {
          const parsed: unknown = e.newValue ? JSON.parse(e.newValue) : [];
          if (Array.isArray(parsed)) setSavedJobIds(parsed.filter((i): i is string => typeof i === "string"));
        } catch {
          // Ignore malformed cross-tab writes.
        }
      }
    };

    const timers = toastTimers.current;
    const handleVisibility = () => {
      if (document.hidden) {
        for (const entry of timers.values()) {
          if (entry.timer) clearTimeout(entry.timer);
          entry.timer = null;
          entry.remaining -= Date.now() - entry.startedAt;
        }
      } else {
        for (const [id, entry] of [...timers.entries()]) {
          startToastTimer(id, Math.max(entry.remaining, 800));
        }
      }
    };

    window.addEventListener("storage", handleStorage);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleVisibility);
      for (const entry of timers.values()) {
        if (entry.timer) clearTimeout(entry.timer);
      }
      timers.clear();
    };
  }, [startToastTimer]);

  const setTheme = useCallback((next: PortalTheme) => {
    applyTheme(next);
    setThemeState(next);
    writeStorage(THEME_KEY, next);
  }, []);

  const writeSaved = useCallback((next: string[]) => {
    savedRef.current = next;
    setSavedJobIds(next);
    writeStorage(SAVED_JOBS_KEY, next.length > 0 ? JSON.stringify(next) : null);
  }, []);

  const toggleSaveJob = useCallback(
    (jobId: string, jobTitle?: string) => {
      // Decide from the current list, not inside the updater: React may run updaters lazily.
      const previous = savedRef.current;
      const wasSaved = previous.includes(jobId);
      writeSaved(wasSaved ? previous.filter((id) => id !== jobId) : [jobId, ...previous]);
      if (wasSaved) {
        pushToast("Removed from saved", "default", { label: "Undo", onClick: () => writeSaved(previous) });
      } else {
        pushToast(jobTitle ? `Saved ${jobTitle}` : "Saved", "success");
      }
    },
    [pushToast, writeSaved],
  );

  const removeSavedJobs = useCallback(
    (jobIds: string[]) => {
      const previous = savedRef.current;
      const next = previous.filter((id) => !jobIds.includes(id));
      const removed = previous.length - next.length;
      if (removed === 0) return;
      writeSaved(next);
      pushToast(`Cleared ${removed === 1 ? "1 saved role" : `${removed} saved roles`}`, "default", {
        label: "Undo",
        onClick: () => writeSaved(previous),
      });
    },
    [pushToast, writeSaved],
  );

  const clearSavedJobs = useCallback(() => removeSavedJobs(savedRef.current), [removeSavedJobs]);

  const isJobSaved = useCallback((jobId: string) => savedJobIds.includes(jobId), [savedJobIds]);

  const saveScannedResumeProfile = useCallback((skills: string[], score: number) => {
    setResumeSkills(skills);
    setLastAtsScore(score);
    writeStorage(RESUME_PROFILE_KEY, JSON.stringify({ skills, score, updatedAt: Date.now() }));
  }, []);

  const clearScannedResumeProfile = useCallback(() => {
    setResumeSkills([]);
    setLastAtsScore(null);
    writeStorage(RESUME_PROFILE_KEY, null);
  }, []);

  const value = useMemo<PortalStateContextValue>(
    () => ({
      theme,
      setTheme,
      savedJobIds,
      toggleSaveJob,
      isJobSaved,
      removeSavedJobs,
      clearSavedJobs,
      savedDrawerOpen,
      setSavedDrawerOpen,
      resumeSkills,
      lastAtsScore,
      saveScannedResumeProfile,
      clearScannedResumeProfile,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      theme,
      setTheme,
      savedJobIds,
      toggleSaveJob,
      isJobSaved,
      removeSavedJobs,
      clearSavedJobs,
      savedDrawerOpen,
      resumeSkills,
      lastAtsScore,
      saveScannedResumeProfile,
      clearScannedResumeProfile,
      toasts,
      pushToast,
      dismissToast,
    ],
  );

  return <PortalStateContext.Provider value={value}>{children}</PortalStateContext.Provider>;
}

export function usePortalState(): PortalStateContextValue {
  const ctx = useContext(PortalStateContext);
  if (!ctx) {
    throw new Error("usePortalState must be used inside PortalStateProvider");
  }
  return ctx;
}
