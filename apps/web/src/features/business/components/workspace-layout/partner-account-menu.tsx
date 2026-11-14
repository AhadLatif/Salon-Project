'use client';

import {
  Avatar,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@salon/ui';
import { ArrowLeftRight, LogOut, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useSession } from '@/features/auth/session';

export interface PartnerAccountMenuProps {
  /** 'compact' for desktop top bar, 'touch' for 44x44 mobile menu trigger. */
  triggerSize?: 'compact' | 'touch';
}

function getInitials(fullName?: string | null, email?: string | null): string {
  const source = fullName?.trim() || email?.trim() || 'P';
  const parts = source.split(/\s+/);
  if (parts.length >= 2 && parts[0]?.[0] && parts[1]?.[0]) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Single consistent user account menu across desktop topbar and mobile Menu header.
 * Centralizes Personal profile, Switch to Client view, and Sign out.
 * Account security lives inside Workspace settings -> Account security.
 */
export function PartnerAccountMenu({ triggerSize = 'compact' }: PartnerAccountMenuProps) {
  const router = useRouter();
  const { partnerSession, logout } = useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const user = partnerSession?.user;
  const userFullName = user?.fullName || 'Partner';
  const initials = getInitials(user?.fullName, user?.email);

  const handleLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await logout('partner');
      router.replace('/partner/login');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="User account menu"
          className={cn(
            'inline-flex shrink-0 items-center justify-center rounded-full transition-opacity duration-150 hover:opacity-85 cursor-pointer',
            triggerSize === 'touch' ? 'size-11' : 'size-8',
          )}
        >
          <Avatar
            initials={initials}
            size={triggerSize === 'touch' ? 'md' : 'sm'}
            alt={userFullName}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-3 py-2 border-b border-border">
          <p className="font-semibold text-xs text-primary truncate">{userFullName}</p>
          {user?.email ? (
            <p className="text-2xs text-muted-foreground truncate">{user.email}</p>
          ) : null}
        </div>
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href="/partner/settings?tab=personal" className="flex items-center gap-2 text-xs">
            <User className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Personal profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer">
          <Link href="/" className="flex items-center gap-2 text-xs">
            <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Switch to Client view</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={isSigningOut}
          onSelect={() => {
            void handleLogout();
          }}
          className="flex items-center gap-2 text-xs text-danger focus:text-danger cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isSigningOut ? 'Signing out…' : 'Sign out'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
