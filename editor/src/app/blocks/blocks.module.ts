import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxsModule } from '@ngxs/store';

import { SectionBlocksState } from './section-blocks-state/section-blocks.state';
import { BlockCanvasComponent } from './block-canvas.component';

@NgModule({
  imports: [CommonModule, NgxsModule.forFeature([SectionBlocksState])],
  declarations: [BlockCanvasComponent],
  exports: [BlockCanvasComponent],
})
export class BlocksModule {}
