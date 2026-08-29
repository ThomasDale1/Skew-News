export function BiasMeter({
  left,
  center,
  right,
}: {
  left: number;
  center: number;
  right: number;
}) {
  return (
    <div className="flex h-6 w-full overflow-hidden rounded-sm">
      <div
        className="flex min-w-0 items-center justify-center truncate bg-bias-left px-1 text-caption font-medium text-bg-primary"
        style={{ width: `${left}%` }}
      >
        L {left}%
      </div>
      <div
        className="flex min-w-0 items-center justify-center truncate bg-bias-center px-1 text-caption font-medium text-text-primary"
        style={{ width: `${center}%` }}
      >
        Center {center}%
      </div>
      <div
        className="flex min-w-0 items-center justify-center truncate bg-bias-right px-1 text-caption font-medium text-bg-primary"
        style={{ width: `${right}%` }}
      >
        Right {right}%
      </div>
    </div>
  );
}
