'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const tolerance = 2;

export function useScrollRail<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [position, setPosition] = useState({ canGoBack: false, canGoForward: false, index: 0 });

  const update = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    const left = Math.min(Math.max(0, node.scrollLeft), max);
    const index =
      left > tolerance && left >= max - tolerance
        ? Math.max(0, node.children.length - 1)
        : Array.from(node.children).reduce((nearest, child, candidate, siblings) => {
            const leftFor = (el: Element) =>
              el.getBoundingClientRect().left - (siblings[0]?.getBoundingClientRect().left ?? 0);
            const previous = siblings[nearest];
            return !previous || Math.abs(leftFor(child) - left) < Math.abs(leftFor(previous) - left)
              ? candidate
              : nearest;
          }, 0);
    const canGoBack = left > tolerance;
    const canGoForward = left < max - tolerance;
    setPosition((current) =>
      current.canGoBack === canGoBack &&
      current.canGoForward === canGoForward &&
      current.index === index
        ? current
        : { canGoBack, canGoForward, index },
    );
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    update();
    return () => observer.disconnect();
  }, [update]);

  function move(direction: -1 | 1) {
    const node = ref.current;
    const card = node?.firstElementChild;
    if (!node || !card) return;
    const gap = Number.parseFloat(getComputedStyle(node).columnGap) || 0;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollBy({
      left: direction * (card.getBoundingClientRect().width + gap),
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }

  return { ref, update, move, ...position };
}
