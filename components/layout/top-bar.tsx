import { ChevronDownIcon, GlobeIcon } from "@/components/icons";

export function TopBar() {
  return (
    <div className="bg-text-primary text-bg-primary">
      <div className="mx-auto flex max-w-(--container-biasly) items-center justify-between gap-3 px-4 py-2.5 text-body-sm sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className="truncate">Browser Extension</span>
          <span className="hidden items-center gap-2 sm:flex">
            <span className="text-white/50">Theme:</span>
            <span className="text-bg-primary">Light</span>
            <span className="text-white/50">Dark</span>
            <span className="text-white/50">Auto</span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <span className="hidden md:inline">Monday, June 1, 2026</span>
          <span className="hidden sm:inline">Set Location</span>
          <span className="flex items-center gap-1">
            <GlobeIcon className="h-4 w-4" />
            <span className="hidden sm:inline">International Edition</span>
            <ChevronDownIcon className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}
