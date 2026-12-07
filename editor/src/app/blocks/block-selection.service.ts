import { Injectable, signal } from '@angular/core';

export interface SelectedBlock {
  site: string;
  section: string;
  blockId: string;
}

/**
 * The block selected in the block canvas, for the block inspector beside it
 */
@Injectable({ providedIn: 'root' })
export class BlockSelectionService {
  readonly selected = signal<SelectedBlock | null>(null);
}
