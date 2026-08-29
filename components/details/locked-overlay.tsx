import { SignInButton } from "@clerk/nextjs";
import { LockIcon } from "@/components/icons";

export function LockedOverlay({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="absolute inset-x-0 top-8 z-10 flex justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-border bg-bg-primary p-8 text-center shadow-lg">
        <LockIcon className="mx-auto h-8 w-8 text-text-secondary" />
        <p className="mt-4 text-h3 font-semibold text-text-primary">{title}</p>
        <p className="mt-2 text-body-sm text-text-secondary">{description}</p>
        <SignInButton mode="modal">
          <button
            type="button"
            className="mt-6 w-full rounded-md bg-text-primary px-6 py-2.5 text-body-sm font-medium text-bg-primary"
          >
            Sign In
          </button>
        </SignInButton>
      </div>
    </div>
  );
}
