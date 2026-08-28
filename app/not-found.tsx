import Link from "next/link";

export const metadata = {
  title: "Signal lost. ORBIT",
  description: "That transmission never arrived.",
};

/**
 * Branded 404. Same HUD language as the flight, so a wrong URL still feels like
 * part of the mission rather than a framework default.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] w-full items-center justify-center px-6">
      <div className="w-full max-w-md">
        <div className="flex items-baseline justify-between">
          <span className="hud-label">Telemetry</span>
          <span className="hud-label tabular">ERR 404</span>
        </div>

        <div className="my-5 h-px w-full bg-border" />

        <h1 className="text-[clamp(2.25rem,7vw,3.5rem)] font-light leading-[0.95] tracking-[-0.03em]">
          Signal lost.
        </h1>
        <p className="mt-5 max-w-[38ch] text-balance font-light leading-relaxed text-dust">
          There is nothing at these coordinates. The page either moved or never
          launched.
        </p>

        <Link
          href="/"
          className="mt-9 inline-flex cursor-pointer items-center whitespace-nowrap rounded-full bg-star px-7 py-3.5 text-sm font-medium text-void transition-transform duration-200 hover:scale-[1.03] active:scale-[0.99]"
        >
          Return to the pad
        </Link>

        <div className="mt-16 flex items-center justify-between border-t border-border pt-5">
          <span className="hud-label">ORBIT / MSN-04</span>
          <span className="hud-label tabular">NO CONTACT</span>
        </div>
      </div>
    </main>
  );
}
