'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
} from '@salon/ui';
import { Check, Plus, Tag as TagIcon, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  useAssignCustomerTag,
  useCreateCustomerTag,
  useCustomerTags,
  useUnassignCustomerTag,
} from '../hooks';
import type { CustomerTag } from '../types';

interface CustomerTagsManagerProps {
  customerId: string;
  assignedTags?: CustomerTag[];
  readOnly?: boolean;
}

export function CustomerTagsManager({
  customerId,
  assignedTags = [],
  readOnly = false,
}: CustomerTagsManagerProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  const { data: allTags = [], isLoading: isLoadingTags } = useCustomerTags();
  const assignTagMutation = useAssignCustomerTag();
  const unassignTagMutation = useUnassignCustomerTag();
  const createTagMutation = useCreateCustomerTag();

  const assignedTagIds = new Set(assignedTags.map((t) => t.id));

  async function handleToggleTag(tag: CustomerTag) {
    if (readOnly) return;
    try {
      if (assignedTagIds.has(tag.id)) {
        await unassignTagMutation.mutateAsync({ customerId, tagId: tag.id });
        toast.success(`Removed tag "${tag.name}"`);
      } else {
        await assignTagMutation.mutateAsync({ customerId, tagId: tag.id });
        toast.success(`Assigned tag "${tag.name}"`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update tag');
    }
  }

  async function handleCreateAndAssignTag() {
    const trimmed = newTagName.trim();
    if (!trimmed || readOnly) return;

    try {
      // Check if tag with same name already exists in business
      const existing = allTags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase());

      let tagId: string;
      if (existing) {
        tagId = existing.id;
      } else {
        const created = await createTagMutation.mutateAsync({ name: trimmed });
        tagId = created.id;
      }

      if (!assignedTagIds.has(tagId)) {
        await assignTagMutation.mutateAsync({ customerId, tagId });
        toast.success(`Assigned tag "${trimmed}"`);
      }

      setNewTagName('');
      setIsDropdownOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create tag');
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {assignedTags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill text-xs font-semibold bg-surface-faded border border-border text-primary shadow-sm transition-colors"
          >
            <TagIcon className="h-3 w-3 text-muted-foreground" />
            <span>{tag.name}</span>
            {!readOnly && (
              <button
                type="button"
                onClick={() => handleToggleTag(tag)}
                disabled={unassignTagMutation.isPending}
                aria-label={`Remove tag ${tag.name}`}
                className="p-0.5 rounded-full hover:bg-gray-200 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}

        {!readOnly && (
          <DropdownMenu open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-btn text-xs font-semibold h-7 px-2.5 gap-1 border-dashed border-border hover:bg-surface-faded cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Add tag</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-56 p-2 rounded-card border border-border bg-surface shadow-md space-y-2 z-50"
            >
              <div className="px-1 py-1">
                <Input
                  placeholder="Tag name…"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateAndAssignTag();
                    }
                  }}
                  className="h-8 text-xs"
                />
              </div>

              {newTagName.trim() && (
                <div className="px-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCreateAndAssignTag}
                    disabled={createTagMutation.isPending || assignTagMutation.isPending}
                    className="w-full rounded-btn text-xs font-semibold h-7 bg-primary text-primary-foreground hover:bg-gray-800 cursor-pointer"
                  >
                    Create &quot;{newTagName.trim()}&quot;
                  </Button>
                </div>
              )}

              <div className="max-h-48 overflow-y-auto space-y-0.5 pt-1 border-t border-border">
                {isLoadingTags ? (
                  <p className="text-2xs text-muted-foreground px-2 py-1.5">Loading tags…</p>
                ) : allTags.length === 0 ? (
                  <p className="text-2xs text-muted-foreground px-2 py-1.5">No tags yet</p>
                ) : (
                  allTags.map((tag) => {
                    const isAssigned = assignedTagIds.has(tag.id);
                    return (
                      <DropdownMenuItem
                        key={tag.id}
                        onClick={() => handleToggleTag(tag)}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-input cursor-pointer hover:bg-surface-faded"
                      >
                        <span className="truncate">{tag.name}</span>
                        {isAssigned && <Check className="h-3.5 w-3.5 text-primary" />}
                      </DropdownMenuItem>
                    );
                  })
                )}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
