import {
  buildTilesFromNavigation,
  type HubBlock,
  type HubItem,
  type NavigationTileOverride,
} from '../hub';
import { type NavSection, PARTNER_NAVIGATION } from './partner-navigation.config';

export const MENU_NAVIGATION_OVERRIDES: Readonly<Record<string, NavigationTileOverride>> = {
  team: { expandSubItems: true },
};

export interface BuildPartnerMenuOptions {
  sections?: readonly NavSection[];
  extraTiles?: readonly HubItem[];
  extraBlocks?: readonly HubBlock[];
}

/**
 * Builds the declarative Menu Hub blocks dynamically from PARTNER_NAVIGATION.
 * Workspace switchers ("Add new business") and Account options (Profile, Security,
 * Client view, Sign out) live canonically in the top utility bars to avoid duplication.
 */
export function buildPartnerMenuBlocks(options: BuildPartnerMenuOptions = {}): HubBlock[] {
  const { sections = PARTNER_NAVIGATION, extraTiles = [], extraBlocks = [] } = options;

  const navTiles = buildTilesFromNavigation(sections, MENU_NAVIGATION_OVERRIDES).map(
    (tile): HubItem => {
      if (tile.id === 'team-members') return { ...tile, label: 'Team' };
      if (tile.id === 'team-roles') return { ...tile, label: 'Roles' };
      if (tile.id === 'branch') {
        return {
          ...tile,
          badge: (ctx) => (ctx.branches.length > 0 ? String(ctx.branches.length) : undefined),
        };
      }
      return tile;
    },
  );

  return [
    {
      id: 'menu-tiles',
      kind: 'tiles',
      items: [...navTiles, ...extraTiles],
    },
    ...extraBlocks,
  ];
}

export const DEFAULT_PARTNER_MENU_BLOCKS = buildPartnerMenuBlocks();
