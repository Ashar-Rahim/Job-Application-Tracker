import { Link } from "react-router-dom";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-md">
      <span className="grid size-7 place-items-center rounded-lg bg-ink text-white">
        <svg viewBox="0 0 32 32" className="size-4" aria-hidden>
          <path d="M8 17l5 5L24 10" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="text-[0.9375rem] font-semibold tracking-tight text-ink">Application Tracker</span>
    </Link>
  );
}
