"use client";

import { useEffect, useState } from "react";
import { CircleCheck, X } from "lucide-react";
import { usePortalState, type PortalToast } from "@/components/providers/PortalStateProvider";

function ToastItem({ toast, index, onDismiss }: { toast: PortalToast; index: number; onDismiss: () => void }) {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const state = toast.exiting ? "exiting" : entered ? "visible" : "entering";

  return (
    <div
      role="status"
      data-state={state}
      style={{
        // Older toasts tuck behind the newest one, Sonner-style.
        transform: state === "visible" && index > 0 ? `translateY(${-index * 8}px) scale(${1 - index * 0.05})` : undefined,
        zIndex: 10 - index,
        opacity: state === "visible" && index > 1 ? 0 : undefined,
      }}
      className="toast pointer-events-auto absolute inset-x-0 bottom-0 flex min-h-12 items-center gap-2.5 rounded-2xl border border-line bg-surface py-2 pe-2 ps-3.5 text-sm font-medium text-ink shadow-[var(--shadow-popover)]"
    >
      {toast.tone === "success" && (
        <CircleCheck className="size-4 shrink-0 text-success" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1 truncate">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick();
            onDismiss();
          }}
          className="press h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold text-accent-text hover:bg-accent-soft"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="press hit-area flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-subtle hover:text-ink"
      >
        <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastViewport() {
  const { toasts, dismissToast } = usePortalState();
  const live = toasts.filter((t) => !t.exiting);

  return (
    <div
      aria-live="polite"
      className="toast-viewport no-print pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[55] mx-auto h-12 sm:inset-x-auto sm:end-6 sm:bottom-6 sm:w-[360px]"
    >
      {toasts.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          index={toast.exiting ? 0 : live.indexOf(toast)}
          onDismiss={() => dismissToast(toast.id)}
        />
      ))}
    </div>
  );
}
