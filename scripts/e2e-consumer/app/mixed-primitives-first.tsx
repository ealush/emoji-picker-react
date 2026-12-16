// Evaluation order under test: the primitives entry, then the CDN entry.
import * as Primitives from 'emoji-picker-react/primitives';
import CdnPicker from 'emoji-picker-react/cdn';

import { mountMixed } from './mixed';

mountMixed({ Primitives, CdnPicker, order: '/primitives, then /cdn' });
