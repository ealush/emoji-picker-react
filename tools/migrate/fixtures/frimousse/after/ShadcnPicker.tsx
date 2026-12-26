'use client';

import '../shadcn.css';
import {
  type CategoryHeaderRenderProps,
  type EmojiRenderProps,
  Empty,
  List,
  LoadError,
  Loading,
  Root,
  SearchInput,
  useActiveEmoji,
  Viewport,
} from 'emoji-picker-react/primitives';
import { LoaderIcon, SearchIcon } from 'lucide-react';
import type * as React from 'react';
import { cn } from '@/lib/utils';

export function EmojiPicker({
  className,
  ...props
}: React.ComponentProps<typeof Root>) {
  return (
    <Root
      className={cn(
        'bg-popover text-popover-foreground isolate flex h-full w-fit flex-col overflow-hidden rounded-md [--epr-emoji-size:20px] [--epr-emoji-padding:4px]',
        className,
      )}
      data-slot="emoji-picker"
      columns={9}
      cssLayer="epr"
      keepSearchFocus
      {...props}
    />
  );
}

export function EmojiPickerSearch({ className }: { className?: string }) {
  return (
    <div
      className={cn('flex h-9 items-center gap-2 border-b px-3', className)}
      data-slot="emoji-picker-search-wrapper"
    >
      <SearchIcon className="size-4 shrink-0 opacity-50" />
      <SearchInput
        className="outline-hidden placeholder:text-muted-foreground flex h-10 w-full rounded-md bg-transparent py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        data-slot="emoji-picker-search"
      />
    </div>
  );
}

function Cell({ emoji, className, ...props }: EmojiRenderProps) {
  return (
    <button
      {...props}
      className={cn(
        'hover:bg-accent focus-visible:bg-accent data-[epr-highlighted]:bg-accent flex size-7 items-center justify-center rounded-sm text-base',
        className,
      )}
      data-slot="emoji-picker-emoji"
    >
      {emoji.emoji}
    </button>
  );
}

function Header({ category, className, ...props }: CategoryHeaderRenderProps) {
  return (
    <div
      {...props}
      className={cn(
        className,
        'bg-popover text-muted-foreground px-3 pb-2 pt-3.5 text-xs leading-none',
      )}
      data-slot="emoji-picker-category-header"
    >
      {category.name}
    </div>
  );
}

export function EmojiPickerContent({ className }: { className?: string }) {
  return (
    <Viewport
      className={cn('outline-hidden relative flex-1', className)}
      data-slot="emoji-picker-viewport"
    >
      <Loading className="absolute inset-0 flex items-center justify-center text-muted-foreground">
        <LoaderIcon className="size-4 animate-spin" />
      </Loading>
      <LoadError />
      <Empty className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
        No emoji found.
      </Empty>
      <List
        className="select-none pb-1"
        components={{ Emoji: Cell, CategoryHeader: Header }}
      />
    </Viewport>
  );
}

export function EmojiPickerFooter({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  const emoji = useActiveEmoji();
  return (
    <div
      className={cn(
        'flex w-full min-w-0 items-center gap-1 border-t p-2 [contain:inline-size]',
        className,
      )}
      data-slot="emoji-picker-footer"
      {...props}
    >
      {emoji ? (
        <>
          <div className="flex size-7 flex-none items-center justify-center text-lg">
            {emoji.emoji}
          </div>
          <span className="text-secondary-foreground truncate text-xs">
            {emoji.names[emoji.names.length - 1]}
          </span>
        </>
      ) : (
        <span className="text-muted-foreground ml-1.5 flex h-7 items-center truncate text-xs">
          Select an emoji…
        </span>
      )}
    </div>
  );
}

export function ShadcnPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="h-[340px]">
      <EmojiPicker onEmojiClick={({ emoji }) => onPick(emoji)}>
        <EmojiPickerSearch />
        <EmojiPickerContent />
        <EmojiPickerFooter />
      </EmojiPicker>
    </div>
  );
}
