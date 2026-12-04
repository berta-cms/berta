import { Directive, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkDrag } from '@angular/cdk/drag-drop';

import { BlockCanvasComponent } from './block-canvas.component';

/**
 * Tells the canvas when one of its blocks starts to be dragged. CDK then asks every list whether it takes the
 * block at all, before the pointer has moved anywhere.
 */
@Directive({
  selector: '[cdkDrag]',
  standalone: false,
})
export class BlockDragDirective {
  constructor() {
    const canvas = inject(BlockCanvasComponent);

    inject(CdkDrag)
      .started.pipe(takeUntilDestroyed())
      .subscribe(() => canvas.onDragStarting());
  }
}
