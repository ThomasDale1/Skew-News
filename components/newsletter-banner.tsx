export function NewsletterBanner() {
  return (
    <section className="bg-text-primary px-4 py-12 text-white">
      <div className="mx-auto flex max-w-(--container-biasly) flex-col items-center justify-between gap-6 sm:flex-row sm:gap-10">
        <div>
          <h2 className="text-h3 font-bold">Stay Informed. Stay Balanced.</h2>
          <p className="mt-1 text-body-sm text-white/70">
            Get the top stories and bias analysis delivered to your inbox.
          </p>
        </div>
        <div className="flex w-full max-w-sm items-center gap-2">
          <input
            type="email"
            placeholder="Enter your email"
            className="flex-1 rounded-md border border-white/20 bg-white/10 px-4 py-2.5 text-body-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-white/30"
          />
          <button
            type="button"
            className="shrink-0 rounded-md bg-white px-5 py-2.5 text-body-sm font-semibold text-text-primary"
          >
            Subscribe
          </button>
        </div>
      </div>
    </section>
  );
}
