import Link from "next/link";
import { SignInButton, UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { MenuIcon } from "@/components/icons";

const navLinks = [
  { label: "Home", active: true },
  { label: "For You", dot: true },
  { label: "Local" },
  { label: "Blindspot" },
];

export async function SiteHeader() {
  const { isAuthenticated } = await auth();

  return (
    <div className="border-b border-border bg-bg-primary">
      <div className="mx-auto flex h-16 max-w-(--container-biasly) items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3 md:gap-6">
          <MenuIcon className="h-5 w-5 shrink-0 text-text-primary" />
          <Link href="/" className="flex items-baseline gap-1.5">
            <span className="text-h3 font-bold text-text-primary">biasly</span>
            <span className="text-caption text-text-secondary">News</span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href="#"
                className={
                  link.active
                    ? "relative text-body-md font-medium text-text-primary after:absolute after:-bottom-5.25 after:left-0 after:h-0.5 after:w-full after:bg-text-primary"
                    : "flex items-center gap-1.5 text-body-md text-text-secondary"
                }
              >
                {link.label}
                {link.dot && (
                  <span className="h-1.5 w-1.5 rounded-full bg-bias-left" />
                )}
              </a>
            ))}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="hidden rounded-md bg-text-primary px-3 py-2 text-body-sm font-medium text-bg-primary sm:inline-flex sm:px-5"
          >
            Subscribe
          </button>
          {isAuthenticated ? (
            <UserButton />
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="inline-flex rounded-md border border-text-primary px-3 py-2 text-body-sm font-medium text-text-primary sm:px-5"
              >
                Login
              </button>
            </SignInButton>
          )}
        </div>
      </div>
    </div>
  );
}
