'use client';
import { createContext, type ReactNode, useContext, useState } from 'react';
import { emptyFilters, type Section } from './catalogue';

function useDiscoveryState() {
  const [section, setSection] = useState<Section>('Studios');
  const [filters, setFilters] = useState(emptyFilters);
  const [saved, setSaved] = useState<string[]>([]);
  const [onlySaved, setOnlySaved] = useState(false);
  function toggle(slug: string) {
    setSaved((current) =>
      current.includes(slug) ? current.filter((x) => x !== slug) : [...current, slug],
    );
  }

  return { section, setSection, filters, setFilters, saved, toggle, onlySaved, setOnlySaved };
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
