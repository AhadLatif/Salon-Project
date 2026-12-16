'use client';

import { Badge, Button, cn, Sheet, SheetContent, SheetDescription, SheetTitle } from '@salon/ui';
import { Loader2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { type CapabilityPolicy, useCapability } from '@/features/rbac';
import { resolveEditorCloseDecision } from '@/lib/form-draft';
import { EditorSheetDesktopSidebar } from './editor-sheet-desktop-sidebar';
import { EditorUnsavedChangesDialog } from './editor-unsaved-changes-dialog';
import { WORKSPACE_CONTENT_MAIN_CLASS, WorkspaceMobileTabRail } from './workspace-sidebar-nav';

interface EditorSheetContextValue {
  isReadOnly: boolean;
}

const EditorSheetContext = createContext<EditorSheetContextValue>({ isReadOnly: false });

export function useEditorSheet() {
  return useContext(EditorSheetContext);
}

export interface EditorTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  comingSoon?: boolean;
  disabled?: boolean;
}

export interface EditorTabGroup<T extends string = string> {
  title?: string;
  items: EditorTabItem<T>[];
}

export interface EditorSheetLayoutProps<T extends string = string> {
  title: string;
  badge?: {
    label: string;
    variant?: 'default' | 'outline' | 'secondary' | 'success' | 'danger' | 'muted';
  };
  isSubmitting?: boolean;
  isDirty?: boolean;
  submitLabel?: string;
  submittingLabel?: string;
  isSubmitDisabled?: boolean;
  onSubmit: () => void;
  onClose?: () => void;
  backHref: string;

  tabs: EditorTabItem<T>[] | EditorTabGroup<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;

  sidebarExtra?: React.ReactNode;
  error?: string | null;
  children: React.ReactNode;

  readOnly?: boolean;
  requiredPermission?: CapabilityPolicy;
}

function isGroupedTabs<T extends string>(
  tabs: EditorTabItem<T>[] | EditorTabGroup<T>[],
): tabs is EditorTabGroup<T>[] {
  return tabs.length > 0 && 'items' in tabs[0];
}

export function EditorSheetLayout<T extends string = string>({
  title,
  badge,
  isSubmitting = false,
  isDirty = false,
  submitLabel = 'Save',
  submittingLabel = 'Saving…',
  isSubmitDisabled = false,
  onSubmit,
  onClose,
  backHref,
  tabs,
  activeTab,
  onSelectTab,
  sidebarExtra,
  error,
  readOnly = false,
  requiredPermission,
  children,
}: EditorSheetLayoutProps<T>) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(true);
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);

  const { allowed: hasPermission } = useCapability(requiredPermission);
  const isReadOnly = readOnly || (requiredPermission ? !hasPermission : false);

  // Prefetch parent route for instant navigation on close
  useEffect(() => {
    router.prefetch(backHref);
  }, [router, backHref]);

  // Best-effort browser tab close / reload guard when unsaved edits exist
  useEffect(() => {
    if (!isDirty || isReadOnly || isSubmitting) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, isReadOnly, isSubmitting]);

  function performClose() {
    setIsDiscardDialogOpen(false);
    setIsOpen(false);
    if (onClose) {
      onClose();
      return;
    }
    router.push(backHref);
  }

  function requestClose(_reason: 'close-button' | 'sheet') {
    const decision = resolveEditorCloseDecision({ isSubmitting, isDirty, isReadOnly });
    if (decision === 'block') {
      return;
    }
    if (decision === 'confirm-discard') {
      setIsDiscardDialogOpen(true);
      return;
    }
    performClose();
  }

  // Normalize tabs to a flat list for mobile pills, and grouped for desktop sidebar
  const flatTabs: EditorTabItem<T>[] = isGroupedTabs(tabs)
    ? tabs.flatMap((group) => group.items)
    : tabs;

  const groupedTabs: EditorTabGroup<T>[] = isGroupedTabs(tabs) ? tabs : [{ items: tabs }];

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && requestClose('sheet')}>
        <SheetContent
          side="fullscreen"
          data-workspace-editor
          hideCloseButton
          className="p-0 border-0 bg-surface flex flex-col h-full overflow-hidden"
        >
          <SheetTitle className="sr-only">{title}</SheetTitle>
          <SheetDescription className="sr-only">
            {title} configuration and management form.
          </SheetDescription>

          {/* 1. STICKY TOP HEADER BAR */}
          <header
            data-workspace-editor-header
            className="bg-surface/95 backdrop-blur-md px-4 sm:px-8 py-3.5 sm:py-4 border-b border-border shrink-0 z-20"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-primary truncate">
                  {title}
                </h1>
                {badge && (
                  <Badge
                    variant={badge.variant || 'outline'}
                    className="text-xs hidden sm:inline-flex capitalize shrink-0"
                  >
                    {badge.label}
                  </Badge>
                )}
                {isReadOnly && (
                  <Badge variant="muted" className="text-xs inline-flex capitalize shrink-0">
                    View only
                  </Badge>
                )}
              </div>

              {/* Mobile View: X Close Icon Button (< lg) matching StaffEditorHeader */}
              <div className="flex lg:hidden items-center">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => requestClose('close-button')}
                  aria-label="Close"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:text-primary hover:bg-surface-faded transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none interactive-press-icon"
                >
                  <X className="h-6 w-6 stroke-[2]" />
                </button>
              </div>

              {/* Desktop View Action Buttons (≥ lg:) */}
              <div className="hidden lg:flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => requestClose('close-button')}
                  className="rounded-btn text-sm font-semibold h-10 px-5 border-border hover:bg-surface-faded cursor-pointer"
                >
                  Close
                </Button>

                {!isReadOnly && (
                  <Button
                    type="button"
                    onClick={onSubmit}
                    disabled={isSubmitting || isSubmitDisabled}
                    className="rounded-btn text-sm font-semibold h-10 px-6 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{submittingLabel}</span>
                      </span>
                    ) : (
                      submitLabel
                    )}
                  </Button>
                )}
              </div>
            </div>
          </header>

          {/* 2. MOBILE HORIZONTAL PILL TABS (< lg:) */}
          <div className="lg:hidden px-4 py-2.5 border-b border-border bg-surface shrink-0 z-10">
            <WorkspaceMobileTabRail
              ariaLabel="Editor sections"
              activeId={activeTab}
              items={flatTabs.map((tab) => ({
                id: tab.id,
                label: tab.label,
                icon: tab.icon,
                badge:
                  tab.badgeCount !== undefined && tab.badgeCount > 0 ? tab.badgeCount : undefined,
                disabled: tab.disabled,
                onClick: () => onSelectTab(tab.id),
              }))}
            />
          </div>

          {/* 3. SCROLLABLE FORM BODY & DESKTOP TWO-COLUMN LAYOUT */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
            <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              {/* Desktop Navigation Rail (≥ lg:) */}
              <EditorSheetDesktopSidebar
                groupedTabs={groupedTabs}
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                sidebarExtra={sidebarExtra}
              />

              {/* Main Form Content Canvas */}
              <main className={cn(WORKSPACE_CONTENT_MAIN_CLASS, 'max-w-3xl')}>
                {error && (
                  <div
                    role="alert"
                    className="mb-6 rounded-input border border-danger/40 bg-danger-subtle p-3.5 text-xs font-medium text-danger animate-fade-in"
                  >
                    {error}
                  </div>
                )}
                <EditorSheetContext.Provider value={{ isReadOnly }}>
                  <fieldset disabled={isReadOnly} className="border-0 p-0 m-0 min-w-0 contents">
                    {children}
                  </fieldset>
                </EditorSheetContext.Provider>
              </main>
            </div>
          </div>

          {/* 4. SHARED MOBILE & TABLET STICKY SAVE FOOTER (< lg:) — FE-07 */}
          {!isReadOnly && (
            <footer
              className="lg:hidden shrink-0 border-t border-border bg-surface/95 backdrop-blur-md px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20"
              data-workspace-editor-actions
            >
              <Button
                type="button"
                onClick={onSubmit}
                disabled={isSubmitting || isSubmitDisabled}
                className="w-full rounded-btn text-sm sm:text-base font-semibold h-11 sm:h-12 bg-primary text-primary-foreground shadow-sm hover:bg-gray-800 cursor-pointer"
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{submittingLabel}</span>
                  </span>
                ) : (
                  submitLabel
                )}
              </Button>
            </footer>
          )}
        </SheetContent>
      </Sheet>

      <EditorUnsavedChangesDialog
        open={isDiscardDialogOpen}
        onKeepEditing={() => setIsDiscardDialogOpen(false)}
        onDiscardChanges={performClose}
      />
    </>
  );
}
