import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";

export function Placeholders({ count = 3 }) {
  return (
    <div role="status" aria-label="Loading questions">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="mb-4 flex h-16 items-center gap-5 rounded-xl border border-gray-200 bg-white px-5 motion-safe:animate-pulse">
          <div className="h-3 w-3/5 rounded bg-gray-200" />
          <div className="ml-auto h-6 w-1/5 rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

// Use the document scrollbar. The header and toolbar can change height at breakpoints.
export function QuestionList({ items, renderCard }) {
  const list = useRef(null);
  const [offset, setOffset] = useState(0);
  const enabled = items.length > 50;
  const getItemKey = useCallback(index => items[index]._id, [items]);
  const virtual = useWindowVirtualizer({
    enabled, count: items.length, getItemKey, estimateSize: () => 90,
    overscan: 5, scrollMargin: offset,
  });

  useLayoutEffect(() => {
    if (!enabled) return;
    const measure = () => setOffset(list.current.getBoundingClientRect().top + window.scrollY);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [enabled]);

  if (!enabled) return items.map(renderCard);
  return (
    <div ref={list} className="relative" style={{ height: virtual.getTotalSize() }}>
      {virtual.getVirtualItems().map(row => (
        <div key={row.key} ref={virtual.measureElement} data-index={row.index}
          className="absolute left-0 top-0 w-full flow-root"
          style={{ transform: `translateY(${row.start - offset}px)` }}>
          {renderCard(items[row.index])}
        </div>
      ))}
    </div>
  );
}
