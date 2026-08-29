import { InfoIcon } from "@/components/icons";
import { BiasLabel, SentimentLabel } from "@/lib/types";

const biasBarColor = {
  left: "bg-bias-left",
  center: "bg-bias-center",
  right: "bg-bias-right",
} as const;

const biasLabelColor = {
  left: "text-bias-left",
  center: "text-text-primary",
  right: "text-bias-right",
  mixed: "text-bias-mixed",
  unclear: "text-text-secondary",
} as const;

const biasLabelText = {
  left: "Left-leaning",
  center: "Center",
  right: "Right-leaning",
  mixed: "Mixed",
  unclear: "Unclear",
} as const;

const sentimentLabelText = {
  positive: "Positive",
  neutral: "Neutral",
  negative: "Negative",
} as const;

function BiasBarRow({
  label,
  percent,
  tone,
}: {
  label: string;
  percent: number;
  tone: "left" | "center" | "right";
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-12 text-body-sm text-text-secondary">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
        <div className={`h-full rounded-full ${biasBarColor[tone]}`} style={{ width: `${percent}%` }} />
      </div>
      <span className="w-8 text-right text-body-sm font-medium text-text-primary">{percent}%</span>
    </div>
  );
}

export function BiasAnalysisCard({
  biasLabel,
  sentimentLabel,
  confidence,
  left,
  center,
  right,
  framingNotes,
  loadedTerms,
  disclaimer,
}: {
  biasLabel: BiasLabel;
  sentimentLabel: SentimentLabel;
  confidence: number;
  left: number;
  center: number;
  right: number;
  framingNotes: string;
  loadedTerms: string[];
  disclaimer: string;
}) {
  return (
    <div className="space-y-4 rounded-lg border border-border p-5">
      <div className="flex items-center justify-between">
        <p className="text-body-sm font-medium text-text-primary">Bias Analysis</p>
        <InfoIcon className="h-4 w-4 text-text-secondary" />
      </div>

      <div>
        <p className="text-body-sm text-text-secondary">Overall Bias</p>
        <p className={`text-h2 font-bold ${biasLabelColor[biasLabel]}`}>
          {biasLabelText[biasLabel]}
        </p>
        <p className="text-caption text-text-secondary">
          AI-estimated · {sentimentLabelText[sentimentLabel]} sentiment · {Math.round(confidence * 100)}% confidence
        </p>
      </div>

      <hr className="border-border" />

      <div className="space-y-3">
        <BiasBarRow label="Left" percent={left} tone="left" />
        <BiasBarRow label="Center" percent={center} tone="center" />
        <BiasBarRow label="Right" percent={right} tone="right" />
      </div>

      <hr className="border-border" />

      <div>
        <p className="mb-2 text-body-sm font-medium text-text-primary">Framing Notes</p>
        <p className="text-body-sm text-text-secondary">{framingNotes}</p>
      </div>

      {loadedTerms.length > 0 && (
        <div>
          <p className="mb-2 text-body-sm font-medium text-text-primary">Loaded Terms</p>
          <div className="flex flex-wrap gap-2">
            {loadedTerms.map((term) => (
              <span key={term} className="rounded-full bg-surface px-2 py-0.5 text-caption text-text-secondary">
                {term}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="text-caption italic text-text-secondary">{disclaimer}</p>

      <button
        type="button"
        className="w-full rounded-md border border-border py-2.5 text-body-sm font-medium text-text-primary"
      >
        How We Analyze Bias
      </button>
    </div>
  );
}
