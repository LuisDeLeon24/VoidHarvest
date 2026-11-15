import { cn } from "@/lib/utils";

/**
 * Shared 3D viewport placeholder: warm field, centred spinner.
 * Used until the farm scene has textures, camera fit and a useful first frame.
 */
export function FarmSceneLoader({
  className,
  label = "Preparing your farm",
  showLabel = true,
}: {
  className?: string;
  label?: string;
  showLabel?: boolean;
}) {
  return (
    <div
      className={cn(
        "absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-surface-base",
        className,
      )}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span
        className="h-9 w-9 animate-spin rounded-full border-2 border-sand-300 border-t-harvest motion-reduce:animate-none"
        aria-hidden
      />
      {showLabel && <p className="text-[12.5px] tracking-wide text-ink-muted">{label}</p>}
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Quiet error state when WebGL / assets fail after the spinner. */
export function FarmSceneLoadError({
  className,
  onRetry,
  message = "The 3D view could not load.",
}: {
  className?: string;
  onRetry?: () => void;
  message?: string;
}) {
  return (
    <div
      className={cn(
        "absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-surface-base px-6 text-center",
        className,
      )}
      role="alert"
    >
      <p className="max-w-xs text-[13.5px] leading-relaxed text-ink-soft">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="focus-ring neu-interactive px-4 py-2 text-[13px] font-medium text-ink"
        >
          Try again
        </button>
      )}
    </div>
  );
}
