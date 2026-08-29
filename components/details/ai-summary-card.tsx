import { InfoIcon } from "@/components/icons";

export function AiSummaryCard({
  summary,
  publishedDate,
}: {
  summary: string;
  publishedDate: string;
}) {
  return (
    <div className="space-y-4 rounded-lg border border-border p-5">
      <div className="flex items-center justify-between">
        <p className="text-body-sm font-medium text-text-primary">AI Summary</p>
        <InfoIcon className="h-4 w-4 text-text-secondary" />
      </div>

      <p className="text-caption text-text-secondary">{publishedDate}</p>

      <p className="text-body-sm text-text-primary">{summary}</p>

      <p className="text-caption text-text-secondary">AI summaries can make mistakes.</p>

      <button
        type="button"
        className="w-full rounded-md border border-border py-2.5 text-body-sm font-medium text-text-primary"
      >
        Provide Feedback
      </button>
    </div>
  );
}
