import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { OverlayModule } from '@angular/cdk/overlay';
import { ColorPickerDirective } from 'ngx-color-picker';
import { NgxsModule } from '@ngxs/store';

import { SitesSharedModule } from '../sites/shared/sites-shared.module';
import { BlocksState } from './blocks-state/blocks.state';
import { BlockTypesState } from './block-types-state/block-types.state';
import { BlockCanvasComponent } from './block-canvas.component';
import { BlockDragDirective } from './block-drag.directive';
import { BlockColorFieldComponent } from './block-color-field.component';
import { BlockInserterComponent } from './block-inserter.component';
import { BlockInspectorComponent } from './block-inspector.component';
import { BlockGalleryEditorComponent } from './block-gallery-editor.component';
import { BlockGalleryFileSettingsComponent } from './block-gallery-file-settings.component';
import { BlockVideoAutoplayDirective } from './block-video-autoplay.directive';
import { BlockVideoFileSettingsComponent } from './block-video-file-settings.component';

@NgModule({
  imports: [
    CommonModule,
    DragDropModule,
    OverlayModule,
    SitesSharedModule,
    ColorPickerDirective,
    NgxsModule.forFeature([BlocksState, BlockTypesState]),
    // Standalone, so the drag directive here, which takes every cdkDrag for a block of the canvas, leaves the
    // gallery's files alone
    BlockGalleryEditorComponent,
    BlockGalleryFileSettingsComponent,
    BlockVideoFileSettingsComponent,
  ],
  declarations: [
    BlockCanvasComponent,
    BlockColorFieldComponent,
    BlockDragDirective,
    BlockInserterComponent,
    BlockInspectorComponent,
    BlockVideoAutoplayDirective,
  ],
  exports: [
    BlockCanvasComponent,
    BlockInspectorComponent,
    BlockGalleryEditorComponent,
  ],
})
export class BlocksModule {}
