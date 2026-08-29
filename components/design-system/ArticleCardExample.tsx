import { Bookmark, Clock, Info } from "lucide-react";
import { BiasMeter } from "./BiasMeter";

export function ArticleCardExample() {
  return (
    <div className="flex overflow-hidden rounded-md border border-border bg-bg-primary shadow-sm">
      <div className="relative w-2/5 shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- local static SVG placeholder, no optimization needed */}
        <img
          src="/placeholder-card.svg"
          alt=""
          className="h-full w-full object-cover"
        />
        <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-bg-primary shadow-sm">
          <Info className="h-3.5 w-3.5 text-text-primary" strokeWidth={2} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-caption text-text-secondary">Politics · United States</p>
        <h3 className="text-h3 text-text-primary">
          Trump Sends Iran Revised Peace Proposal With Tougher Terms: Report
        </h3>
        <p className="text-body-sm text-text-secondary">
          The proposal includes stricter limits on uranium enrichment and enhanced
          verification measures.
        </p>
        <BiasMeter left={25} center={50} right={49} showScale={false} />
        <div className="flex items-center justify-between pt-1 text-caption text-text-secondary">
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" strokeWidth={2} />
            2h ago
          </span>
          <span className="flex items-center gap-1">
            <Bookmark className="h-3.5 w-3.5" strokeWidth={2} />
            12 min read
          </span>
        </div>
      </div>
    </div>
  );
}
