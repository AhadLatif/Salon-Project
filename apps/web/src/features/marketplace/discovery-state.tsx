'use client';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { emptyFilters, type Section } from './catalogue';

const savedStudiosKey = 'salon_saved_studios';

function readSavedStudios(): string[] | null {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(savedStudiosKey) ?? '[]');
    return Array.isArray(saved)
      ? saved.filter((slug): slug is string => typeof slug === 'string')
      : [];
  } catch {
    // Keeping the current selection in memory also works when storage is unavailable.
    return null;
  }
}

function useDiscoveryState() {
  const [section, setSection] = useState<Section>('Studios');
  const [filters, setFilters] = useState(emptyFilters);
  const [saved, setSaved] = useState<string[]>([]);
  const memoryOnly = useRef(false);

  useEffect(() => {
    function restore() {
      if (memoryOnly.current) return;
      const stored = readSavedStudios();
      if (stored) setSaved(stored);
    }

    function sync(event: StorageEvent) {
      if (event.key === savedStudiosKey || event.key === null) restore();
    }

    restore();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function toggle(slug: string) {
    const current = memoryOnly.current ? saved : (readSavedStudios() ?? saved);
    const next = current.includes(slug)
      ? current.filter((item) => item !== slug)
      : [...current, slug];
    setSaved(next);
    try {
      window.localStorage.setItem(savedStudiosKey, JSON.stringify(next));
      memoryOnly.current = false;
    } catch {
      memoryOnly.current = true;
    }
  }

  return { section, setSection, filters, setFilters, saved, toggle };
}
const Context = createContext<ReturnType<typeof useDiscoveryState> | null>(null);
export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const state = useDiscoveryState();
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useDiscovery() {
  const state = useContext(Context);
  if (!state) throw new Error('DiscoveryProvider is required');
  return state;
}
