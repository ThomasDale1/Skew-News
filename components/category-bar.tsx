import { ChevronRightIcon, PlusIcon } from "@/components/icons";

const categories = [
  "World Cup",
  "IPL",
  "Social Media",
  "Business & Markets",
  "Health & Medicine",
  "Soccer",
  "Artificial Intelligence",
  "Arsenal FC",
  "Extreme Weather and Disasters",
];

export function CategoryBar() {
  return (
    <div className="border-b border-border bg-bg-primary">
      <div className="mx-auto flex max-w-(--container-biasly) items-center gap-2 overflow-x-auto px-4 py-3 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-text-primary">
          <PlusIcon className="h-4 w-4" />
        </span>
        {categories.map((category) => (
          <span
            key={category}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface px-4 py-1.5 text-body-sm text-text-primary"
          >
            {category}
            <PlusIcon className="h-3.5 w-3.5" />
          </span>
        ))}
        <ChevronRightIcon className="ml-1 h-5 w-5 shrink-0 text-text-secondary" />
      </div>
    </div>
  );
}
