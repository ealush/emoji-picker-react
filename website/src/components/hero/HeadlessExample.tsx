import * as Picker from 'emoji-picker-react/primitives';
import type { EmojiClickData } from 'emoji-picker-react/primitives';

import styles from './headless.module.css';

/** Your markup and your styles; the library keeps the behavior. */
export default function HeadlessExample({
  onEmojiClick,
}: {
  onEmojiClick: (data: EmojiClickData) => void;
}) {
  return (
    <Picker.Root
      className={styles.picker}
      autoFocusSearch={false}
      onEmojiClick={onEmojiClick}
    >
      <Picker.SearchInput className={styles.search} />
      <Picker.Viewport className={styles.viewport}>
        <Picker.List />
        <Picker.Empty className={styles.state} />
        <Picker.Loading className={styles.state} />
        <Picker.LoadError className={styles.state} />
      </Picker.Viewport>
    </Picker.Root>
  );
}
