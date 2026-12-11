const Bar = ({ className = '' }) => <div className={`animate-pulse rounded bg-zinc-100 ${className}`} />;

export const TableSkeleton = ({ rows = 5 }) => (
  <div className="card overflow-hidden">
    <div className="border-b border-line bg-surface px-4 py-3">
      <Bar className="h-3 w-40" />
    </div>
    <div className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 px-4 py-4">
          <Bar className="h-4 w-4 rounded-full" />
          <div className="flex-1 space-y-2">
            <Bar className="h-3.5 w-2/3" />
            <Bar className="h-3 w-1/3" />
          </div>
          <Bar className="h-5 w-20 rounded-full" />
          <Bar className="h-5 w-24 rounded-full" />
        </div>
      ))}
    </div>
  </div>
);

export const PageSkeleton = () => (
  <div className="mx-auto flex min-h-screen items-center justify-center">
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
  </div>
);

export default TableSkeleton;
