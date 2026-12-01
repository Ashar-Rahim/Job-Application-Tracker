import { Logo } from "./Logo";

/** Centered single-column layout for login / signup. */
export function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <div className="px-6 pt-8 sm:px-10">
        <Logo />
      </div>
      <main className="flex flex-1 items-start justify-center px-5 pt-12 pb-16 sm:pt-20">
        <div className="w-full max-w-[26rem]">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold">{title}</h1>
            {subtitle && <p className="mt-1.5 text-[0.9375rem] text-ink-subtle">{subtitle}</p>}
          </div>
          <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-card sm:p-8">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-ink-subtle">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
