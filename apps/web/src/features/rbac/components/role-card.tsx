'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@salon/ui';
import { Check, Copy, Edit2, MoreVertical, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { generateRoleAccessSummary } from '../fresha-permissions';
import type { Permission, Role } from '../types';

interface RoleCardProps {
  role: Role;
  catalog: Permission[];
  isDefault?: boolean;
  onSelect: (role: Role) => void;
  onRequestDelete: (role: Role) => void;
}

export function RoleCard({ role, catalog, isDefault, onSelect, onRequestDelete }: RoleCardProps) {
  const router = useRouter();
  const summaryText = generateRoleAccessSummary(role, catalog);

  return (
    <div className="group rounded-card border border-border bg-surface p-4 sm:p-5 shadow-sm hover:border-gray-300 transition-colors">
      <div className="flex items-start justify-between gap-4">
        {/* Left: Role Title, Default Checkmark, and Summary */}
        <button
          type="button"
          onClick={() => onSelect(role)}
          className="space-y-1.5 flex-1 min-w-0 text-left cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-none"
        >
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-primary tracking-tight truncate">
              {role.name}
            </h3>
            {isDefault && (
              <span
                className="inline-flex items-center justify-center h-4 w-4 rounded-full border border-gray-400 text-muted-foreground"
                title="Default role for new team members"
              >
                <Check className="h-2.5 w-2.5" />
              </span>
            )}
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">{summaryText}</p>
        </button>

        {/* Right: 3-Dots Action Menu */}
        <div className="shrink-0 relative z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-surface-faded cursor-pointer transition-colors"
                aria-label={`Actions for ${role.name}`}
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onClick={() => router.push(`/partner/roles/${role.id}`)}
                className="cursor-pointer text-xs gap-2 font-medium"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </DropdownMenuItem>

              <DropdownMenuItem asChild className="cursor-pointer text-xs gap-2 font-medium">
                <Link href={`/partner/roles/new?duplicateFrom=${role.id}`}>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Duplicate</span>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => !role.isSystem && onRequestDelete(role)}
                disabled={role.isSystem}
                className={`text-xs gap-2 font-medium ${
                  role.isSystem
                    ? 'opacity-40 cursor-not-allowed'
                    : 'text-danger hover:text-danger cursor-pointer'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
