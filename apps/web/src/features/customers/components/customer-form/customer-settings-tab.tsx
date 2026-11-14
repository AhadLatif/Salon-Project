'use client';

import { Button, Checkbox, Input } from '@salon/ui';
import { AlertCircle, Loader2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { UseFormRegister } from 'react-hook-form';

import type { ClientFormValues } from '../../schema';
import type { CustomerNote } from '../../types';

interface CustomerSettingsTabProps {
  register: UseFormRegister<ClientFormValues>;
  isEditing: boolean;
  notes: CustomerNote[];
  isLoadingNotes: boolean;
  isNotesError?: boolean;
  onRetryNotes?: () => void;
  newNote: string;
  onNewNoteChange: (value: string) => void;
  onAddNote: () => void;
  isAddingNote: boolean;
  onDeleteNote: (noteId: string) => void;
  canAddNote?: boolean;
  canDeleteNote?: boolean;
}

export function CustomerSettingsTab({
  register,
  isEditing,
  notes,
  isLoadingNotes,
  isNotesError = false,
  onRetryNotes,
  newNote,
  onNewNoteChange,
  onAddNote,
  isAddingNote,
  onDeleteNote,
  canAddNote = true,
  canDeleteNote = true,
}: CustomerSettingsTabProps) {
  return (
    <div className="space-y-8 animate-step-enter">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-primary">
          Settings & Notes
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
          Client preferences, marketing opt-ins, and private stylist notes.
        </p>
      </div>

      <div className="space-y-6">
        <label
          htmlFor="customer-settings-marketing-opt-in"
          className="flex items-start gap-4 rounded-card border border-border p-4 sm:p-5 bg-surface cursor-pointer hover:bg-surface-faded transition-colors shadow-sm"
        >
          <Checkbox
            id="customer-settings-marketing-opt-in"
            {...register('marketingOptIn')}
            className="mt-1"
            aria-label="Marketing communication consent"
          />
          <div>
            <p className="text-sm font-semibold text-primary">Marketing communication consent</p>
            <p className="text-xs text-muted-foreground mt-1">
              Client consents to receive promotions, seasonal offers, and newsletter updates.
            </p>
          </div>
        </label>

        {/* FE-09: Per-customer appointment reminder preference is not yet persisted in @salon/customer */}
        <div
          aria-disabled="true"
          className="flex items-start gap-4 rounded-card border border-border p-4 sm:p-5 bg-surface-faded/40 opacity-70 select-none shadow-sm"
        >
          <Checkbox
            disabled
            checked={false}
            readOnly
            aria-label="Booking notifications and reminders"
            className="mt-1"
          />
          <div className="flex-1">
            <p className="text-sm font-semibold text-primary">Booking notifications & reminders</p>
            <p className="text-xs text-muted-foreground mt-1">
              Per-client SMS and email reminder preferences will be configurable once the
              notification module launches.
            </p>
          </div>
        </div>

        {/* Stylist Private Notes (Only in editing mode when customer exists) */}
        {isEditing && (
          <div className="space-y-4 pt-6 border-t border-border">
            <div>
              <h3 className="text-sm font-bold text-primary uppercase tracking-wider">
                Private Stylist Notes
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Internal formula records, client preferences, or allergies visible only to staff.
              </p>
            </div>

            {canAddNote && (
              <div className="flex gap-3">
                <Input
                  placeholder="Add a formula, allergy, or styling note…"
                  value={newNote}
                  onChange={(e) => onNewNoteChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      onAddNote();
                    }
                  }}
                  className="h-11 sm:h-12 rounded-input text-sm px-4 flex-1"
                />
                <Button
                  type="button"
                  onClick={onAddNote}
                  disabled={!newNote.trim() || isAddingNote}
                  className="h-11 sm:h-12 px-5 sm:px-6 rounded-btn text-sm font-semibold gap-2 transition-[transform,background-color] duration-150 ease-out active:scale-[0.97]"
                >
                  {isAddingNote ? (
                    <Loader2 className="h-4 w-4 animate-spin text-surface" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>{isAddingNote ? 'Adding…' : 'Add note'}</span>
                </Button>
              </div>
            )}

            {/* Notes Timeline List */}
            <div className="space-y-3 mt-4 max-h-64 overflow-y-auto">
              {isLoadingNotes ? (
                <div className="space-y-2">
                  <div className="h-12 bg-surface-faded rounded-card animate-pulse" />
                  <div className="h-12 bg-surface-faded rounded-card animate-pulse" />
                </div>
              ) : isNotesError ? (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger-subtle p-3.5 text-xs text-danger"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Unable to load stylist notes.</span>
                  </div>
                  {onRetryNotes && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onRetryNotes}
                      className="rounded-btn text-xs font-semibold h-8 px-3 gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Retry</span>
                    </Button>
                  )}
                </div>
              ) : notes.length === 0 ? (
                <p className="text-xs sm:text-sm text-muted-foreground italic py-2">
                  No stylist notes recorded yet.
                </p>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    className="group flex items-start justify-between rounded-card border border-border bg-surface-faded p-4 text-xs sm:text-sm animate-step-enter"
                  >
                    <p className="text-primary whitespace-pre-wrap leading-relaxed">{n.note}</p>
                    {canDeleteNote && (
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="text-muted-foreground hover:text-danger ml-3 p-1.5 interactive-press-icon cursor-pointer rounded-btn"
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
