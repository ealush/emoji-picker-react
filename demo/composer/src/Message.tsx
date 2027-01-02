import * as React from 'react';
import { getEmojiByUnified } from 'emoji-picker-react/data';

import { ReactionPicker, SharedContext } from './EmojiSurface';
import { Popover } from './Popover';
import { teamEmoji, type Pick } from './selection';

export type Reaction = { unified: string; count: number; mine?: boolean };

export type ChatMessage = {
  author: string;
  time: string;
  text: string;
  reactions?: Reaction[];
};

// `:shipit:` in message text becomes the team image.
function Text({ text }: { text: string }) {
  return (
    <p dir="auto">
      {text.split(/(:[a-z]+:)/i).map((part, index) => {
        const emoji = teamEmoji(part.slice(1, -1));
        return emoji && part.startsWith(':') && part.endsWith(':') ? (
          <img key={index} className="inline" src={emoji.imgUrl} alt={part} />
        ) : (
          part
        );
      })}
    </p>
  );
}

/** Add my reaction, or (from its chip) take it back. */
function react(list: Reaction[], unified: string, toggle: boolean) {
  const found = list.find((r) => r.unified === unified);
  if (!found) return [...list, { unified, count: 1, mine: true }];
  if (found.mine && !toggle) return list;
  return list
    .map((r) =>
      r === found
        ? { unified, count: r.count + (r.mine ? -1 : 1), mine: !r.mine }
        : r,
    )
    .filter((r) => r.count > 0);
}

export function Message({ author, time, text, reactions = [] }: ChatMessage) {
  const shared = React.useContext(SharedContext);
  const [list, setList] = React.useState(reactions);
  const chips = React.useRef<HTMLDivElement>(null);

  return (
    <li className="message">
      <span className="avatar" aria-hidden>
        {author[0]}
      </span>
      <div>
        <p className="meta">
          <strong>{author}</strong> <time>{time}</time>
        </p>
        <Text text={text} />
        <div className="reactions" ref={chips}>
          {list.map(({ unified, count, mine }) => {
            const team = teamEmoji(unified);
            const info = team
              ? undefined
              : getEmojiByUnified(unified, { emojiData: shared.emojiData });
            return (
              <button
                key={unified}
                type="button"
                className="chip"
                data-unified={unified}
                aria-pressed={!!mine}
                aria-label={shared.text.reaction(
                  team?.names.at(-1) ?? info?.name ?? unified,
                  count,
                )}
                onClick={() => {
                  setList((l) => react(l, unified, true));
                  // The last one of a kind leaves; focus must not go with it.
                  if (mine && count === 1) {
                    chips
                      .current!.querySelector<HTMLElement>('[aria-haspopup]')!
                      .focus();
                  }
                }}
              >
                {team ? (
                  <img className="inline" src={team.imgUrl} alt="" />
                ) : (
                  String.fromCodePoint(
                    ...unified.split('-').map((hex) => parseInt(hex, 16)),
                  )
                )}
                <span>{count}</span>
              </button>
            );
          })}
          <Popover label={shared.text.react(author)} button="☺＋">
            {(close) => (
              <ReactionPicker
                onPick={(pick: Pick) => {
                  setList((l) => react(l, pick.unified, false));
                  close();
                }}
              />
            )}
          </Popover>
        </div>
      </div>
    </li>
  );
}
