import { Plus } from "lucide-react";

export function Chip({ label, withPlus = false }: { label: string; withPlus?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-bg-secondary px-4 py-1.5 text-body-sm text-text-primary">
      {withPlus && <Plus className="h-3.5 w-3.5" strokeWidth={2} />}
      {label}
    </span>
  );
}
