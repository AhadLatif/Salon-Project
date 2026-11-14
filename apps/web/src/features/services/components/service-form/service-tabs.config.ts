import { Globe, MapPin, Sparkles, Users } from 'lucide-react';
import type { EditorTabGroup } from '@/components/layout/editor-sheet-layout';
import type { ActiveTab } from '../../schema';

export const SERVICE_TABS: EditorTabGroup<ActiveTab>[] = [
  {
    title: 'Core Details',
    items: [
      { id: 'basic', label: 'Basic details', icon: Sparkles },
      { id: 'locations', label: 'Locations', icon: MapPin },
      { id: 'team', label: 'Team members', icon: Users },
    ],
  },
  {
    title: 'Settings',
    items: [{ id: 'online', label: 'Online booking', icon: Globe }],
  },
];
