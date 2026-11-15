'use client';

import { cn } from '@salon/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ResolvedHubBlock, ResolvedHubItem } from './hub.types';

export interface HubRendererProps {
  blocks: readonly ResolvedHubBlock[];
  onAction?: (actionId: string, item: ResolvedHubItem) => void;
  onSelectTab?: (tabId: string, item: ResolvedHubItem) => void;
  pendingActionId?: string | null;
}

interface ItemWrapperProps {
  item: ResolvedHubItem;
  className: string;
  children: ReactNode;
  onAction?: (actionId: string, item: ResolvedHubItem) => void;
  onSelectTab?: (tabId: string, item: ResolvedHubItem) => void;
  isDisabled?: boolean;
}

function HubItemWrapper({
  item,
  className,
  children,
  onAction,
  onSelectTab,
  isDisabled = false,
}: ItemWrapperProps) {
  const { target, isActive } = item;

  if (target.type === 'route') {
    return (
      <Link href={target.href} aria-current={isActive ? 'page' : undefined} className={className}>
        {children}
      </Link>
    );
  }

  if (target.type === 'tab') {
    if (onSelectTab) {
      return (
        <button
          type="button"
          onClick={() => onSelectTab(target.tabId, item)}
          aria-current={isActive ? 'page' : undefined}
          className={className}
        >
          {children}
        </button>
      );
    }

    return (
      <Link href={target.href} aria-current={isActive ? 'page' : undefined} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => onAction?.(target.actionId, item)}
      className={className}
    >
      {children}
    </button>
  );
}

function HubTileItem({
  item,
  onAction,
  onSelectTab,
  pendingActionId,
}: {
  item: ResolvedHubItem;
  onAction?: HubRendererProps['onAction'];
  onSelectTab?: HubRendererProps['onSelectTab'];
  pendingActionId?: string | null;
}) {
  const Icon = item.icon;
  const isDisabled = item.target.type === 'action' && pendingActionId === item.target.actionId;

  return (
    <HubItemWrapper
      item={item}
      onAction={onAction}
      onSelectTab={onSelectTab}
      isDisabled={isDisabled}
      className={cn(
        'group flex min-h-26 flex-col justify-between gap-3.5 rounded-card border bg-surface p-4 text-left transition-colors duration-150 ease-out cursor-pointer select-none active:scale-[0.98]',
        item.isActive
          ? 'border-primary shadow-md'
          : 'border-gray-200/80 shadow-sm hover:border-gray-300 hover:bg-gray-50/70',
        isDisabled && 'opacity-60 pointer-events-none',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex size-7 items-center justify-center rounded-input transition-colors duration-150',
            item.isActive ? 'bg-primary text-primary-foreground' : 'text-primary',
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {item.badge ? (
          <span className="rounded-pill bg-surface-faded px-2 py-0.5 text-2xs font-semibold tabular-nums text-muted-foreground">
            {item.badge}
          </span>
        ) : null}
      </div>

      <div className="space-y-0.5">
        <span className="block text-sm font-semibold leading-snug text-primary text-balance">
          {item.label}
        </span>
        {item.subtitle ? (
          <span className="block text-xs leading-snug text-muted-foreground line-clamp-2 text-pretty">
            {item.subtitle}
          </span>
        ) : null}
      </div>
    </HubItemWrapper>
  );
}

function HubFeaturedItem({
  item,
  onAction,
  onSelectTab,
  pendingActionId,
}: {
  item: ResolvedHubItem;
  onAction?: HubRendererProps['onAction'];
  onSelectTab?: HubRendererProps['onSelectTab'];
  pendingActionId?: string | null;
}) {
  const Icon = item.icon;
  const isDisabled = item.target.type === 'action' && pendingActionId === item.target.actionId;

  return (
    <HubItemWrapper
      item={item}
      onAction={onAction}
      onSelectTab={onSelectTab}
      isDisabled={isDisabled}
      className={cn(
        'group flex min-h-16 w-full items-center justify-between gap-3 rounded-card border bg-surface px-4 py-3.5 text-left transition-colors duration-150 ease-out cursor-pointer select-none active:scale-[0.99]',
        item.isActive
          ? 'border-primary shadow-md'
          : 'border-gray-200/80 shadow-sm hover:border-gray-300 hover:bg-gray-50/70',
        isDisabled && 'opacity-60 pointer-events-none',
      )}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          className={cn(
            'inline-flex size-10 shrink-0 items-center justify-center rounded-input transition-colors duration-150',
            item.isActive
              ? 'bg-primary text-primary-foreground'
              : 'bg-surface-faded text-primary group-hover:bg-gray-200/70',
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary truncate">{item.label}</p>
          {item.subtitle ? (
            <p className="text-xs text-muted-foreground truncate mt-0.5">{item.subtitle}</p>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {item.badge ? (
          <span className="rounded-pill bg-surface-faded px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
            {item.badge}
          </span>
        ) : null}
        <ChevronRight
          className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </div>
    </HubItemWrapper>
  );
}

function HubListRow({
  item,
  onAction,
  onSelectTab,
  pendingActionId,
}: {
  item: ResolvedHubItem;
  onAction?: HubRendererProps['onAction'];
  onSelectTab?: HubRendererProps['onSelectTab'];
  pendingActionId?: string | null;
}) {
  const Icon = item.icon;
  const isDanger = item.tone === 'danger';
  const isDisabled = item.target.type === 'action' && pendingActionId === item.target.actionId;

  return (
    <HubItemWrapper
      item={item}
      onAction={onAction}
      onSelectTab={onSelectTab}
      isDisabled={isDisabled}
      className={cn(
        'group flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 ease-out cursor-pointer select-none first:rounded-t-card last:rounded-b-card',
        isDanger
          ? 'text-danger hover:bg-danger-subtle/60'
          : item.isActive
            ? 'bg-surface-faded text-primary'
            : 'text-primary hover:bg-surface-faded/70',
        isDisabled && 'opacity-60 pointer-events-none',
      )}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-input transition-colors duration-150',
            isDanger
              ? 'bg-danger-subtle text-danger'
              : item.isActive
                ? 'bg-primary text-primary-foreground'
                : 'bg-surface-faded text-primary group-hover:bg-gray-200/70',
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p
            className={cn(
              'text-sm font-semibold truncate',
              isDanger ? 'text-danger' : 'text-primary',
            )}
          >
            {item.label}
          </p>
          {item.subtitle ? (
            <p className="text-xs text-muted-foreground truncate mt-0.5">{item.subtitle}</p>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {item.badge ? (
          <span className="rounded-pill bg-surface-faded px-2.5 py-0.5 text-2xs font-semibold tabular-nums text-muted-foreground">
            {item.badge}
          </span>
        ) : null}
        {!isDanger ? (
          <ChevronRight
            className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        ) : null}
      </div>
    </HubItemWrapper>
  );
}

/**
 * Renders declarative HubBlocks (dynamic auto-wrapping tiles, featured rows, and grouped list cards).
 */
export function HubRenderer({ blocks, onAction, onSelectTab, pendingActionId }: HubRendererProps) {
  return (
    <div className="space-y-5">
      {blocks.map((block) => {
        if (block.kind === 'tiles') {
          return (
            <section key={block.id} aria-label={block.title || 'Workspace shortcuts'}>
              {block.title ? (
                <h2 className="mb-2.5 px-1 text-sm font-semibold text-primary text-balance">
                  {block.title}
                </h2>
              ) : null}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {block.items.map((item) => (
                  <HubTileItem
                    key={item.id}
                    item={item}
                    onAction={onAction}
                    onSelectTab={onSelectTab}
                    pendingActionId={pendingActionId}
                  />
                ))}
              </div>
            </section>
          );
        }

        if (block.kind === 'featured') {
          return (
            <section
              key={block.id}
              aria-label={block.title || 'Highlighted options'}
              className="space-y-2.5"
            >
              {block.title ? (
                <h2 className="px-1 text-sm font-semibold text-primary text-balance">
                  {block.title}
                </h2>
              ) : null}
              {block.items.map((item) => (
                <HubFeaturedItem
                  key={item.id}
                  item={item}
                  onAction={onAction}
                  onSelectTab={onSelectTab}
                  pendingActionId={pendingActionId}
                />
              ))}
            </section>
          );
        }

        return (
          <section key={block.id} aria-label={block.title || 'Options group'} className="space-y-2">
            {block.title ? (
              <h2 className="px-1 text-sm font-semibold text-primary text-balance">
                {block.title}
              </h2>
            ) : null}
            <div className="rounded-card border border-gray-200/80 bg-surface shadow-sm divide-y divide-gray-200/70">
              {block.items.map((item) => (
                <HubListRow
                  key={item.id}
                  item={item}
                  onAction={onAction}
                  onSelectTab={onSelectTab}
                  pendingActionId={pendingActionId}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
