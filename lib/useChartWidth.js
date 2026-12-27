'use client';

import { useCallback, useRef, useState } from 'react';

// The real width of a chart's box. Drawing an SVG at that size (instead of
// stretching a fixed viewBox) keeps its text the same size on every screen.
// Returns [ref for the box, width]; `fallback` is used until it is measured.
export function useChartWidth(fallback = 640) {
  const [width, setWidth] = useState(fallback);
  const observer = useRef(null);
  const ref = useCallback((el) => {
    observer.current?.disconnect();
    if (!el) return;
    observer.current = new ResizeObserver(([entry]) => {
      const w = Math.floor(entry.contentRect.width);
      if (w > 0) setWidth(w);
    });
    observer.current.observe(el);
  }, []);
  return [ref, width];
}
