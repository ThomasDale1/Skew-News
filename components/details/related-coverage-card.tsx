import { InfoIcon } from "@/components/icons";
import { RelatedStory } from "@/lib/types";

const biasTextColor = {
  left: "text-bias-left",
  center: "text-text-secondary",
  right: "text-bias-right",
  mixed: "text-bias-mixed",
  unclear: "text-text-secondary",
} as const;

export function RelatedCoverageCard({ stories }: { stories: RelatedStory[] }) {
  if (stories.length === 0) return null;
  return (
    <div className="space-y-4 rounded-lg border border-border p-5">
      <div className="flex items-center justify-between">
        <p className="text-body-sm font-medium text-text-primary">Related Coverage</p>
        <InfoIcon className="h-4 w-4 text-text-secondary" />
      </div>
      <ul className="space-y-3">
        {stories.map((story) => (
          <li key={story.id} className="flex items-center justify-between gap-3 text-body-sm">
            <span className="truncate text-text-primary">{story.sourceName}</span>
            <span className={biasTextColor[story.biasLabel]}>
              {story.biasLabel.charAt(0).toUpperCase() + story.biasLabel.slice(1)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
