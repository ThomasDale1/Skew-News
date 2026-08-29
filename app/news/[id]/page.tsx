import Image from "next/image";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { BiasMeter } from "@/components/bias-meter";
import { InfoIcon, BookmarkIcon, ShareIcon, MoreHorizontalIcon } from "@/components/icons";
import { BiasAnalysisCard } from "@/components/details/bias-analysis-card";
import { AiSummaryCard } from "@/components/details/ai-summary-card";
import { RelatedCoverageCard } from "@/components/details/related-coverage-card";
import { RelatedStoryCard } from "@/components/details/related-story-card";
import { LockedOverlay } from "@/components/details/locked-overlay";
import { NewsletterBanner } from "@/components/newsletter-banner";
import {
  getArticleDetail,
  getArticleEmbedding,
  getRelatedArticles,
} from "@/lib/supabase/queries/articles";

export async function generateMetadata({ params }: PageProps<"/news/[id]">) {
  const { id } = await params;
  const article = await getArticleDetail(id);
  return { title: article ? `${article.title} | biasly` : "biasly" };
}

export default async function NewsDetailPage({ params }: PageProps<"/news/[id]">) {
  const { id } = await params;
  const article = await getArticleDetail(id);
  if (!article) notFound();

  const { isAuthenticated } = await auth();
  const isLocked = !isAuthenticated;

  const embedding = await getArticleEmbedding(article.id);
  const related = embedding ? await getRelatedArticles(article.id, embedding) : [];

  return (
    <>
      <div className="mx-auto max-w-(--container-biasly) px-4 py-8 sm:px-6">
        <div className="lg:grid lg:grid-cols-[1fr_320px] lg:gap-8 xl:gap-12">
          <article className="min-w-0">
            {(article.category || article.location) && (
              <p className="text-body-sm">
                {article.category && <span className="text-text-primary">{article.category}</span>}
                {article.category && article.location && <span className="text-text-secondary"> · </span>}
                {article.location && <span className="text-text-secondary">{article.location}</span>}
              </p>
            )}
            <h1 className="mt-2 mb-4 text-h1 font-bold leading-tight text-text-primary">
              {article.title}
            </h1>

            <div className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-4">
              <p className="text-body-sm text-text-secondary">
                {article.sourceName} · {article.publishedDate}
              </p>
              <div className="flex items-center gap-3 text-text-secondary">
                <button type="button" aria-label="Save">
                  <BookmarkIcon className="h-5 w-5" />
                </button>
                <button type="button" aria-label="Share">
                  <ShareIcon className="h-5 w-5" />
                </button>
                <button type="button" aria-label="More">
                  <MoreHorizontalIcon className="h-5 w-5" />
                </button>
              </div>
            </div>

            <figure className="mb-6">
              <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-surface">
                <Image
                  src={article.imageUrl}
                  alt=""
                  fill
                  priority
                  className="object-cover"
                  sizes="(min-width: 1024px) 66vw, 100vw"
                />
              </div>
            </figure>

            <div className="relative">
              <div
                className={isLocked ? "blur-sm select-none" : undefined}
                {...(isLocked ? { inert: true } : {})}
              >
                <div className="mb-8 rounded-lg border border-border p-4">
                  <p className="mb-3 flex items-center gap-1.5 text-body-sm font-medium text-text-primary">
                    Bias Distribution <InfoIcon className="h-4 w-4 text-text-secondary" />
                  </p>
                  <BiasMeter
                    left={article.leftPercentage}
                    center={article.centerPercentage}
                    right={article.rightPercentage}
                  />
                </div>

                {article.bodyParagraphs.map((paragraph, i) => (
                  <p key={i} className="mb-5 text-body-lg leading-relaxed text-text-primary">
                    {paragraph}
                  </p>
                ))}
              </div>

              {isLocked && (
                <LockedOverlay
                  title="Sign in to read this article"
                  description="Create a free account to read the full article and see biasly's AI bias analysis."
                />
              )}
            </div>

            {related.length > 0 && (
              <section className="mt-10 border-t border-border pt-8">
                <h2 className="mb-5 text-h3 font-semibold text-text-primary">Related Stories</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {related.map((story) => (
                    <RelatedStoryCard key={story.id} story={story} />
                  ))}
                </div>
              </section>
            )}
          </article>

          <aside className="relative mt-8 lg:mt-0 lg:sticky lg:top-6 lg:self-start">
            <div
              className={isLocked ? "space-y-6 blur-sm select-none" : "space-y-6"}
              {...(isLocked ? { inert: true } : {})}
            >
              <BiasAnalysisCard
                biasLabel={article.biasLabel}
                sentimentLabel={article.sentimentLabel}
                confidence={article.confidence}
                left={article.leftPercentage}
                center={article.centerPercentage}
                right={article.rightPercentage}
                framingNotes={article.framingNotes}
                loadedTerms={article.loadedTerms}
                disclaimer={article.disclaimer}
              />
              <AiSummaryCard summary={article.summary} publishedDate={article.publishedDate} />
              <RelatedCoverageCard stories={related} />
            </div>

            {isLocked && (
              <LockedOverlay
                title="Sign in to view the AI bias analysis"
                description="Create a free account to see biasly's sentiment, framing, and source breakdown for this article."
              />
            )}
          </aside>
        </div>
      </div>

      <NewsletterBanner />
    </>
  );
}
