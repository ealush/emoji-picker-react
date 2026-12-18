// Evaluation order under test: the CDN entry, then the primitives entry.
import CdnPicker from 'emoji-picker-react/cdn';
import * as Primitives from 'emoji-picker-react/primitives';

import { mountMixed } from './mixed';

mountMixed({ Primitives, CdnPicker, order: '/cdn, then /primitives' });
