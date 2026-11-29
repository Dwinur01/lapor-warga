export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-[12px] bg-surface-container-high ${className}`} />;
}

export function ReportCardSkeleton() {
  return (
    <div className="rounded-DEFAULT bg-surface-container-lowest border border-outline-variant/30 p-4 flex gap-3">
      <Skeleton className="h-20 w-20 shrink-0" />
      <div className="flex-1 flex flex-col gap-2">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-5 w-5/6" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}
