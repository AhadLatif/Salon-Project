import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TimePicker,
} from '@salon/ui';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock('@/features/auth/session', () => ({
  useSession: () => ({
    partnerSession: {
      user: {
        id: 'user-1',
        fullName: 'Elena Vance',
        email: 'elena@salon.test',
      },
      status: 'authenticated',
    },
    logout: vi.fn(),
  }),
}));

vi.mock('@radix-ui/react-dropdown-menu', async () => {
  const actual = await vi.importActual<typeof import('@radix-ui/react-dropdown-menu')>(
    '@radix-ui/react-dropdown-menu',
  );
  return {
    ...actual,
    Root: ({ children }: { children: ReactNode }) => (
      <actual.Root open={true}>{children}</actual.Root>
    ),
    Portal: ({ children }: { children: ReactNode }) => <>{children}</>,
  };
});

vi.mock('@radix-ui/react-select', async () => {
  const actual =
    await vi.importActual<typeof import('@radix-ui/react-select')>('@radix-ui/react-select');
  return {
    ...actual,
    Root: ({ children, value }: { children: ReactNode; value?: string }) => (
      <actual.Root open={true} value={value}>
        {children}
      </actual.Root>
    ),
    Portal: ({ children }: { children: ReactNode }) => <>{children}</>,
  };
});

vi.mock('@radix-ui/react-dialog', async () => {
  const actual =
    await vi.importActual<typeof import('@radix-ui/react-dialog')>('@radix-ui/react-dialog');
  return {
    ...actual,
    Root: ({ children }: { children: ReactNode }) => (
      <actual.Root open={true}>{children}</actual.Root>
    ),
    Portal: ({ children }: { children: ReactNode }) => <>{children}</>,
  };
});

import { PartnerAccountMenu } from '../partner-account-menu';

describe('PartnerAccountMenu & Menu Surface Corner Concentricity', () => {
  it('links Personal profile directly to /partner/settings?tab=personal and omits Account security from top-bar menu', () => {
    const html = renderToStaticMarkup(<PartnerAccountMenu />);

    expect(html).toContain('Personal profile');
    expect(html).toContain('href="/partner/settings?tab=personal"');
    expect(html).toContain('Switch to Client view');
    expect(html).toContain('Sign out');
    expect(html).not.toContain('Account security');
    expect(html).not.toContain('/partner/profile');

    // Dropdown menu items inside rounded-card use concentric rounded-md rather than rounded-pill
    expect(html).toContain('rounded-card');
    expect(html).toContain('rounded-md');
    expect(html).not.toContain('rounded-pill');
  });

  it('Select renders options with concentric rounded-md inside rounded-card container', () => {
    const html = renderToStaticMarkup(
      <Select value="main">
        <SelectTrigger aria-label="Branch location">
          <SelectValue placeholder="Choose branch" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="main">Main</SelectItem>
          <SelectItem value="downtown">Downtown</SelectItem>
        </SelectContent>
      </Select>,
    );

    expect(html).toContain('rounded-card');
    expect(html).toContain('rounded-md');
    expect(html).not.toContain('rounded-pill');
  });

  it('TimePicker renders centered Material 3 dialog with clock dial SVG, AM/PM selector, mode switch, and tabular-nums', () => {
    const html = renderToStaticMarkup(
      <TimePicker value="17:10" onChange={() => {}} ariaLabel="Shift end time" />,
    );

    expect(html).toContain('5:10 PM');
    expect(html).toContain('Select time');
    expect(html).toContain('Shift end time');
    expect(html).toContain('role="slider"');
    expect(html).toContain('aria-label="AM or PM"');
    expect(html).toContain('Switch to text input mode');
    expect(html).toContain('rounded-modal');
    expect(html).toContain('m-auto');
    expect(html).toContain('shadow-lg');
    expect(html).toContain('overscroll-contain');
    expect(html).toContain('tabular-nums');
    expect(html).toContain('Cancel');
    expect(html).toContain('OK');
  });
});
