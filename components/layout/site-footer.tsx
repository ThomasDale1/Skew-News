import { InstagramIcon, LinkedInIcon, XIcon, YoutubeIcon } from "@/components/icons";

const columns = [
  {
    heading: "Company",
    links: ["About", "Careers", "Press", "Contact"],
  },
  {
    heading: "Help",
    links: ["Help Center", "Guides", "Privacy Policy", "Terms of Service"],
  },
];

const socialLinks = [
  { label: "X", Icon: XIcon },
  { label: "LinkedIn", Icon: LinkedInIcon },
  { label: "Instagram", Icon: InstagramIcon },
  { label: "YouTube", Icon: YoutubeIcon },
];

export function SiteFooter() {
  return (
    <footer className="bg-text-primary text-white/70">
      <div className="mx-auto max-w-(--container-biasly) px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-h4 font-bold text-bg-primary">biasly News</p>
            <p className="mt-2 text-body-sm">Balanced news coverage, powered by AI.</p>
          </div>
          {columns.map((column) => (
            <div key={column.heading}>
              <p className="text-body-sm font-medium text-bg-primary">{column.heading}</p>
              <ul className="mt-3 flex flex-col gap-2">
                {column.links.map((link) => (
                  <li key={link}>
                    <a href="#" className="text-body-sm hover:text-bg-primary">
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <p className="text-body-sm font-medium text-bg-primary">Connect</p>
            <div className="mt-3 flex items-center gap-4">
              {socialLinks.map(({ label, Icon }) => (
                <a key={label} href="#" aria-label={label} className="hover:text-bg-primary">
                  <Icon className="h-5 w-5" />
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-10 border-t border-white/10 pt-6 text-caption text-white/50">
          © 2026 Biasly News. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
