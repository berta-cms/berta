import { Directive, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkDrag } from '@angular/cdk/drag-drop';

import { BlockCanvasComponent } from './block-canvas.component';

/**
 * Tells the canvas when one of its blocks starts and stops being dragged. When it starts, CDK asks every list
 * whether it takes the block at all, before the pointer has moved anywhere.
 *
 * The canvas also places the dragged block: it moves as if pressed where it is, not on the handle above it.
 */
@Directive({
  selector: '[cdkDrag]',
  standalone: false,
})
export class BlockDragDirective {
  constructor() {
    const canvas = inject(BlockCanvasComponent);

    const drag = inject(CdkDrag);

    drag.constrainPosition = canvas.dragPoint;

    drag.started
      .pipe(takeUntilDestroyed())
      .subscribe(() => canvas.onDragStarting());
    drag.ended.pipe(takeUntilDestroyed()).subscribe(() => canvas.onDragEnded());
  }
}
