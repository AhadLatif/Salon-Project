import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveEditorCloseDecision } from '@/lib/form-draft';

const mockPush = vi.fn();
const mockPrefetch = vi.fn();
let mockAllowed = true;

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    prefetch: mockPrefetch,
  }),
}));

vi.mock('@/features/rbac', () => ({
  useCapability: () => ({
    allowed: mockAllowed,
    status: mockAllowed ? 'allowed' : 'denied',
    isOwner: false,
    reason: mockAllowed ? 'permitted' : 'lacks_permission',
  }),
}));

// Render Radix Dialog/Sheet portals inline during SSR static-markup inspection
// while keeping all @salon/ui primitives and EditorSheetLayout components real.
vi.mock('@radix-ui/react-dialog', async () => {
  const actual =
    await vi.importActual<typeof import('@radix-ui/react-dialog')>('@radix-ui/react-dialog');
  return {
    ...actual,
    Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  };
});

import { TimePicker } from '@salon/ui';
import { User } from 'lucide-react';
import { BranchEditorHours } from '@/features/branches/components/branch-editor-hours';
import { ServiceCategoriesRail } from '@/features/services/components/service-categories-rail';
import { EditorSheetLayout } from '../editor-sheet-layout';
import { EditorUnsavedChangesDialog } from '../editor-unsaved-changes-dialog';
import { WorkspaceSidebarNav } from '../workspace-sidebar-nav';

describe('EditorSheetLayout & Unsaved-Changes Dismissal Contract (FE-07, FE-08)', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockPrefetch.mockReset();
    mockAllowed = true;
  });

  it('renders both desktop header Save and <lg sticky mobile footer Save with safe-area padding (FE-07)', () => {
    const html = renderToStaticMarkup(
      <EditorSheetLayout
        title="Edit service"
        submitLabel="Save changes"
        onSubmit={() => {}}
        backHref="/partner/services"
        tabs={[{ id: 'basic', label: 'Basic details' }]}
        activeTab="basic"
        onSelectTab={() => {}}
      >
        <div>Form body</div>
      </EditorSheetLayout>,
    );

    // Both desktop (>= lg) and mobile/tablet (< lg) submit buttons must render the exact submitLabel
    const saveMatches = html.match(/>Save changes</g) ?? [];
    expect(saveMatches).toHaveLength(2);

    // Mobile sticky footer must enforce <lg visibility and safe-area-inset-bottom padding
    expect(html).toContain('<footer class="lg:hidden');
    expect(html).toContain('pb-[max(0.75rem,env(safe-area-inset-bottom))]');
  });

  it('disables both desktop and mobile Save buttons when detail query is pending/errored (isSubmitDisabled=true) while keeping Close enabled', () => {
    const html = renderToStaticMarkup(
      <EditorSheetLayout
        title="Client details"
        submitLabel="Save changes"
        isSubmitDisabled={true}
        isSubmitting={false}
        onSubmit={() => {}}
        backHref="/partner/customers"
        tabs={[{ id: 'profile', label: 'Profile' }]}
        activeTab="profile"
        onSelectTab={() => {}}
      >
        <div>Skeleton</div>
      </EditorSheetLayout>,
    );

    // Extract all <button ...> tags to inspect disabled attributes accurately
    const buttonTags = html.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];
    const saveButtons = buttonTags.filter((tag) => tag.includes('Save changes'));
    const closeButtons = buttonTags.filter(
      (tag) => tag.includes('aria-label="Close"') || tag.includes('>Close<'),
    );

    expect(saveButtons).toHaveLength(2);
    for (const btn of saveButtons) {
      expect(btn).toContain('disabled=""');
    }

    expect(closeButtons).toHaveLength(2);
    for (const btn of closeButtons) {
      expect(btn).not.toContain('disabled=""');
    }
  });

  it('disables Save AND Close controls and renders submittingLabel while mutation is in flight (FE-07, FE-08)', () => {
    const html = renderToStaticMarkup(
      <EditorSheetLayout
        title="Edit location"
        submitLabel="Save changes"
        submittingLabel="Saving…"
        isSubmitting={true}
        isDirty={true}
        onSubmit={() => {}}
        backHref="/partner/branch"
        tabs={[{ id: 'general', label: 'General info' }]}
        activeTab="general"
        onSelectTab={() => {}}
      >
        <div>Form</div>
      </EditorSheetLayout>,
    );

    const buttonTags = html.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];
    const savingButtons = buttonTags.filter((tag) => tag.includes('Saving…'));
    const closeButtons = buttonTags.filter(
      (tag) => tag.includes('aria-label="Close"') || tag.includes('>Close<'),
    );

    expect(savingButtons).toHaveLength(2);
    for (const btn of savingButtons) {
      expect(btn).toContain('disabled=""');
    }

    expect(closeButtons).toHaveLength(2);
    for (const btn of closeButtons) {
      expect(btn).toContain('disabled=""');
    }

    expect(
      resolveEditorCloseDecision({ isSubmitting: true, isDirty: true, isReadOnly: false }),
    ).toBe('block');
    expect(
      resolveEditorCloseDecision({ isSubmitting: true, isDirty: false, isReadOnly: false }),
    ).toBe('block');
  });

  it('hides both Save buttons and disables fieldset when capability policy denies edit access', () => {
    mockAllowed = false;

    const html = renderToStaticMarkup(
      <EditorSheetLayout
        title="Edit service"
        submitLabel="Save changes"
        isDirty={true}
        requiredPermission="service.update"
        onSubmit={() => {}}
        backHref="/partner/services"
        tabs={[{ id: 'basic', label: 'Basic details' }]}
        activeTab="basic"
        onSelectTab={() => {}}
      >
        <input name="name" defaultValue="Haircut" />
      </EditorSheetLayout>,
    );

    expect(html).not.toContain('Save changes');
    expect(html).toContain('View only');
    expect(html).toContain('<fieldset disabled=""');
    // Read-only viewers must never be trapped by an unsaved-changes prompt
    expect(
      resolveEditorCloseDecision({ isSubmitting: false, isDirty: true, isReadOnly: true }),
    ).toBe('close');
  });

  it('distinguishes clean close vs dirty close and renders constitution-compliant confirmation dialog (FE-08)', () => {
    expect(
      resolveEditorCloseDecision({ isSubmitting: false, isDirty: false, isReadOnly: false }),
    ).toBe('close');
    expect(
      resolveEditorCloseDecision({ isSubmitting: false, isDirty: true, isReadOnly: false }),
    ).toBe('confirm-discard');

    const dialogHtml = renderToStaticMarkup(
      <EditorUnsavedChangesDialog
        open={true}
        onKeepEditing={() => {}}
        onDiscardChanges={() => {}}
      />,
    );

    expect(dialogHtml).toContain('Discard unsaved changes?');
    expect(dialogHtml).toContain(
      'You have unsaved changes that will be lost if you close this editor.',
    );
    expect(dialogHtml).toContain('Keep editing');
    expect(dialogHtml).toContain('Discard changes');
    // Verify DialogContent uses constitution shadow-lg, flex/grid/margin centering (no translate-x/y double-shift), and bounded viewport scroll
    expect(dialogHtml).toContain('shadow-lg');
    expect(dialogHtml).toContain('m-auto');
    expect(dialogHtml).not.toContain('translate-x-[-50%]');
    expect(dialogHtml).not.toContain('translate-y-[-50%]');
    expect(dialogHtml).not.toContain('shadow-xl');
    expect(dialogHtml).toContain('max-h-[calc(100dvh-2rem)]');
    expect(dialogHtml).toContain('overflow-y-auto');
  });

  it('renders unified WorkspaceSidebarNav with sticky aside wrapping footerSlot, concentric rounded-md items, and TimePicker', () => {
    const sidebarHtml = renderToStaticMarkup(
      <WorkspaceSidebarNav
        activeId="profile"
        sections={[
          {
            id: 'personal',
            title: 'Personal',
            items: [{ id: 'profile', label: 'Profile', icon: User, onClick: () => {} }],
          },
          {
            id: 'workspace',
            title: 'Workspace',
            items: [{ id: 'services', label: 'Services', badge: 4, onClick: () => {} }],
          },
        ]}
        cardFooter={<span>Footer action</span>}
        footerSlot={<div data-testid="archive-card">Archive Client</div>}
      />,
    );

    expect(sidebarHtml).toContain('rounded-card');
    expect(sidebarHtml).toContain('rounded-md');
    expect(sidebarHtml).toContain('p-4');
    expect(sidebarHtml).toContain('px-3.5 py-2.5');
    expect(sidebarHtml).toContain('aria-current="page"');
    // Sticky class belongs on <aside> wrapping both <nav> and footerSlot so footerSlot is never overlapped
    expect(sidebarHtml).toMatch(/<aside[^>]*lg:sticky/);
    expect(sidebarHtml).not.toMatch(/<nav[^>]*lg:sticky/);
    expect(sidebarHtml).toContain('Archive Client');
    expect(sidebarHtml).toContain('Footer action');
    // Navigation buttons inside the desktop card must not fall back to pill radii
    expect(sidebarHtml).not.toMatch(/<button[^>]*rounded-pill/);

    const timePickerHtml = renderToStaticMarkup(
      <TimePicker value="09:10" onChange={() => {}} ariaLabel="Shift start time" />,
    );
    expect(timePickerHtml).toContain('<button');
    expect(timePickerHtml).not.toContain('<input');
    expect(timePickerHtml).toContain('9:10 AM');
    expect(timePickerHtml).toContain('tabular-nums');
    expect(timePickerHtml).toContain('touch-manipulation');
    expect(timePickerHtml).toContain('select-none');
    expect(timePickerHtml).toContain('max-sm:h-11');
    expect(timePickerHtml).toContain('Open time options for Shift start time');
  });

  it('unifies ServiceCategoriesRail with WorkspaceSidebarNav styling and fixes BranchEditorHours mobile overflow', () => {
    const categoriesHtml = renderToStaticMarkup(
      <ServiceCategoriesRail
        categories={[
          {
            id: 'cat-1',
            businessId: 'biz-1',
            name: 'General Services',
            description: null,
            displayOrder: 1,
            isActive: true,
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
          },
        ]}
        totalServicesCount={1}
        categoryCounts={{ 'cat-1': 1 }}
        selectedCategoryId="all"
        onSelectCategory={() => {}}
        onOpenAddCategory={() => {}}
      />,
    );

    expect(categoriesHtml).toContain('All categories');
    expect(categoriesHtml).toContain('General Services');
    expect(categoriesHtml).toContain('Add category');
    expect(categoriesHtml).toContain('bg-primary text-primary-foreground');
    expect(categoriesHtml).toContain('rounded-md');
    expect(categoriesHtml).toContain('py-1.5 px-1.5 -mx-1.5');
    expect(categoriesHtml).toMatch(/<aside[^>]*lg:sticky/);

    const hoursHtml = renderToStaticMarkup(
      <BranchEditorHours
        openingHours={[
          { dayOfWeek: 1, isClosed: false, opensAt: '09:00', closesAt: '18:00' },
          { dayOfWeek: 4, isClosed: false, opensAt: '09:00', closesAt: '18:00' },
        ]}
        onChange={() => {}}
      />,
    );

    expect(hoursHtml).toContain('grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]');
    expect(hoursHtml).toContain('min-w-0');
    expect(hoursHtml).toContain('select-none');
    expect(hoursHtml).toContain('9:00 AM');
    expect(hoursHtml).toContain('6:00 PM');
  });
});
