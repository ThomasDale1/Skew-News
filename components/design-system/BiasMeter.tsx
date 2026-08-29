export function BiasMeter({
  left,
  center,
  right,
  showScale = true,
}: {
  left: number;
  center: number;
  right: number;
  showScale?: boolean;
}) {
  return (
    <div className="w-full">
      <div className="flex h-8 w-full overflow-hidden rounded-sm">
        <div
          className="flex items-center justify-center bg-bias-left text-caption text-bg-primary"
          style={{ width: `${left}%` }}
        >
          Left {left}%
        </div>
        <div
          className="flex items-center justify-center bg-bias-center text-caption text-text-primary"
          style={{ width: `${center}%` }}
        >
          Center {center}%
        </div>
        <div
          className="flex items-center justify-center bg-bias-right text-caption text-bg-primary"
          style={{ width: `${right}%` }}
        >
          Right {right}%
        </div>
      </div>
      {showScale && (
        <div className="mt-1 flex justify-between text-caption text-text-secondary">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
      )}
    </div>
  );
}
