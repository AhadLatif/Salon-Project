'use client';

import { Button, Input } from '@salon/ui';
import { AlertCircle, Loader2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { CustomerNote } from '../types';

interface CustomerDetailNotesTabProps {
  notes: CustomerNote[];
  isLoadingNotes: boolean;
  isNotesError?: boolean;
  onRetryNotes?: () => void;
  newNote: string;
  onNewNoteChange: (val: string) => void;
  onAddNote: (e: React.FormEvent) => void;
  isAddingNote: boolean;
  onDeleteNote: (noteId: string) => void;
  canAddNote?: boolean;
  canDeleteNote?: boolean;
}

export function CustomerDetailNotesTab({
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
}: CustomerDetailNotesTabProps) {
  return (
    <div className="space-y-6 animate-step-enter">
      {/* Add Note Form */}
      {canAddNote && (
        <form onSubmit={onAddNote} className="flex gap-3">
          <Input
            placeholder="Add formula, preference, or allergy note…"
            value={newNote}
            onChange={(e) => onNewNoteChange(e.target.value)}
            className="h-10 rounded-input text-xs px-3.5 flex-1"
          />
          <Button
            type="submit"
            disabled={!newNote.trim() || isAddingNote}
            size="sm"
            className="rounded-btn text-xs font-semibold px-4 h-10 gap-1.5 bg-primary text-primary-foreground"
          >
            {isAddingNote ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>Add</span>
          </Button>
        </form>
      )}

      {/* Notes Timeline List */}
      <div className="space-y-3">
        {isLoadingNotes ? (
          <div className="space-y-2">
            <div className="h-12 bg-surface-faded rounded-card animate-pulse" />
            <div className="h-12 bg-surface-faded rounded-card animate-pulse" />
          </div>
        ) : isNotesError ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger-subtle p-4 text-xs text-danger"
          >
            <div className="flex items-center gap-2">
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-danger" />
              <span>Unable to load stylist notes.</span>
            </div>
            {onRetryNotes && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetryNotes}
                className="rounded-btn h-8 px-3 text-xs font-semibold border-danger/30 text-danger hover:bg-surface gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </Button>
            )}
          </div>
        ) : notes.length === 0 ? (
          <p className="text-xs text-muted-foreground italic py-3 text-center">
            No stylist notes recorded for this client.
          </p>
        ) : (
          notes.map((n) => (
            <div
              key={n.id}
              className="group flex items-start justify-between rounded-card border border-border bg-surface-faded p-4 text-xs animate-step-enter"
            >
              <p className="text-primary whitespace-pre-wrap leading-relaxed">{n.note}</p>
              {canDeleteNote && (
                <button
                  type="button"
                  onClick={() => onDeleteNote(n.id)}
                  className="text-muted-foreground hover:text-danger ml-3 p-1 interactive-press-icon cursor-pointer rounded-btn"
                  aria-label="Delete note"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
