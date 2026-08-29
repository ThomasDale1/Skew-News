import { Fragment } from "react";
import {
  Bell,
  Bookmark,
  Calendar,
  CheckCircle,
  Clock,
  ExternalLink,
  Info,
  Menu,
  MoreHorizontal,
  Search,
  Share2,
  SlidersHorizontal,
  Tag,
  TrendingUp,
  User,
} from "lucide-react";
import { Button } from "@/components/design-system/Button";
import { Chip } from "@/components/design-system/Chip";
import { BiasMeter } from "@/components/design-system/BiasMeter";
import { ArticleCardExample } from "@/components/design-system/ArticleCardExample";

const primaryColors = [
  { label: "Text Primary", hex: "#0D0D0F", className: "bg-text-primary" },
  { label: "Text Secondary", hex: "#6B7280", className: "bg-text-secondary" },
  { label: "Surface", hex: "#F6F6F6", className: "bg-surface" },
];

const semanticColors = [
  { label: "Left Bias", hex: "#B42318", className: "bg-bias-left" },
  { label: "Center", hex: "#E5E7EB", className: "bg-bias-center" },
  { label: "Right Bias", hex: "#1D4ED8", className: "bg-bias-right" },
];

const neutralColors = [
  { label: "BG Primary", hex: "#FFFFFF", className: "bg-bg-primary" },
  { label: "BG Secondary", hex: "#F0F0F0", className: "bg-bg-secondary" },
  { label: "Border", hex: "#E5E7EB", className: "bg-border" },
  { label: "Divider", hex: "#E5E7EB", className: "bg-divider" },
];

const typeStyles = [
  { name: "H1", usage: "Page / Screen Title", size: "32px", weight: "Bold", lineHeight: "1.2", className: "text-h1" },
  { name: "H2", usage: "Section Title", size: "24px", weight: "SemiBold", lineHeight: "1.3", className: "text-h2" },
  { name: "H3", usage: "Card / Module Title", size: "20px", weight: "SemiBold", lineHeight: "1.3", className: "text-h3" },
  { name: "H4", usage: "Subheading", size: "16px", weight: "Medium", lineHeight: "1.4", className: "text-h4" },
  { name: "Body Large", usage: "Important content", size: "16px", weight: "Regular", lineHeight: "1.6", className: "text-body-lg" },
  { name: "Body Medium", usage: "Body text", size: "14px", weight: "Regular", lineHeight: "1.6", className: "text-body-md" },
  { name: "Body Small", usage: "Supporting text", size: "13px", weight: "Regular", lineHeight: "1.6", className: "text-body-sm" },
  { name: "Caption", usage: "Labels, meta text", size: "11px", weight: "Regular", lineHeight: "1.4", className: "text-caption" },
];

const buttonRows: { label: string; variant: "primary" | "secondary" | "text" }[] = [
  { label: "Primary", variant: "primary" },
  { label: "Secondary", variant: "secondary" },
  { label: "Text", variant: "text" },
];

const buttonStates: { label: string; state: "default" | "hover" | "outline" | "disabled" }[] = [
  { label: "Default", state: "default" },
  { label: "Hover", state: "hover" },
  { label: "Outline", state: "outline" },
  { label: "Disabled", state: "disabled" },
];

const spacingScale = [4, 8, 16, 24, 32, 40, 64];

const shadows = [
  { name: "Small", className: "shadow-sm", value: "0px 1px 2px rgba(0,0,0,0.05)" },
  { name: "Medium", className: "shadow-md", value: "0px 4px 12px rgba(0,0,0,0.08)" },
  { name: "Large", className: "shadow-lg", value: "0px 12px 24px rgba(0,0,0,0.12)" },
];

const radii = [
  { name: "Small", className: "rounded-sm", value: "4px" },
  { name: "Medium", className: "rounded-md", value: "8px" },
  { name: "Large", className: "rounded-lg", value: "12px" },
  { name: "Full", className: "rounded-full", value: "9999px" },
];

const icons = [
  { name: "Menu", Icon: Menu },
  { name: "Search", Icon: Search },
  { name: "Bookmark", Icon: Bookmark },
  { name: "Clock", Icon: Clock },
  { name: "Info", Icon: Info },
  { name: "Share", Icon: Share2 },
  { name: "External Link", Icon: ExternalLink },
  { name: "Calendar", Icon: Calendar },
  { name: "Trending Up", Icon: TrendingUp },
  { name: "Tag", Icon: Tag },
  { name: "User", Icon: User },
  { name: "Bell", Icon: Bell },
  { name: "Sliders", Icon: SlidersHorizontal },
  { name: "Check Circle", Icon: CheckCircle },
  { name: "More Horizontal", Icon: MoreHorizontal },
];

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-border bg-bg-primary p-6">
      <h2 className="mb-4 text-h2 text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  return (
    <div className="min-h-full bg-surface">
      <main
        className="mx-auto grid max-w-biasly gap-6 p-6"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}
      >
        {/* 1. Brand */}
        <Panel title="Brand">
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <div>
              <p className="text-h1 leading-none text-text-primary">biasly</p>
              <p className="text-right text-h4 font-normal text-text-secondary">
                News
              </p>
            </div>
            <p className="text-body-md text-text-secondary">
              Balanced news coverage,
              <br />
              powered by AI.
            </p>
          </div>
        </Panel>

        {/* 2. Colors */}
        <Panel title="Colors">
          <div className="flex flex-col gap-6">
            <div>
              <h3 className="mb-3 text-h4 text-text-primary">Primary</h3>
              <div className="flex flex-wrap gap-4">
                {primaryColors.map((c) => (
                  <div key={c.label} className="flex flex-col gap-2">
                    <div
                      className={`h-16 w-16 rounded-md border border-border ${c.className}`}
                    />
                    <span className="text-body-sm text-text-primary">{c.label}</span>
                    <span className="text-caption text-text-secondary">{c.hex}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-3 text-h4 text-text-primary">Semantic</h3>
              <div className="flex flex-wrap gap-4">
                {semanticColors.map((c) => (
                  <div key={c.label} className="flex flex-col gap-2">
                    <div
                      className={`h-16 w-16 rounded-md border border-border ${c.className}`}
                    />
                    <span className="text-body-sm text-text-primary">{c.label}</span>
                    <span className="text-caption text-text-secondary">{c.hex}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-3 text-h4 text-text-primary">Neutrals</h3>
              <div className="flex flex-wrap gap-4">
                {neutralColors.map((c) => (
                  <div key={c.label} className="flex flex-col gap-2">
                    <div
                      className={`h-16 w-16 rounded-md border border-border ${c.className}`}
                    />
                    <span className="text-body-sm text-text-primary">{c.label}</span>
                    <span className="text-caption text-text-secondary">{c.hex}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Panel>

        {/* 3. Typography */}
        <Panel title="Typography">
          <p className="text-caption text-text-secondary">Font Family</p>
          <p className="mb-2 text-h1 text-text-primary">Poppins</p>
          <p className="mb-4 text-body-sm text-text-secondary">
            Poppins is a modern geometric sans-serif typeface that ensures clarity and
            excellent readability.
          </p>
          <div className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-x-4 gap-y-1 pb-2 text-caption text-text-secondary">
            <span>Style</span>
            <span />
            <span>Size</span>
            <span>Weight</span>
            <span>Line Height</span>
          </div>
          <div className="flex flex-col divide-y divide-divider">
            {typeStyles.map((t) => (
              <div
                key={t.name}
                className="grid grid-cols-[auto_1fr_auto_auto_auto] items-baseline gap-x-4 gap-y-1 py-3"
              >
                <span className={`${t.className} text-text-primary`}>{t.name}</span>
                <span className="text-body-sm text-text-secondary">{t.usage}</span>
                <span className="text-body-sm text-text-secondary">{t.size}</span>
                <span className="text-body-sm text-text-secondary">{t.weight}</span>
                <span className="text-body-sm text-text-secondary">{t.lineHeight}</span>
              </div>
            ))}
          </div>
        </Panel>

        {/* 4. UI Elements */}
        <Panel title="UI Elements">
          <div className="flex flex-col gap-8">
            <div>
              <h3 className="mb-3 text-h4 text-text-primary">Buttons</h3>
              <div className="grid grid-cols-[auto_repeat(4,1fr)] items-center gap-3">
                <span />
                {buttonStates.map((s) => (
                  <span
                    key={s.label}
                    className="text-caption text-text-secondary"
                  >
                    {s.label}
                  </span>
                ))}
                {buttonRows.map((row) => (
                  <Fragment key={row.variant}>
                    <span className="text-body-sm text-text-primary">
                      {row.label}
                    </span>
                    {buttonStates.map((s) => {
                      const noVariant =
                        row.variant === "text" &&
                        (s.state === "outline" || s.state === "disabled");
                      return noVariant ? (
                        <span
                          key={`${row.variant}-${s.state}`}
                          className="text-center text-text-secondary"
                        >
                          —
                        </span>
                      ) : (
                        <Button
                          key={`${row.variant}-${s.state}`}
                          variant={row.variant}
                          state={s.state}
                        >
                          Button
                        </Button>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-h4 text-text-primary">Chip / Category</h3>
              <div className="flex flex-wrap gap-2">
                <Chip label="World Cup" withPlus />
                <Chip label="IPL" withPlus />
                <Chip label="Business & Markets" />
                <Chip label="More" withPlus />
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-h4 text-text-primary">Bias Meter</h3>
              <BiasMeter left={25} center={50} right={25} />
            </div>
          </div>
        </Panel>

        {/* 5. Card example */}
        <Panel title="Card Example">
          <ArticleCardExample />
        </Panel>

        {/* 6. Icons */}
        <Panel title="Icons">
          <div className="grid grid-cols-5 gap-6">
            {icons.map(({ name, Icon }) => (
              <div key={name} className="flex items-center justify-center">
                <Icon className="h-6 w-6 text-text-primary" strokeWidth={2} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-caption text-text-secondary">
            Line style · 2px stroke · Rounded caps
          </p>
        </Panel>

        {/* 7. Spacing system */}
        <Panel title="Spacing System">
          <p className="mb-1 text-caption text-text-secondary">4px base unit</p>
          <div className="flex h-24 items-end gap-3">
            {spacingScale.map((px) => (
              <div
                key={px}
                className="w-8 rounded-sm bg-indigo-200"
                style={{ height: `${px}px` }}
              />
            ))}
          </div>
          <div className="mt-2 flex gap-3">
            {spacingScale.map((px) => (
              <span
                key={px}
                className="w-8 text-center text-caption text-text-secondary"
              >
                {px}px
              </span>
            ))}
          </div>
          <p className="mt-4 text-body-md text-text-secondary">
            Consistent spacing scale based on 4px base unit
          </p>
        </Panel>

        {/* 8. Grid system */}
        <Panel title="Grid System">
          <div className="grid grid-cols-12 gap-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-24 rounded-sm bg-indigo-200" />
            ))}
          </div>
          <p className="mt-3 text-caption text-text-secondary">
            Container 1280px · Columns 12 · Gutter 24px · Margin 24px
          </p>
        </Panel>

        {/* 9. Shadows */}
        <Panel title="Shadows">
          <div className="flex flex-col gap-4">
            {shadows.map((s) => (
              <div key={s.name} className="flex items-center gap-4">
                <div
                  className={`h-10 w-10 shrink-0 rounded-md bg-bg-primary ${s.className}`}
                />
                <div>
                  <p className="text-body-sm font-medium text-text-primary">
                    {s.name.toUpperCase()}
                  </p>
                  <p className="text-caption text-text-secondary">{s.value}</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* 10. Border radius */}
        <Panel title="Border Radius">
          <div className="flex flex-col gap-4">
            {radii.map((r) => (
              <div key={r.name} className="flex items-center gap-4">
                <div
                  className={`h-10 w-10 shrink-0 border border-border bg-bg-secondary ${r.className}`}
                />
                <div>
                  <p className="text-body-sm font-medium text-text-primary">
                    {r.name.toUpperCase()}
                  </p>
                  <p className="text-caption text-text-secondary">{r.value}</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </main>

      {/* 11. Footer bar */}
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-4 bg-text-primary px-6 py-6 text-bg-primary">
        <div className="flex items-center gap-4">
          <div className="flex items-baseline gap-1">
            <span className="text-h4 font-bold">biasly</span>
            <span className="text-caption font-normal text-bg-primary/70">
              News
            </span>
          </div>
          <p className="text-caption text-bg-primary/70">
            Balanced news coverage, powered by AI.
          </p>
        </div>
        <div className="text-center">
          <p className="text-body-sm">Design System v1.0</p>
          <p className="text-caption text-bg-primary/70">June 1, 2026</p>
        </div>
        <p className="text-body-sm">Stay consistent. Stay unbiased.</p>
      </footer>
    </div>
  );
}
