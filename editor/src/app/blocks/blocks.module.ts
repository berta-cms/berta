import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { NgxsModule } from '@ngxs/store';

import { SectionBlocksState } from './section-blocks-state/section-blocks.state';
import { BlockCanvasComponent } from './block-canvas.component';
import { BlockDragDirective } from './block-drag.directive';

@NgModule({
  imports: [
    CommonModule,
    DragDropModule,
    NgxsModule.forFeature([SectionBlocksState]),
  ],
  declarations: [BlockCanvasComponent, BlockDragDirective],
  exports: [BlockCanvasComponent],
})
export class BlocksModule {}
