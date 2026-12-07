import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { OverlayModule } from '@angular/cdk/overlay';
import { NgxsModule } from '@ngxs/store';

import { SitesSharedModule } from '../sites/shared/sites-shared.module';
import { SectionBlocksState } from './section-blocks-state/section-blocks.state';
import { BlockTypesState } from './block-types-state/block-types.state';
import { BlockCanvasComponent } from './block-canvas.component';
import { BlockDragDirective } from './block-drag.directive';
import { BlockInserterComponent } from './block-inserter.component';
import { BlockInspectorComponent } from './block-inspector.component';

@NgModule({
  imports: [
    CommonModule,
    DragDropModule,
    OverlayModule,
    SitesSharedModule,
    NgxsModule.forFeature([SectionBlocksState, BlockTypesState]),
  ],
  declarations: [
    BlockCanvasComponent,
    BlockDragDirective,
    BlockInserterComponent,
    BlockInspectorComponent,
  ],
  exports: [BlockCanvasComponent, BlockInspectorComponent],
})
export class BlocksModule {}
