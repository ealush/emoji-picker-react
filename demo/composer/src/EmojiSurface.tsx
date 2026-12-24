// The full picker (team-chat and community-forum recipes), also used
// collapsed as the reaction bar (reactions recipe). Every instance gets the
// same dataset, team emoji and recents from context.
import * as React from 'react';
import type { EmojiData } from 'emoji-picker-react/data';
import * as Picker from 'emoji-picker-react/primitives';

import { fromClick, toned, type Pick } from './selection';
import type { STRINGS } from './strings';
import { TEAM_EMOJIS } from './team';

export type Shared = {
  text: (typeof STRINGS)['en'];
  emojiData: EmojiData | undefined;
  labels: Partial<Picker.PickerLabels> | undefined;
  /** The preview strip's text when nothing is hovered. */
  caption: string | undefined;
  colorScheme: 'light' | 'dark' | 'auto';
  dir: 'ltr' | 'rtl';
  /** The app owns recents, so typed picks show up in the picker too. */
  recents: string[];
  record: (pick: Pick) => void;
  skinTone: Picker.SkinTonesValue;
  setSkinTone: (tone: Picker.SkinTonesValue) => void;
};

export const SharedContext = React.createContext<Shared>(null!);

function usePickerProps(onPick: (pick: Pick) => void) {
  const shared = React.useContext(SharedContext);
  return {
    appearance: 'default' as const,
    emojiData: shared.emojiData,
    labels: shared.labels,
    searchPlaceholder: shared.labels?.searchPlaceholder,
    previewConfig: shared.caption
      ? { defaultCaption: shared.caption }
      : undefined,
    colorScheme: shared.colorScheme,
    dir: shared.dir,
    customEmojis: TEAM_EMOJIS,
    skinTone: shared.skinTone as Picker.SkinTones,
    onSkinToneChange: shared.setSkinTone,
    suggestedEmojis: shared.recents,
    suggestedEmojisMode: Picker.SuggestionMode.RECENT,
    onEmojiClick: (data: Picker.EmojiClickData) => {
      const pick = fromClick(data);
      shared.record(pick);
      onPick(pick);
    },
  };
}

function Parts() {
  return (
    <>
      <Picker.Search>
        <Picker.SkinTone />
      </Picker.Search>
      <Picker.CategoryNav />
      <Picker.Viewport>
        <Picker.List />
        <Picker.Empty />
        <Picker.Loading />
        <Picker.LoadError />
      </Picker.Viewport>
      <Picker.Preview />
    </>
  );
}

export function FullPicker({ onPick }: { onPick: (pick: Pick) => void }) {
  return (
    // On a phone, focusing search would cover the message with a keyboard.
    <Picker.Root
      {...usePickerProps(onPick)}
      autoFocusSearch={!matchMedia('(max-width: 520px)').matches}
      className="picker"
    >
      <Parts />
    </Picker.Root>
  );
}

const REACTIONS = ['1f44d', '2764-fe0f', '1f602', '1f389', '1f440', '1f680'];

export function ReactionPicker({ onPick }: { onPick: (pick: Pick) => void }) {
  const [expanded, setExpanded] = React.useState(false);
  const props = usePickerProps(onPick);
  return (
    <Picker.Root
      {...props}
      className={expanded ? 'picker' : 'reaction-bar'}
      // The library's bar ignores the skin tone; it shows what it is given.
      reactions={REACTIONS.map((unified) =>
        toned(unified, props.skinTone, props.emojiData),
      )}
      reactionsDefaultOpen
      onReactionClick={props.onEmojiClick}
      onReactionsModeChange={(open) => setExpanded(!open)}
    >
      <Picker.Reactions />
      <Picker.Panel className="panel">
        <Parts />
      </Picker.Panel>
    </Picker.Root>
  );
}
