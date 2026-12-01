import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { PAGE } from "@/lib/pageSize";


/**
 * Live, scaled preview of the server-rendered template (the exact HTML the PDF
 * uses). The iframe is sandboxed WITHOUT allow-scripts, so even if user content
 * slipped through escaping it could not execute; allow-same-origin only lets
 * this component write into it and measure its height.
 */
export function PreviewFrame({ html, pageSize = "A4", busy, onMeasure }) {
  const wrap = useRef(null);
  const frame = useRef(null);
  const [scale, setScale] = useState(0.5);
  const [height, setHeight] = useState(PAGE.A4.height);
  const page = PAGE[pageSize] ?? PAGE.A4;

  // Fit the sheet to the pane width.
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / page.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [page.width]);

  // Write new HTML in place (no navigation -> no flash, scroll position kept), then measure.
  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!doc || html == null) return;
    doc.open();
    doc.write(html);
    doc.close();
    let raf = requestAnimationFrame(() => {
      const h = Math.max(doc.documentElement.scrollHeight, page.height);
      setHeight(h);
      onMeasure?.(h);
    });
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = Math.max(doc.documentElement.scrollHeight, page.height);
        setHeight(h);
        onMeasure?.(h);
      });
    });
    if (doc.body) ro.observe(doc.body);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [html, page.height, onMeasure]);

  return (
    <div ref={wrap} className="relative w-full">
      <div className="relative overflow-hidden rounded-md shadow-card ring-1 ring-line" style={{ height: height * scale }}>
        <iframe
          ref={frame}
          title="Resume preview"
          sandbox="allow-same-origin"
          className="absolute top-0 left-0 origin-top-left border-0 bg-white"
          style={{ width: page.width, height, transform: `scale(${scale})` }}
          tabIndex={-1}
        />
        {html == null && <div className="absolute inset-0 animate-pulse bg-surface-muted" />}
      </div>
      {busy && (
        <div className="pointer-events-none absolute top-2 right-2 rounded-full bg-ink/70 px-2 py-0.5 text-[0.6875rem] text-white">
          Updating…
        </div>
      )}
    </div>
  );
}
