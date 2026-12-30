import { Injectable, signal } from '@angular/core';

import { BlockStyleChange } from './block-style';
import { BlockDocRef } from './blocks-state/blocks-state.model';

export interface SelectedBlock {
  doc: BlockDocRef;
  blockId: string;
}

/** A change of a block's style that the canvas shows before it's made, as a colour being picked */
export interface BlockStylePreview extends SelectedBlock {
  changes: BlockStyleChange[];
}

/**
 * The block selected in the block canvas, for the block inspector beside it, and a change of a block's style the
 * inspector shows in the canvas until it's made or dropped
 */
@Injectable({ providedIn: 'root' })
export class BlockSelectionService {
  readonly selected = signal<SelectedBlock | null>(null);
  readonly stylePreview = signal<BlockStylePreview | null>(null);
}
