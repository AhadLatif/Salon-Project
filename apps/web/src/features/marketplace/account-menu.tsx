import * as Menu from '@radix-ui/react-dropdown-menu';
import { CalendarDays, Menu as Bars, CircleUserRound } from 'lucide-react';
import Link from 'next/link';
import { useSession } from '@/features/auth/session';
import s from './home.module.css';

export function AccountMenu() {
  const { user, status, logout } = useSession();
  return (
    <Menu.Root>
      <Menu.Trigger className={s.circle} aria-label="Account menu">
        <Bars size={20} />
        <span>Menu</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={12} className={s.menu}>
          {status === 'authenticated' && user ? (
            <>
              <Menu.Label>{user.fullName || user.email}</Menu.Label>
              <Menu.Item onSelect={() => void logout()}>Sign out</Menu.Item>
            </>
          ) : (
            <>
              <Menu.Item asChild>
                <Link href="/auth/choose?mode=login">
                  <CircleUserRound size={18} />
                  Log in
                </Link>
              </Menu.Item>
              <Menu.Item asChild>
                <Link href="/auth/choose?mode=register">Sign up</Link>
              </Menu.Item>
            </>
          )}
          <Menu.Item asChild>
            <Link href="/my-bookings">
              <CalendarDays size={18} aria-hidden="true" />
              My bookings
            </Link>
          </Menu.Item>
          <Menu.Item asChild>
            <Link href="/for-business">Salon for Business</Link>
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
