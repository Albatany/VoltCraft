import { UI } from '@/lib/i18n/ui';
import type { L10n } from '@/lib/i18n/types';
import type { Layer } from '@/lib/workbench/state';

export const LAYERS: readonly { id: Layer; short: L10n; name: L10n; text: L10n }[] = [
  { id: 'top', short: UI.layerTop, name: UI.layerTop, text: UI.layerTopText },
  { id: 'th', short: UI.layerTh, name: UI.layerTh, text: UI.layerThText },
  { id: 'smd', short: UI.layerSmd, name: UI.layerSmd, text: UI.layerSmdText },
  { id: 'mask', short: UI.layerMask, name: UI.layerMask, text: UI.layerMaskText },
  { id: 'copper', short: UI.layerCopper, name: UI.layerCopper, text: UI.layerCopperText },
  { id: 'core', short: UI.layerCore, name: UI.layerCore, text: UI.layerCoreText },
];
