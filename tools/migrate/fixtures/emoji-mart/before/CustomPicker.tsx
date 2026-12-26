import data from '@emoji-mart/data';
import Picker from '@emoji-mart/react';
import * as React from 'react';

const custom = [
  {
    id: 'team',
    name: 'Team',
    emojis: [
      {
        id: 'shipit',
        name: 'Ship it',
        keywords: ['deploy'],
        skins: [{ src: '/shipit.svg' }],
      },
    ],
  },
];

export function CustomPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Picker
      data={data}
      custom={custom}
      onEmojiSelect={(emoji: { id: string; src?: string }) =>
        onPick(`${emoji.id} ${emoji.src ?? ''}`)
      }
    />
  );
}
