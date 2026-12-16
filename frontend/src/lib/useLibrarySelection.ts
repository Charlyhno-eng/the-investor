import { useEffect, useRef } from "react";

// Only scroll the list itself. scrollIntoView would also move the workspace.
export function useLibrarySelection<T extends HTMLElement>(selection?: string) {
  const list = useRef<T>(null);
  useEffect(() => {
    const viewport = list.current;
    if (!viewport || !selection) return;
    const reveal = () => {
      const active = viewport.querySelector(
        '[aria-current="page"], button.selected',
      );
      if (!active) return;
      const frame = viewport.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.left < frame.left || item.right > frame.right)
        viewport.scrollLeft += item.left - frame.left;
      if (item.top < frame.top || item.bottom > frame.bottom)
        viewport.scrollTop += item.top - frame.top;
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [selection]);
  return list;
}
