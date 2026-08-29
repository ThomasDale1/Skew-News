import Image from "next/image";
import Link from "next/link";
import { InfoIcon } from "@/components/icons";
import { BiasMeter } from "@/components/bias-meter";
import { HomeArticle } from "@/lib/types";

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

export function ArticleCard({ article }: { article: HomeArticle }) {
  return (
    <Link
      href={`/news/${article.id}`}
      className="flex flex-col overflow-hidden rounded-lg border border-border bg-bg-primary"
    >
      <div className="relative aspect-16/10 w-full shrink-0">
        <Image
          src={article.imageUrl}
          alt=""
          fill
          className="object-cover"
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        />
        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white">
          <InfoIcon className="h-4 w-4" />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {(article.category || article.location) && (
          <p className="text-body-sm">
            {article.category && <span className="text-text-primary">{article.category}</span>}
            {article.category && article.location && <span className="text-text-secondary"> · </span>}
            {article.location && <span className="text-text-secondary">{article.location}</span>}
          </p>
        )}
        <h3 className="text-body-lg font-semibold leading-snug text-text-primary">
          {article.title}
        </h3>
        <BiasMeter left={article.leftPercentage} center={article.centerPercentage} right={article.rightPercentage} />
        <p className="text-caption text-text-secondary">
          {biasLabelText[article.biasLabel]} · {sentimentLabelText[article.sentimentLabel]} sentiment · {Math.round(article.confidence * 100)}% confidence
        </p>
        <p className="text-body-sm text-text-secondary">
          {article.sourceName} · {article.publishedDate}
        </p>
      </div>
    </Link>
  );
}
