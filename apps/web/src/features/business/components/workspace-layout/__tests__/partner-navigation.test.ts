import { describe, expect, it } from 'vitest';
import {
  filterNavigationForUser,
  findNavigationItemByPathname,
  PARTNER_NAVIGATION,
} from '../partner-navigation.config';

describe('Partner Workspace Navigation Filtering', () => {
  it('allows full navigation access to System Owners regardless of permission set', () => {
    const emptyPermissions = new Set<string>();
    const filtered = filterNavigationForUser(PARTNER_NAVIGATION, emptyPermissions, true);

    expect(filtered.length).toBe(PARTNER_NAVIGATION.length);
    expect(filtered.map((s) => s.id)).toEqual(PARTNER_NAVIGATION.map((s) => s.id));
  });

  it('filters out all sections when non-owner has no permissions', () => {
    const emptyPermissions = new Set<string>();
    const filtered = filterNavigationForUser(PARTNER_NAVIGATION, emptyPermissions, false);

    expect(filtered).toHaveLength(0);
  });

  it('preserves only authorized sections matching held permissions', () => {
    const permissions = new Set<string>(['appointment.read']);
    const filtered = filterNavigationForUser(PARTNER_NAVIGATION, permissions, false);

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe('calendar');
    expect(filtered[0]?.groups[0]?.items[0]?.href).toBe('/partner/calendar');
  });

  it('filters sub-items inside a section based on item-level permissions', () => {
    // Team section requires ['staff.read', 'business.roles.manage']
    // User only has staff.read, not business.roles.manage
    const permissions = new Set<string>(['staff.read']);
    const filtered = filterNavigationForUser(PARTNER_NAVIGATION, permissions, false);

    expect(filtered).toHaveLength(1);
    const teamSection = filtered[0];
    expect(teamSection?.id).toBe('team');

    // team-members is visible, team-roles is excluded
    const teamItems = teamSection?.groups.flatMap((g) => g.items) ?? [];
    expect(teamItems).toHaveLength(1);
    expect(teamItems[0]?.id).toBe('team-members');
    expect(teamItems[0]?.href).toBe('/partner/team');
  });

  it('shows both sub-items when user has both staff.read and business.roles.manage', () => {
    const permissions = new Set<string>(['staff.read', 'business.roles.manage']);
    const filtered = filterNavigationForUser(PARTNER_NAVIGATION, permissions, false);

    expect(filtered).toHaveLength(1);
    const teamSection = filtered[0];
    const teamItems = teamSection?.groups.flatMap((g) => g.items) ?? [];
    expect(teamItems).toHaveLength(2);
    expect(teamItems.map((i) => i.id)).toEqual(['team-members', 'team-roles']);
  });

  it('correctly resolves findNavigationItemByPathname with custom filtered sections', () => {
    const permissions = new Set<string>(['appointment.read']);
    const filtered = filterNavigationForUser(PARTNER_NAVIGATION, permissions, false);

    // Matches accessible route
    const calendarItem = findNavigationItemByPathname('/partner/calendar', filtered);
    expect(calendarItem?.id).toBe('calendar');

    // Returns undefined for inaccessible route that was filtered out
    const servicesItem = findNavigationItemByPathname('/partner/services', filtered);
    expect(servicesItem).toBeUndefined();
  });
});
