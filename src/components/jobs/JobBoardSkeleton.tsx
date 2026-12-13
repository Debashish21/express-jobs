/** Matches the board's real layout so nothing jumps when listings stream in. */
export function JobBoardSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6" aria-busy="true" aria-label="Loading roles">
      <div className="h-11 max-w-xl animate-pulse rounded-full bg-surface-subtle" />
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="hidden h-[520px] rounded-2xl bg-surface-subtle lg:block" />
        <div className="surface-card divide-y divide-line">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="space-y-2.5 px-5 py-5">
              <div className="h-3 w-40 rounded bg-surface-subtle" />
              <div className="h-4 w-3/4 max-w-md rounded bg-surface-subtle" />
              <div className="h-3 w-64 max-w-full rounded bg-surface-subtle" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
