import Image from "next/image";
import Link from "next/link";
import { RelatedStory } from "@/lib/types";

export function RelatedStoryCard({ story }: { story: RelatedStory }) {
  return (
    <Link href={`/news/${story.id}`} className="flex gap-3">
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-surface">
        <Image
          src={story.imageUrl}
          alt=""
          fill
          className="object-cover"
          sizes="80px"
        />
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-1">
        {(story.category || story.location) && (
          <p className="truncate text-caption text-text-secondary">
            {story.category}
            {story.category && story.location && " · "}
            {story.location}
          </p>
        )}
        <p className="line-clamp-2 text-body-sm font-semibold text-text-primary">{story.title}</p>
        <p className="text-caption text-text-secondary">{story.publishedDate}</p>
      </div>
    </Link>
  );
}
