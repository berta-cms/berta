import {
  CDK_DRAG_PARENT,
  CDK_DROP_LIST,
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  Point,
} from '@angular/cdk/drag-drop';
import { hasModifierKey } from '@angular/cdk/keycodes';
import { ConnectedPosition } from '@angular/cdk/overlay';
import {
  Component,
  DestroyRef,
  computed,
  ElementRef,
  HostListener,
  Injector,
  OnInit,
  StaticProvider,
  ViewEncapsulation,
  afterEveryRender,
  afterNextRender,
  effect,
  ChangeDetectorRef,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Store } from '@ngxs/store';
import * as WebFont from 'webfontloader';
import { nanoid } from 'nanoid';
import { Observable, combineLatest } from 'rxjs';
import {
  auditTime,
  distinctUntilChanged,
  filter,
  finalize,
  map,
} from 'rxjs/operators';

import { AppState } from '../app-state/app.state';
import { AppStateModel } from '../app-state/app-state.interface';
import { SitesState } from '../sites/sites-state/sites.state';
import { SiteSectionsState } from '../sites/sections/sections-state/site-sections.state';
import { UpdateSiteSettingsAction } from '../sites/settings/site-settings.actions';
import { SiteSettingsState } from '../sites/settings/site-settings.state';
import { SiteSettingsConfigStateModel } from '../sites/settings/site-settings-config.interface';
import { SiteTemplateSettingsState } from '../sites/template-settings/site-template-settings.state';
import { SiteTemplatesState } from '../sites/template-settings/site-templates.state';
import {
  SettingGroupConfigModel,
  SettingsGroupModel,
} from '../shared/interfaces';
import { FileUploadService } from '../sites/shared/file-upload.service';
import { blockDesignProperties, blockGoogleFonts } from './block-design';
import { BlockSelectionService } from './block-selection.service';
import { BlockPlace, findBlock, updateBlockStyle } from './block-tree';
import { addButtonX, addButtonY, gapAt, rowGapAt } from './block-gap';
import { toolbarLeft, toolbarTop } from './block-toolbar';
import { BlockGalleryEditorService } from './block-gallery-editor.service';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { VIDEO_FILE_TYPES } from './block-video';
import { BlockVideoUploadService } from './block-video-upload.service';
import {
  GALLERY_ALLOWED_FILE_TYPES,
  placeSlideButtons,
  scrollStrip,
  showStripButtons,
  slideAfter,
} from './block-gallery';
import { canHold } from './block-rules';
import { blockStylesCss } from './block-style';
import { BlockTypesStateModel } from './block-types-state/block-types-state.model';
import {
  Block,
  BlockDocRef,
  BlocksStateModel,
  isSameBlockDoc,
  loadedBlockDoc,
} from './blocks-state/blocks-state.model';
import {
  DuplicateBlockAction,
  InsertBlockAction,
  LoadBlocksAction,
  MoveBlockAction,
  RedoBlocksAction,
  RemoveBlockAction,
  UndoBlocksAction,
  UpdateBlockAttrsAction,
} from './blocks-state/blocks.actions';
import {
  BlockView,
  BlockViewGallery,
  PlacedBlockView,
  placeBlockViews,
  toBlockViews,
} from './block-view';
import {
  BertaCredit,
  subsectionsOf,
  toBertaCredit,
  toBlockSite,
} from './block-site';
import { placeMasonries } from './block-masonry';
import { foldMenus } from './block-menu-fold';
import {
  keepPreviewWidth,
  PREVIEW_WIDTHS,
  PreviewWidthName,
  previewWidthPx,
  readPreviewWidth,
} from './block-preview-width';
import { menuLinkToOpen } from './block-menu-link';
import { InsertableBlockName, newBlock } from './new-block';
import {
  BlockTextEditor,
  BlockTextKind,
  BlockTextFormat,
  BlockTextList,
  BlockTextMark,
  BlockTextType,
  NO_FORMAT,
  createBlockTextEditor,
  normalizeHref,
} from './block-text-editor';

/** The documents of blocks the canvas shows: the site's header area, the section's or subsection's blocks and the footer area */
type DocName = 'header' | 'section' | 'footer';

const DOC_NAMES: DocName[] = ['header', 'section', 'footer'];

/** A block of one of the documents shown. Each document has its own block ids. */
interface BlockKey {
  doc: DocName;
  id: string;
}

interface CanvasDoc {
  name: DocName;
  ref: BlockDocRef;
  blocks: BlockView[];
  /** The ids of the block lists a block of the document can be dragged to: the document's own, its columns' and its groups' */
  listIds: string[];
}

/** What the canvas shows: a section, or one of its subsections */
interface ShownSection {
  section: string;
  subsection: string | null;
}

interface CanvasView {
  site: string;
  /** The section the canvas shows, or whose subsection it shows */
  sectionName: string;
  canUndo: boolean;
  canRedo: boolean;
  styleUrls: SafeResourceUrl[];
  header: CanvasDoc;
  section: CanvasDoc;
  footer: CanvasDoc;
  credit: BertaCredit | null;
}

/**
 * The selected block, and where its frame and toolbar go in the canvas
 */
interface Selection extends BlockKey {
  /** The block's type, as column */
  name: string;
  label: string;
  element: HTMLElement;
  /** The block that holds the selected block, null at the top of its document */
  parentId: string | null;
  top: number;
  left: number;
  width: number;
  height: number;
  toolbarTop: number;
  toolbarLeft: number;
  /** Gives the toolbar's drag preview to the selected block */
  injector: Injector;
}

/**
 * A block whose text is being edited, until its text goes into its document's blocks
 */
interface TextEditing {
  doc: DocName;
  ref: BlockDocRef;
  blockId: string;
  /** The block's type, as heading */
  name: string;
  kind: BlockTextKind;
  element: HTMLElement;
  drag: CdkDrag;
  /** Once ProseMirror has loaded */
  editor: BlockTextEditor | null;
  /** The text as the editor first had it, to tell whether it was changed */
  initialValue: string;
}

/** A gap between blocks where a block can be added, before a block or after the last of a list, placed in the canvas */
interface GapView {
  doc: DocName;
  place: { beforeId: string } | { afterId: string };
  /** Tells gaps apart: the block the gap is before or after */
  key: string;
  /** Whether its line is upright, between blocks of a row */
  vertical: boolean;
  top: number;
  left: number;
  /** The length of its line across, none for an upright one */
  width: number;
  /** The length of its line down, none for one across */
  height: number;
  /** Where its + is, from the gap's left and top */
  addLeft: number;
  addTop: number;
}

/** The place the blocks to add are offered for, and the + that offers them */
interface InserterView {
  from: 'toolbar' | 'gap' | 'appender';
  doc: DocName;
  place: BlockPlace;
  /** Whether the place takes blocks of a type, as core/heading */
  allows: (type: string) => boolean;
  origin: HTMLElement;
}

/** The blocks that hold a list of blocks of any type they allow, as the section does */
const LIST_BLOCKS = ['column', 'group'];

/** The blocks whose text is edited in place, and how */
const TEXT_KINDS: { [name: string]: BlockTextKind } = {
  text: 'rich',
  heading: 'plain',
  button: 'plain',
  'site-title': 'plain',
};

/** How far the pointer moves before the dragged block follows it exactly, not the block's own place */
const HANDLE_OFFSET_FADE = 80;

/**
 * Shows the current section of a blocks template site, in place of the preview iframe, between the site's header
 * and footer areas, which the site shows with every section. The canvas is a shadow root that loads the template's own
 * styles, so the section looks as on the site and the editor's styles don't reach it. Its markup is the markup of the site's Twig
 * templates.
 *
 * Each of the header, the section and the footer is a document of its own: its blocks are dragged within it, its
 * columns and its groups, to the places their types allow, and saved with it. The blocks of a list come from a
 * template declared outside the list, so the list, and the block that holds it, are handed to them through the
 * outlet's injector.
 *
 * A click selects a block. Its frame and toolbar are drawn over the site, not in it, so the blocks keep their markup.
 * A block is dragged by the handle in its toolbar only, so pressing on a block selects its text.
 */
@Component({
  selector: 'berta-block-canvas',
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    @if (canvas$ | async; as canvas) {
      @for (styleUrl of canvas.styleUrls; track $index) {
        <link rel="stylesheet" [href]="styleUrl" />
      }
      <!-- Above the site, so it covers none of it: the site's width in the canvas, as on a computer, a tablet or a
           phone, in the middle, and undo and redo at the right -->
      <div class="bb-canvas-bar">
        <div
          class="bb-bar-group bb-bar-widths"
          role="group"
          aria-label="Site width"
        >
          @for (width of previewWidths; track width.name) {
            <button
              type="button"
              [title]="width.title"
              [attr.aria-label]="width.title"
              [attr.aria-pressed]="
                previewWidth() === width.name ? 'true' : 'false'
              "
              [class.bb-active]="previewWidth() === width.name"
              [disabled]="previewWidth() === width.name"
              (click)="setPreviewWidth(width.name)"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="1.25"
                aria-hidden="true"
              >
                @switch (width.name) {
                  @case ('desktop') {
                    <rect x="1.5" y="2.5" width="13" height="9" rx="1" />
                    <path d="M5.5 14h5M8 11.5V14" />
                  }
                  @case ('tablet') {
                    <rect x="3" y="1.5" width="10" height="13" rx="1.5" />
                    <path d="M7 12.5h2" />
                  }
                  @case ('mobile') {
                    <rect x="4.5" y="1.5" width="7" height="13" rx="1.5" />
                    <path d="M7.25 12.5h1.5" />
                  }
                }
              </svg>
            </button>
          }
        </div>
        <div
          class="bb-bar-group bb-bar-history"
          role="group"
          aria-label="History"
        >
          <button
            type="button"
            title="Undo"
            aria-label="Undo"
            [disabled]="!canvas.canUndo && !editingId()"
            (click)="undo()"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M5.5 3 2 6.5 5.5 10M2 6.5h7.5a4 4 0 0 1 0 8H7"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              />
            </svg>
          </button>
          <button
            type="button"
            title="Redo"
            aria-label="Redo"
            [disabled]="!canvas.canRedo"
            (click)="redo()"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M10.5 3 14 6.5 10.5 10M14 6.5H6.5a4 4 0 0 0 0 8H9"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              />
            </svg>
          </button>
        </div>
      </div>
      <div
        class="bb-canvas-scroll"
        [class.bb-canvas-framed]="siteWidthPx() !== null"
        cdkScrollable
        #scroll
        (mousemove)="onCanvasMouseMove($event)"
        (mouseleave)="onCanvasMouseLeave()"
      >
        <!-- The header and the footer are areas the site shows with every section; their blocks are dragged within
             them only. An empty area keeps room for its +, which the site leaves out. -->
        <div
          class="bb-site"
          #site
          [style.width.px]="siteWidthPx()"
          (click)="onSiteClick($event, canvas)"
        >
          <header
            class="bb-header bb-area"
            data-bb-doc="header"
            data-bb-label="Header, with every section"
            [class.bb-list-empty]="!canvas.header.blocks.length"
            [class.bb-area-active]="selectedBlock()?.doc === 'header'"
            cdkDropList
            #headerList="cdkDropList"
            [id]="listId('header', null)"
            [cdkDropListData]="topParentId"
            [cdkDropListConnectedTo]="canvas.header.listIds"
            [cdkDropListEnterPredicate]="isInnermostList"
            (cdkDropListDropped)="onDrop($event, canvas.header)"
          >
            <ng-container
              *ngTemplateOutlet="
                blockList;
                context: {
                  $implicit: canvas.header.blocks,
                  doc: canvas.header,
                  site,
                };
                injector: listInjector(headerList)
              "
            ></ng-container>
            @if (!canvas.header.blocks.length) {
              <ng-container
                *ngTemplateOutlet="
                  appender;
                  context: { doc: 'header', parentId: null }
                "
              ></ng-container>
            }
          </header>
          <main
            class="bb-section"
            data-bb-doc="section"
            cdkDropList
            #sectionList="cdkDropList"
            [id]="listId('section', null)"
            [cdkDropListData]="topParentId"
            [cdkDropListConnectedTo]="canvas.section.listIds"
            [cdkDropListEnterPredicate]="isInnermostList"
            (cdkDropListDropped)="onDrop($event, canvas.section)"
          >
            <ng-container
              *ngTemplateOutlet="
                blockList;
                context: {
                  $implicit: canvas.section.blocks,
                  doc: canvas.section,
                  site,
                };
                injector: listInjector(sectionList)
              "
            ></ng-container>
            <ng-container
              *ngTemplateOutlet="
                appender;
                context: { doc: 'section', parentId: null }
              "
            ></ng-container>
          </main>
          <footer
            class="bb-footer bb-area"
            data-bb-doc="footer"
            data-bb-label="Footer, with every section"
            [class.bb-list-empty]="!canvas.footer.blocks.length"
            [class.bb-area-active]="selectedBlock()?.doc === 'footer'"
            cdkDropList
            #footerList="cdkDropList"
            [id]="listId('footer', null)"
            [cdkDropListData]="topParentId"
            [cdkDropListConnectedTo]="canvas.footer.listIds"
            [cdkDropListEnterPredicate]="isInnermostList"
            (cdkDropListDropped)="onDrop($event, canvas.footer)"
          >
            <ng-container
              *ngTemplateOutlet="
                blockList;
                context: {
                  $implicit: canvas.footer.blocks,
                  doc: canvas.footer,
                  site,
                };
                injector: listInjector(footerList)
              "
            ></ng-container>
            @if (!canvas.footer.blocks.length) {
              <ng-container
                *ngTemplateOutlet="
                  appender;
                  context: { doc: 'footer', parentId: null }
                "
              ></ng-container>
            }
            <!-- The site's credit to Berta, which no click selects -->
            @if (canvas.credit; as credit) {
              <p
                class="bb-berta-copyright"
                [innerHTML]="credit.html"
                [attr.title]="
                  credit.hiddenBy
                    ? 'With every section. ' + credit.hiddenBy + ' hides it.'
                    : 'With every section'
                "
              ></p>
            }
          </footer>
        </div>
        @if (selection(); as selected) {
          <div
            class="bb-selection-frame"
            [class.bb-hidden]="dragging()"
            [style.top.px]="selected.top"
            [style.left.px]="selected.left"
            [style.width.px]="selected.width"
            [style.height.px]="selected.height"
          ></div>
          <ng-container
            *ngTemplateOutlet="
              toolbar;
              context: { $implicit: selected };
              injector: selected.injector
            "
          ></ng-container>
        }
        <!-- The gap between blocks under the pointer, where a block can be added. Its + is in the middle, or after
             the toolbar of the selected block when that covers the middle. A gap fades in and out; one for another
             block is another line. -->
        @for (gap of shownGaps(); track gap.key) {
          <div
            class="bb-gap"
            [class.bb-gap-vertical]="gap.vertical"
            animate.enter="bb-gap-enter"
            animate.leave="bb-gap-leave"
            [style.top.px]="gap.top"
            [style.left.px]="gap.left"
            [style.width.px]="gap.width"
            [style.height.px]="gap.height"
          >
            <button
              type="button"
              class="bb-gap-add"
              [style.left.px]="gap.addLeft"
              [style.top.px]="gap.addTop"
              title="Add block here"
              aria-label="Add block here"
              aria-haspopup="dialog"
              [attr.aria-expanded]="gapOpen()"
              (click)="openGapInserter($any($event.currentTarget))"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path
                  d="M8 2.5v11M2.5 8h11"
                  stroke="currentColor"
                  stroke-width="2"
                />
              </svg>
            </button>
          </div>
        }
      </div>
    }

    <ng-template #toolbar let-selected>
      <div
        class="bb-toolbar bb-block-toolbar"
        role="toolbar"
        [attr.aria-label]="selected.label"
        [class.bb-hidden]="dragging()"
        [style.top.px]="selected.toolbarTop"
        [style.left.px]="selected.toolbarLeft"
      >
        <button
          type="button"
          class="bb-toolbar-handle"
          title="Drag"
          aria-label="Drag"
          (mousedown)="startDrag($event, selected)"
        >
          <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">
            <circle cx="2" cy="2" r="1.5" />
            <circle cx="8" cy="2" r="1.5" />
            <circle cx="2" cy="8" r="1.5" />
            <circle cx="8" cy="8" r="1.5" />
            <circle cx="2" cy="14" r="1.5" />
            <circle cx="8" cy="14" r="1.5" />
          </svg>
        </button>
        <span class="bb-toolbar-label">{{ selected.label }}</span>
        @if (selected.name === 'gallery') {
          <button
            type="button"
            class="bb-toolbar-text"
            (click)="editGallery(selected)"
          >
            Edit gallery
          </button>
        }
        @if (editingRichText()) {
          @if (linkInput() === null) {
            <select
              class="bb-toolbar-type"
              title="Text type"
              aria-label="Text type"
              [value]="editingFormat().type ?? ''"
              (change)="setTextType($event)"
            >
              @if (!editingFormat().type) {
                <option value=""></option>
              }
              <option value="p">Paragraph</option>
              <option value="h2">Heading 2</option>
              <option value="h3">Heading 3</option>
              <option value="h4">Heading 4</option>
            </select>
            <!-- A press on these doesn't take the focus from the text being edited -->
            <button
              type="button"
              title="Bold"
              aria-label="Bold"
              [class.bb-active]="editingFormat().marks.includes('strong')"
              (mousedown)="$event.preventDefault()"
              (click)="toggleMark('strong')"
            >
              <b>B</b>
            </button>
            <button
              type="button"
              title="Italic"
              aria-label="Italic"
              [class.bb-active]="editingFormat().marks.includes('em')"
              (mousedown)="$event.preventDefault()"
              (click)="toggleMark('em')"
            >
              <i>I</i>
            </button>
            <button
              type="button"
              title="Link"
              aria-label="Link"
              [class.bb-active]="!!editingFormat().link"
              (mousedown)="$event.preventDefault()"
              (click)="openLinkInput()"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path
                  d="M6.5 9.5l3-3M7 4.5l1.2-1.2a2.8 2.8 0 0 1 4 4L11 8.5M9 11.5l-1.2 1.2a2.8 2.8 0 0 1-4-4L5 7.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                />
              </svg>
            </button>
            <button
              type="button"
              title="Bulleted list"
              aria-label="Bulleted list"
              [class.bb-active]="editingFormat().list === 'bullet'"
              (mousedown)="$event.preventDefault()"
              (click)="toggleList('bullet')"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <circle cx="2.5" cy="4" r="1.3" fill="currentColor" />
                <circle cx="2.5" cy="8" r="1.3" fill="currentColor" />
                <circle cx="2.5" cy="12" r="1.3" fill="currentColor" />
                <path
                  d="M6 4h8M6 8h8M6 12h8"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
            </button>
            <button
              type="button"
              title="Numbered list"
              aria-label="Numbered list"
              [class.bb-active]="editingFormat().list === 'ordered'"
              (mousedown)="$event.preventDefault()"
              (click)="toggleList('ordered')"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <text x="0.5" y="6" font-size="5.5" fill="currentColor">1</text>
                <text x="0.5" y="13.5" font-size="5.5" fill="currentColor">
                  2
                </text>
                <path
                  d="M6 4h8M6 11.5h8"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
            </button>
          } @else {
            <!-- The address of the link: Enter applies it, Escape goes back to the text -->
            <input
              #linkField
              class="bb-toolbar-link"
              type="text"
              placeholder="Paste or type a link"
              aria-label="Link address"
              [value]="linkInput()"
              (keydown.enter)="applyLink(linkField.value, $event)"
              (keydown.escape)="closeLinkInput($event)"
            />
            <!-- A press on it leaves the focus in the address field, so Enter still applies the link -->
            <button
              type="button"
              title="Open in a new window"
              aria-label="Open in a new window"
              [class.bb-active]="linkNewWindow()"
              (mousedown)="$event.preventDefault()"
              (click)="linkNewWindow.set(!linkNewWindow())"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path
                  d="M12.5 9v3.5h-9v-9H7M9.5 2.5h4v4M13.5 2.5L8 8"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
            </button>
            <button
              type="button"
              title="Apply"
              aria-label="Apply"
              (click)="applyLink(linkField.value)"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                aria-hidden="true"
              >
                <path
                  d="M3 8.5l3.2 3L13 4.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                />
              </svg>
            </button>
            @if (editingFormat().link) {
              <button
                type="button"
                title="Remove link"
                aria-label="Remove link"
                (click)="applyLink('')"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                >
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    stroke-width="1.6"
                  />
                </svg>
              </button>
            }
          }
        }
        @if (selected.parentId; as parentId) {
          <button
            type="button"
            title="Select parent block"
            aria-label="Select parent block"
            (click)="select({ doc: selected.doc, id: parentId })"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M5 3 1.5 6.5 5 10M2 6.5h7.5a4 4 0 0 1 4 4V13"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              />
            </svg>
          </button>
        }
        <!-- Next to a column goes only another column, which Duplicate adds -->
        @if (selected.name !== 'column') {
          <button
            type="button"
            title="Add block after"
            aria-label="Add block after"
            aria-haspopup="dialog"
            [attr.aria-expanded]="inserterOpen()"
            (click)="
              openInserter(
                selected.doc,
                { afterId: selected.id },
                $any($event.currentTarget)
              )
            "
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M8 2.5v11M2.5 8h11"
                stroke="currentColor"
                stroke-width="1.6"
              />
            </svg>
          </button>
        }
        <button
          type="button"
          title="Duplicate block"
          aria-label="Duplicate block"
          (click)="duplicateBlock(selected)"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
            />
          </svg>
        </button>
        <button
          type="button"
          title="Remove block"
          aria-label="Remove block"
          (click)="removeBlock(selected)"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.5 6.5v4.5M9.5 6.5v4.5"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
            />
          </svg>
        </button>
      </div>
      <!-- A dragged block shows as its name: a tall block would cover the place it goes to -->
      <ng-template cdkDragPreview>
        <div class="bb-drag-chip">{{ selected.label }}</div>
      </ng-template>
    </ng-template>

    <!-- Adds a block at the end of the section (parentId null), the only way to add one to an empty section, or into
         an empty area, column or group. A click on the + doesn't reach the site, where a click selects the block under
         it; a click around the + selects the empty column or group. -->
    <!-- A menu's links to the current section's subsections -->
    <ng-template #submenuLinks let-block>
      @for (item of block.submenu; track item.subsection) {
        <li>
          <a
            [attr.href]="item.href"
            [attr.aria-current]="item.current ? 'page' : null"
            [attr.data-bb-subsection]="item.subsection"
            [attr.title]="
              selectedId() === block.id ? 'Click to open this subsection' : null
            "
            >{{ item.title }}</a
          >
        </li>
      }
    </ng-template>

    <ng-template #appender let-doc="doc" let-parentId="parentId">
      <div class="bb-appender">
        <button
          type="button"
          class="bb-appender-add"
          title="Add block"
          aria-label="Add block"
          aria-haspopup="dialog"
          [attr.aria-expanded]="isAppenderOpen(doc, parentId)"
          (click)="
            $event.stopPropagation();
            openAppender(doc, parentId, $any($event.currentTarget))
          "
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M8 2.5v11M2.5 8h11"
              stroke="currentColor"
              stroke-width="1.6"
            />
          </svg>
        </button>
      </div>
    </ng-template>

    <!-- The blocks that can be added at a place, below the + that offers them. It is outside the canvas, as other
         editor controls are, so the site's styles don't reach it. -->
    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="inserterOrigin()"
      [cdkConnectedOverlayOpen]="inserter() !== null"
      [cdkConnectedOverlayPositions]="inserterPositions"
      [cdkConnectedOverlayViewportMargin]="8"
      [cdkConnectedOverlayPush]="true"
      [cdkConnectedOverlayDisableClose]="true"
      (overlayKeydown)="onInserterKeydown($event)"
      (overlayOutsideClick)="closeInserter()"
    >
      @for (inserter of shownInserter(); track inserter) {
        <berta-block-inserter
          [allows]="inserter.allows"
          (choose)="insertBlock($event, inserter.doc, inserter.place)"
        ></berta-block-inserter>
      }
    </ng-template>

    <!-- Each block element is itself the draggable element, so no wrapper comes between it and the block styles. The
         canvas finds a block's element by its data-bb-id. -->
    <ng-template #blockList let-blocks let-doc="doc" let-site="site">
      @for (block of blocks; track block.id) {
        @switch (block.name) {
          @case ('heading') {
            @switch (block.level) {
              @case (1) {
                <h1
                  [class]="block.classes"
                  cdkDrag
                  [attr.data-bb-id]="block.id"
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                  [textContent]="block.text"
                ></h1>
              }
              @case (3) {
                <h3
                  [class]="block.classes"
                  cdkDrag
                  [attr.data-bb-id]="block.id"
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                  [textContent]="block.text"
                ></h3>
              }
              @case (4) {
                <h4
                  [class]="block.classes"
                  cdkDrag
                  [attr.data-bb-id]="block.id"
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                  [textContent]="block.text"
                ></h4>
              }
              @case (5) {
                <h5
                  [class]="block.classes"
                  cdkDrag
                  [attr.data-bb-id]="block.id"
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                  [textContent]="block.text"
                ></h5>
              }
              @case (6) {
                <h6
                  [class]="block.classes"
                  cdkDrag
                  [attr.data-bb-id]="block.id"
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                  [textContent]="block.text"
                ></h6>
              }
              @default {
                <h2
                  [class]="block.classes"
                  cdkDrag
                  [attr.data-bb-id]="block.id"
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                  [textContent]="block.text"
                ></h2>
              }
            }
          }
          @case ('text') {
            <div
              [class]="block.classes"
              [innerHTML]="block.text"
              cdkDrag
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            ></div>
          }
          @case ('image') {
            @if (block.image; as image) {
              <figure
                [class]="block.classes"
                cdkDrag
                [attr.data-bb-id]="block.id"
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
              >
                @if (block.link) {
                  <a
                    class="bb-image-link"
                    [attr.href]="block.link"
                    [attr.target]="block.newWindow ? '_blank' : null"
                    [attr.rel]="block.newWindow ? 'noopener' : null"
                    ><img
                      [src]="image.src"
                      [alt]="image.alt"
                      [attr.width]="image.width"
                      [attr.height]="image.height"
                      loading="lazy"
                  /></a>
                } @else {
                  <img
                    [src]="image.src"
                    [alt]="image.alt"
                    [attr.width]="image.width"
                    [attr.height]="image.height"
                    loading="lazy"
                  />
                }
                @if (image.caption) {
                  <figcaption>{{ image.caption }}</figcaption>
                }
              </figure>
            } @else {
              <!-- An image block without a file takes one dropped on it or chosen -->
              <figure
                [class]="block.classes + ' bb-image-empty'"
                cdkDrag
                [attr.data-bb-id]="block.id"
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
                [class.bb-drop-target]="dropTargetId() === block.id"
                (dragenter)="onImageDragOver($event, block.id)"
                (dragover)="onImageDragOver($event, block.id)"
                (dragleave)="onImageDragLeave($event, block.id)"
                (drop)="onImageDrop($event, doc.name, block.id)"
              >
                @if (uploadingIds().includes(block.id)) {
                  <span>Uploading…</span>
                } @else {
                  <span>Drop an image here or</span>
                  <button
                    type="button"
                    class="bb-image-choose"
                    (click)="imageFile.click()"
                  >
                    choose a file
                  </button>
                  <input
                    #imageFile
                    type="file"
                    accept="image/png,image/jpeg,image/gif"
                    hidden
                    (change)="onImageChosen($event, doc.name, block.id)"
                  />
                  @if (uploadErrors()[block.id]; as error) {
                    <span class="bb-upload-error" role="alert">{{
                      error
                    }}</span>
                  }
                }
              </figure>
            }
          }
          @case ('gallery') {
            <!-- Files dropped on a gallery are added after its files -->
            @if (block.gallery!.items.length) {
              <!-- A slideshow shows one slide at a time with buttons, and a strip scrolls with buttons, as the site's script makes them -->
              <div
                [class]="block.classes"
                [class.swiper]="showsSlides(block.gallery!)"
                cdkDrag
                [attr.data-bb-id]="block.id"
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
                [attr.data-autoplay]="block.gallery!.autoplay"
                [class.bb-drop-target]="dropTargetId() === block.id"
                (dragenter)="onImageDragOver($event, block.id)"
                (dragover)="onImageDragOver($event, block.id)"
                (dragleave)="onImageDragLeave($event, block.id)"
                (drop)="onGalleryDrop($event, doc.name, block.id)"
              >
                <div class="bb-gallery-items" (scroll)="showStripButtons()">
                  <!-- A video whose poster changes is made again: one that loses its poster otherwise shows nothing, not its first frame -->
                  @for (
                    item of block.gallery!.items;
                    track item.fileName + ' ' + item.poster;
                    let index = $index
                  ) {
                    <figure
                      class="bb-gallery-item"
                      [attr.id]="
                        block.gallery!.numbers
                          ? 'bb-gallery-' + block.id + '-' + (index + 1)
                          : null
                      "
                      [hidden]="
                        showsSlides(block.gallery!) &&
                        index !== slideOf(doc.name, block)
                      "
                      [attr.title]="
                        selectedId() === block.id
                          ? 'Click to edit in the gallery editor'
                          : null
                      "
                      [style.--bb-gallery-ratio]="
                        item.width && item.height
                          ? item.width + ' / ' + item.height
                          : null
                      "
                      [style.--bb-gallery-image-width]="
                        item.type !== 'video' && item.width && item.height
                          ? item.width + 'px'
                          : null
                      "
                    >
                      @if (item.type === 'video') {
                        <!-- A video set to autoplay plays in every layout but a slideshow of more files, where it plays
                             while its slide shows -->
                        @let plays =
                          item.autoplay &&
                          (block.gallery!.playsVideos ||
                            index === slideOf(doc.name, block));
                        <video
                          class="bb-gallery-media"
                          [src]="item.src"
                          [attr.width]="item.width"
                          [attr.height]="item.height"
                          [attr.poster]="item.poster"
                          preload="metadata"
                          playsinline
                          muted
                          [muted]="true"
                          [attr.data-autoplay]="item.autoplay ? '' : null"
                          [attr.autoplay]="plays ? '' : null"
                          [bbAutoplay]="plays"
                          [bbPoster]="item.poster"
                        ></video>
                      } @else {
                        <img
                          class="bb-gallery-media"
                          [src]="item.src"
                          [alt]="item.alt"
                          [attr.width]="item.width"
                          [attr.height]="item.height"
                          loading="lazy"
                          draggable="false"
                        />
                      }
                      @if (item.caption) {
                        <figcaption
                          class="bb-gallery-caption"
                          [innerHTML]="item.caption"
                        ></figcaption>
                      }
                    </figure>
                  }
                </div>
                @if (block.gallery!.numbers) {
                  <ol class="bb-gallery-numbers">
                    @for (
                      item of block.gallery!.items;
                      track item.fileName;
                      let index = $index
                    ) {
                      <li>
                        <a
                          class="bb-gallery-number"
                          [href]="'#bb-gallery-' + block.id + '-' + (index + 1)"
                          [attr.aria-current]="
                            index === slideOf(doc.name, block) ? 'true' : null
                          "
                          >{{ index + 1 }}</a
                        >
                      </li>
                    }
                  </ol>
                }
                @if (showsSlides(block.gallery!) || block.gallery!.strip) {
                  <button
                    type="button"
                    class="bb-gallery-button bb-gallery-previous"
                    aria-label="Previous"
                  ></button>
                  <button
                    type="button"
                    class="bb-gallery-button bb-gallery-next"
                    aria-label="Next"
                  ></button>
                }
                @if (galleryNote(doc.name, block.id); as note) {
                  <p class="bb-gallery-note" [attr.role]="note.role">
                    {{ note.text }}
                  </p>
                }
              </div>
            } @else {
              <!-- A gallery without files, which the site leaves out, takes files dropped on it or chosen -->
              <div
                [class]="block.classes + ' bb-image-empty'"
                cdkDrag
                [attr.data-bb-id]="block.id"
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
                [class.bb-drop-target]="dropTargetId() === block.id"
                (dragenter)="onImageDragOver($event, block.id)"
                (dragover)="onImageDragOver($event, block.id)"
                (dragleave)="onImageDragLeave($event, block.id)"
                (drop)="onGalleryDrop($event, doc.name, block.id)"
              >
                @if (galleryNote(doc.name, block.id); as note) {
                  <span [attr.role]="note.role">{{ note.text }}</span>
                }
                @if (!galleryUploading(doc.name, block.id)) {
                  <span>Drop images or videos here or</span>
                  <button
                    type="button"
                    class="bb-image-choose"
                    (click)="galleryFiles.click()"
                  >
                    choose files
                  </button>
                  <input
                    #galleryFiles
                    type="file"
                    [accept]="galleryAllowedFileTypes"
                    multiple
                    hidden
                    (change)="onGalleryChosen($event, doc.name, block.id)"
                  />
                }
              </div>
            }
          }
          @case ('video') {
            @if (block.videoFile; as file) {
              <figure
                [class]="block.classes"
                cdkDrag
                [attr.data-bb-id]="block.id"
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
              >
                <!-- No controls: a click selects the block; the video plays on the site -->
                <video
                  class="bb-video-player"
                  [src]="file.src"
                  [attr.width]="file.width"
                  [attr.height]="file.height"
                  [attr.poster]="file.poster"
                  preload="metadata"
                  playsinline
                  muted
                  [muted]="true"
                  [attr.autoplay]="file.autoplay ? '' : null"
                  [bbAutoplay]="file.autoplay"
                  [bbPoster]="file.poster"
                  [loop]="file.loop"
                ></video>
                @if (block.caption) {
                  <figcaption>{{ block.caption }}</figcaption>
                }
              </figure>
            } @else if (block.video; as video) {
              <figure
                [class]="block.classes"
                cdkDrag
                [attr.data-bb-id]="block.id"
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
              >
                <iframe
                  class="bb-video-player"
                  [src]="videoSrc(video.src)"
                  [title]="block.caption || 'Video'"
                  loading="lazy"
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowfullscreen
                  referrerpolicy="strict-origin-when-cross-origin"
                ></iframe>
                @if (block.caption) {
                  <figcaption>{{ block.caption }}</figcaption>
                }
              </figure>
            } @else {
              <!-- A video block without a file or the address of a video, which the site leaves out, takes a file dropped
                   on it or chosen -->
              <figure
                [class]="block.classes + ' bb-video-empty'"
                cdkDrag
                [attr.data-bb-id]="block.id"
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
                [class.bb-drop-target]="dropTargetId() === block.id"
                (dragenter)="onImageDragOver($event, block.id)"
                (dragover)="onImageDragOver($event, block.id)"
                (dragleave)="onImageDragLeave($event, block.id)"
                (drop)="onVideoDrop($event, doc.name, block.id)"
              >
                @if (videoUploading(doc.name, block.id)) {
                  <span>Uploading…</span>
                } @else {
                  <span>Drop a video here or</span>
                  <button
                    type="button"
                    class="bb-image-choose"
                    (click)="videoFile.click()"
                  >
                    choose a file
                  </button>
                  <input
                    #videoFile
                    type="file"
                    [accept]="videoFileTypes"
                    hidden
                    (change)="onVideoChosen($event, doc.name, block.id)"
                  />
                  @if (videoError(doc.name, block.id); as error) {
                    <span class="bb-upload-error" role="alert">{{
                      error
                    }}</span>
                  } @else if (block.url) {
                    <span class="bb-video-note"
                      >This address isn't of a video on YouTube or Vimeo.</span
                    >
                  } @else {
                    <span class="bb-video-note"
                      >Or add the address of a video on YouTube or Vimeo in the
                      block's settings.</span
                    >
                  }
                }
              </figure>
            }
          }
          @case ('separator') {
            <hr
              [class]="block.classes"
              cdkDrag
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            />
          }
          @case ('button') {
            <!-- Its text is edited in the link, data-bb-text -->
            <div
              [class]="block.classes"
              cdkDrag
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            >
              <a
                class="bb-button-link"
                data-bb-text
                [attr.href]="block.link"
                [attr.target]="block.link && block.newWindow ? '_blank' : null"
                [attr.rel]="block.link && block.newWindow ? 'noopener' : null"
                [textContent]="block.text"
              ></a>
            </div>
          }
          @case ('site-title') {
            <!-- The site's heading setting, edited in its link, data-bb-text -->
            <p
              [class]="block.classes"
              [class.bb-hidden-here]="block.hiddenHere"
              [attr.title]="block.hiddenHere ? hiddenNotes.title : null"
              cdkDrag
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            >
              <a
                data-bb-text
                [attr.href]="block.link"
                [textContent]="block.text"
              ></a>
            </p>
          }
          @case ('menu') {
            <!-- The canvas folds the menu as blocks.js does on the site (foldMenus), and its button opens the links
                 as a panel -->
            <nav
              class="bb-menu-ready"
              [class]="block.classes"
              [class.bb-hidden-here]="block.hiddenHere"
              [class.bb-menu-open]="isMenuOpen(doc.name, block.id)"
              [attr.title]="block.hiddenHere ? hiddenNotes.menu : null"
              aria-label="Menu"
              cdkDrag
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            >
              @if (block.menu.length) {
                <button
                  class="bb-menu-button"
                  type="button"
                  [attr.aria-expanded]="
                    isMenuOpen(doc.name, block.id) ? 'true' : 'false'
                  "
                  [attr.aria-controls]="'bb-menu-' + block.id"
                  aria-label="Menu"
                >
                  <span class="bb-menu-icon" aria-hidden="true"></span>
                </button>
                <ul class="bb-menu-list" [id]="'bb-menu-' + block.id">
                  @for (item of block.menu; track $index) {
                    <li>
                      <a
                        [attr.href]="item.href"
                        [attr.target]="item.target"
                        [attr.rel]="
                          item.target === '_blank' ? 'noopener' : null
                        "
                        [attr.aria-current]="
                          item.current
                            ? block.isSubsectionShown
                              ? 'true'
                              : 'page'
                            : null
                        "
                        [attr.data-bb-section]="item.section"
                        [attr.data-bb-external]="item.section ? null : ''"
                        [attr.title]="
                          selectedId() === block.id
                            ? item.section
                              ? 'Click to open this section'
                              : 'Click to open this link in a new tab'
                            : null
                        "
                        >{{ item.title }}</a
                      >
                      @if (item.current && block.submenu.length) {
                        <ul class="bb-submenu-in-panel">
                          <ng-container
                            *ngTemplateOutlet="
                              submenuLinks;
                              context: { $implicit: block }
                            "
                          />
                        </ul>
                      }
                    </li>
                  }
                </ul>
                <!-- The current section's subsections, a row under the links; the folded menu's panel shows them under
                     their section's link instead -->
                @if (block.submenu.length) {
                  <ul class="bb-submenu">
                    <ng-container
                      *ngTemplateOutlet="
                        submenuLinks;
                        context: { $implicit: block }
                      "
                    />
                  </ul>
                }
              } @else {
                <!-- The site leaves out a menu without sections -->
                <p class="bb-menu-empty">
                  The menu shows the site's published sections.
                </p>
              }
            </nav>
          }
          @case ('spacer') {
            <div
              [class]="block.classes + ' bb-size-' + block.size"
              aria-hidden="true"
              cdkDrag
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            ></div>
          }
          @case ('group') {
            <div
              [class]="block.classes"
              [class.bb-list-empty]="!block.children.length"
              cdkDrag
              #groupDrag="cdkDrag"
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
              cdkDropList
              #groupList="cdkDropList"
              [cdkDropListOrientation]="block.isRow ? 'mixed' : 'vertical'"
              [id]="listId(doc.name, block.id)"
              [cdkDropListData]="block.id"
              [cdkDropListConnectedTo]="doc.listIds"
              [cdkDropListEnterPredicate]="isInnermostList"
              (cdkDropListDropped)="onDrop($event, doc)"
            >
              <ng-container
                *ngTemplateOutlet="
                  blockList;
                  context: { $implicit: block.children, doc, site };
                  injector: listInjector(groupList, groupDrag)
                "
              ></ng-container>
              @if (!block.children.length) {
                <ng-container
                  *ngTemplateOutlet="
                    appender;
                    context: { doc: doc.name, parentId: block.id }
                  "
                ></ng-container>
              }
            </div>
          }
          @case ('columns') {
            <div
              [class]="block.classes"
              cdkDrag
              #columnsDrag="cdkDrag"
              [attr.data-bb-id]="block.id"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
              cdkDropList
              #columnsList="cdkDropList"
              cdkDropListOrientation="mixed"
              [cdkDropListData]="block.id"
              (cdkDropListDropped)="onDrop($event, doc)"
            >
              <ng-container
                *ngTemplateOutlet="
                  columns;
                  context: { $implicit: block.children, doc, site };
                  injector: listInjector(columnsList, columnsDrag)
                "
              ></ng-container>
            </div>
          }
        }
      }
    </ng-template>

    <!-- The columns of a columns block. A column is dragged in its columns block's list, connected to no other list,
         and is itself the list of its blocks. Mixed orientation sorts the columns also when they stack on narrow
         screens. -->
    <ng-template #columns let-blocks let-doc="doc" let-site="site">
      @for (column of blocks; track column.id) {
        @if (column.name === 'column') {
          <div
            [class]="column.classes"
            [class.bb-list-empty]="!column.children.length"
            [attr.data-bb-id]="column.id"
            cdkDrag
            #columnDrag="cdkDrag"
            [cdkDragData]="column"
            [cdkDragPreviewContainer]="site"
            cdkDropList
            #columnList="cdkDropList"
            [id]="listId(doc.name, column.id)"
            [cdkDropListData]="column.id"
            [cdkDropListConnectedTo]="doc.listIds"
            [cdkDropListEnterPredicate]="isInnermostList"
            (cdkDropListDropped)="onDrop($event, doc)"
          >
            <ng-container
              *ngTemplateOutlet="
                blockList;
                context: { $implicit: column.children, doc, site };
                injector: listInjector(columnList, columnDrag)
              "
            ></ng-container>
            @if (!column.children.length) {
              <ng-container
                *ngTemplateOutlet="
                  appender;
                  context: { doc: doc.name, parentId: column.id }
                "
              ></ng-container>
            }
          </div>
        }
      }
    </ng-template>
  `,
  styles: [
    `
      /* Its own stacking context keeps the toolbars under the editor's sidebar and overlay */
      :host {
        position: relative;
        isolation: isolate;
        display: block;
        flex-grow: 1;
        width: 100%;
        height: 100%;
      }

      /* The bar above the site, over the whole width of the canvas: the site's width in the middle, undo and redo
         at the right */
      .bb-canvas-bar {
        position: absolute;
        top: 0;
        right: 0;
        left: 0;
        z-index: 3;
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        box-sizing: border-box;
        height: 40px;
        padding: 0 16px;
        border-bottom: 1px solid #e5e5e5;
        background-color: #fff;
        color: #333;
      }

      .bb-bar-group {
        display: flex;
        gap: 2px;
      }

      .bb-bar-widths {
        grid-column: 2;
      }

      .bb-bar-history {
        grid-column: 3;
        justify-self: end;
      }

      /* The canvas scrolls its site under the bar, filling the space the editor gives it, without growing with the
         site */
      .bb-canvas-scroll {
        position: absolute;
        inset: 40px 0 0;
        overflow: auto;
      }

      /* The site fills the window; in the editor it fills the canvas */
      .bb-site {
        min-height: 100%;
      }

      /* At the width of a tablet or a phone the site is in the middle of a grey canvas */
      .bb-canvas-framed {
        padding-block: 16px;
        background-color: #e9e9e9;
      }

      .bb-canvas-framed .bb-site {
        margin-inline: auto;
        box-shadow:
          0 0 0 1px rgb(0 0 0 / 6%),
          0 2px 16px rgb(0 0 0 / 8%);
      }

      /* The section's + is right under its last block */
      .bb-section > .bb-appender {
        padding-bottom: 0;
      }

      /* The header and the footer are shown with every section: pointing at one, or selecting a block in it, outlines it with
         its name */
      .bb-area {
        position: relative;
      }

      .bb-area::before {
        content: attr(data-bb-label);
        position: absolute;
        top: 0;
        left: 0;
        z-index: 1;
        padding: 3px 6px;
        border-radius: 0 0 3px 0;
        background-color: #333;
        color: #fff;
        font:
          11px/1 AvenirNext,
          Helvetica,
          Arial,
          sans-serif;
        opacity: 0;
        pointer-events: none;
        transition: opacity 120ms;
      }

      .bb-area:hover,
      .bb-area-active {
        outline: 1px dashed rgb(128 128 128 / 50%);
        outline-offset: -1px;
      }

      .bb-area:hover::before,
      .bb-area-active::before {
        opacity: 1;
      }

      .bb-berta-copyright {
        cursor: default;
      }

      /* The dragged block stays in its list as the drop placeholder, faded under a dashed outline in the text
         color, so it shows on light and dark sites… */
      .cdk-drag-placeholder {
        position: relative;
      }

      .cdk-drag-placeholder::after {
        content: '';
        position: absolute;
        inset: 0;
        pointer-events: none;
        background-color: color-mix(
          in srgb,
          var(--bb-color-background) 75%,
          transparent
        );
        outline: 2px dashed color-mix(in srgb, currentColor 15%, transparent);
        outline-offset: -2px;
      }

      /* …while its preview follows the pointer */
      .cdk-drag-preview {
        cursor: grabbing;
        opacity: 0.9;
        background-color: var(--bb-color-background);
        box-shadow: 0 8px 24px rgb(0 0 0 / 30%);
      }

      .cdk-drag-animating,
      .cdk-drop-list-dragging > .cdk-drag:not(.cdk-drag-placeholder) {
        transition: transform 200ms cubic-bezier(0, 0, 0.2, 1);
      }

      .bb-selection-frame {
        position: absolute;
        z-index: 1;
        pointer-events: none;
        /* FRAME_OUTSET */
        outline: 2px solid #0c4dff;
        outline-offset: 2px;
      }

      .bb-toolbar {
        position: absolute;
        z-index: 2;
        display: flex;
        gap: 2px;
        align-items: center;
        box-sizing: border-box;
        height: 36px; /* TOOLBAR_HEIGHT */
        padding: 0 3px;
        border: 1px solid #333;
        border-radius: 4px;
        background-color: #fff;
        color: #333;
        font:
          13px/1 AvenirNext,
          Helvetica,
          Arial,
          sans-serif;
        white-space: nowrap;
      }

      .bb-toolbar button,
      .bb-canvas-bar button {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 3px;
        background: none;
        color: inherit;
        cursor: pointer;
      }

      /* A line across a gap between blocks, with a +. The toolbar of the selected block is over it. */
      .bb-gap {
        position: absolute;
        z-index: 1;
        height: 0;
        pointer-events: none;
      }

      .bb-gap::before {
        content: '';
        position: absolute;
        top: -1px;
        right: 0;
        left: 0;
        height: 2px;
        background-color: #0c4dff;
      }

      /* An upright line, between the blocks of a row */
      .bb-gap-vertical::before {
        top: 0;
        bottom: 0;
        left: -1px;
        right: auto;
        width: 2px;
        height: auto;
      }

      .bb-gap-add {
        position: absolute;
        translate: -50% -50%;
        pointer-events: auto;
      }

      .bb-gap-enter {
        animation: bb-gap-fade 120ms ease-out;
      }

      /* A line fading out takes no clicks */
      .bb-gap-leave {
        animation: bb-gap-fade 120ms ease-in reverse;
      }

      .bb-gap-leave .bb-gap-add {
        pointer-events: none;
      }

      @keyframes bb-gap-fade {
        from {
          opacity: 0;
        }
      }

      .bb-gap-add {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background-color: #0c4dff;
        color: #fff;
        cursor: pointer;
      }

      .bb-toolbar button:disabled,
      .bb-canvas-bar button:disabled {
        opacity: 0.35;
        cursor: default;
      }

      .bb-toolbar button:hover:not(:disabled, .bb-active),
      .bb-toolbar button[aria-expanded='true'],
      .bb-canvas-bar button:hover:not(:disabled, .bb-active) {
        background-color: #e6e6e6;
      }

      .bb-toolbar button.bb-toolbar-handle {
        cursor: grab;
      }

      /* A chosen button that can't be pressed again, as the site's width, stays dark */
      .bb-toolbar button.bb-active,
      .bb-canvas-bar button.bb-active {
        opacity: 1;
        background-color: #333;
        color: #fff;
      }

      .bb-toolbar-type {
        height: 28px;
        border: 0;
        border-radius: 3px;
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
      }

      .bb-toolbar-type:hover {
        background-color: #e6e6e6;
      }

      .bb-toolbar-link {
        width: 260px;
        height: 26px;
        padding: 0 6px;
        border: 1px solid #ccc;
        border-radius: 3px;
        font: inherit;
      }

      .bb-toolbar b,
      .bb-toolbar i {
        font:
          15px/1 Georgia,
          serif;
      }

      /* A link whose text is edited keeps the focus after it, without the focus ring: the block's outline shows it */
      [data-bb-text]:focus {
        outline: none;
      }

      /* A block whose text is being edited */
      .ProseMirror {
        word-wrap: break-word;
        white-space: pre-wrap;
        white-space: break-spaces;
        font-variant-ligatures: none;
        outline: none;
      }

      .ProseMirror-hideselection *::selection {
        background: transparent;
      }

      .ProseMirror-hideselection {
        caret-color: transparent;
      }

      .bb-toolbar-handle svg {
        fill: currentColor;
      }

      .bb-toolbar button.bb-toolbar-text {
        width: auto;
        padding: 0 6px;
        font: inherit;
      }

      .bb-toolbar-label {
        padding: 0 6px;
      }

      .bb-hidden {
        visibility: hidden;
      }

      .bb-drag-chip.cdk-drag-preview {
        padding: 8px 12px;
        border-radius: 4px;
        background-color: #0c4dff;
        color: #fff;
        font:
          13px/1 AvenirNext,
          Helvetica,
          Arial,
          sans-serif;
        white-space: nowrap;
        opacity: 1;
        /* Next to the point where the block goes */
        translate: 12px 12px;
      }

      /* An empty heading or text shows what to type, so it can be found and clicked, and while it is edited */
      .bb-heading:empty::before,
      .bb-heading.bb-empty::before {
        content: 'Type a heading';
      }

      .bb-text:empty::before,
      .bb-text.bb-empty::before {
        content: 'Type text';
      }

      .bb-button-link:empty::before,
      .bb-button-link.bb-empty::before {
        content: 'Add text';
      }

      .bb-site-title a:empty::before,
      .bb-site-title a.bb-empty::before {
        content: 'Type the site title';
      }

      .bb-heading:empty::before,
      .bb-text:empty::before,
      .bb-button-link:empty::before,
      .bb-site-title a:empty::before,
      .bb-empty::before {
        opacity: 0.4;
        pointer-events: none;
      }

      /* The site leaves out a site title or menu the navigation settings hide on this section */
      .bb-hidden-here {
        opacity: 0.35;
      }

      .bb-menu-empty {
        margin: 0;
        opacity: 0.4;
        font-size: 0.875rem;
      }

      /* A spacer is empty space on the site; the canvas shows where it is, in the site's own text color */
      .bb-spacer {
        background: repeating-linear-gradient(
          -45deg,
          transparent 0 6px,
          color-mix(in srgb, currentColor 12%, transparent) 6px 7px
        );
      }

      /* Takes no room while editing, so the caret stays where the text starts */
      .bb-empty::before {
        float: left;
        height: 0;
      }

      .bb-appender {
        display: flex;
        justify-content: center;
        padding-bottom: var(--bb-space-xl);
      }

      .bb-appender-add {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        padding: 0;
        border: 1px dashed currentColor;
        border-radius: 4px;
        background: none;
        color: inherit;
        opacity: 0.5;
        cursor: pointer;
      }

      .bb-appender-add:hover,
      .bb-appender-add:focus-visible,
      .bb-appender-add[aria-expanded='true'] {
        opacity: 1;
      }

      /* An empty image or video block takes the width its Width setting gives it, as the file will */
      .bb-image-empty,
      .bb-video-empty {
        display: flex;
        flex-wrap: wrap;
        gap: 0.3em;
        align-content: center;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        min-height: 8rem;
        padding: 1rem;
        border: 1px dashed color-mix(in srgb, currentColor 40%, transparent);
        font-size: 0.875rem;
        text-align: center;
      }

      .bb-video-note {
        flex-basis: 100%;
      }

      /* A click on a video selects its block; the video plays on the site */
      .bb-video iframe {
        pointer-events: none;
      }

      /* A separator is a thin line: room around it takes the clicks that select it */
      .bb-separator {
        position: relative;
        overflow: visible;
      }

      .bb-separator::after {
        content: '';
        position: absolute;
        inset: -8px 0;
      }

      .bb-gallery.bb-drop-target:not(.bb-image-empty) {
        outline: 2px solid #0c4dff;
        outline-offset: 2px;
      }

      /* Uploads to a gallery with files, and why one was refused */
      .bb-gallery-note {
        margin: 0.5rem 0 0;
        font-size: 0.875rem;
      }

      .bb-gallery-note[role='alert'],
      .bb-image-empty span[role='alert'] {
        flex-basis: 100%;
        color: #c00;
        text-align: center;
        white-space: pre-line;
      }

      .bb-image-empty.bb-drop-target,
      .bb-video-empty.bb-drop-target {
        border: 2px solid #0c4dff;
        background-color: color-mix(in srgb, #0c4dff 8%, transparent);
      }

      .bb-image-choose {
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-decoration: underline;
        cursor: pointer;
      }

      .bb-upload-error {
        flex-basis: 100%;
        color: #c00;
        text-align: center;
      }

      /* An empty column or group keeps room to drop a block into it, with its + in the middle… */
      .bb-list-empty {
        min-height: 4rem;
        outline: 1px dashed rgb(128 128 128 / 50%);
      }

      .bb-list-empty > .bb-appender {
        align-items: center;
        min-height: 4rem;
        padding-bottom: 0;
      }

      /* …and while a block is dragged over it, shows the block where it will go, in place of the + */
      .bb-list-empty:has(> .cdk-drag-placeholder) > .bb-appender {
        display: none;
      }

      .bb-list-empty > .cdk-drag-placeholder {
        margin-block-start: 0;
      }
    `,
  ],
  standalone: false,
})
export class BlockCanvasComponent implements OnInit {
  private store = inject(Store);
  private router = inject(Router);
  private sanitizer = inject(DomSanitizer);
  private videoSrcs = new Map<string, SafeResourceUrl>();
  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private host = inject(ElementRef<HTMLElement>);
  private changeDetector = inject(ChangeDetectorRef);
  private fileUploadService = inject(FileUploadService);
  private galleryUploads = inject(BlockGalleryUploadService);
  private videoUploads = inject(BlockVideoUploadService);
  private galleryEditor = inject(BlockGalleryEditorService);
  private blockSelection = inject(BlockSelectionService);
  /** The documents the canvas shows */
  private shownDocs: Record<DocName, BlockDocRef> | null = null;
  /** The blocks the canvas shows, by document and id */
  private shownBlocks: Record<DocName, Map<string, PlacedBlockView>> = {
    header: new Map(),
    section: new Map(),
    footer: new Map(),
  };
  /** The style sheet of the blocks' design options, after the template's styles, as on the site */
  private blockStyleSheet = document.createElement('style');
  /** The design settings as they are now, after the template's style sheets, which load them only with the canvas */
  private designStyleSheet = new CSSStyleSheet();
  private loadedGoogleFonts = new Set<string>();

  private listInjectors = new WeakMap<CdkDropList, Injector>();
  private toolbarInjectors = new WeakMap<CdkDrag, Injector>();
  private drags = viewChildren(CdkDrag);
  private scrollElement = viewChild<ElementRef<HTMLElement>>('scroll');
  private siteElement = viewChild<ElementRef<HTMLElement>>('site');
  private pointer = { x: 0, y: 0 };
  private dragStarting = false;
  /** The press on the handle, and from there to the nearest point of the dragged block */
  private dragOrigin: Point = { x: 0, y: 0 };
  private dragOffset: Point = { x: 0, y: 0 };

  /** The parent of a document's top-level blocks */
  readonly topParentId: string | null = null;

  canvas$!: Observable<CanvasView | null>;

  readonly selectedBlock = signal<BlockKey | null>(null, {
    equal: isSameBlock,
  });
  readonly selectedId = computed(() => this.selectedBlock()?.id ?? null);
  readonly selection = signal<Selection | null>(null, {
    equal: isSameSelection,
  });
  readonly dragging = signal(false);
  readonly previewWidths = PREVIEW_WIDTHS;
  /** The width the site is shown at */
  readonly previewWidth = signal<PreviewWidthName>(readPreviewWidth());
  readonly siteWidthPx = computed(() => previewWidthPx(this.previewWidth()));
  /** The folded menu whose links are open as a panel under its button */
  readonly openMenu = signal<BlockKey | null>(null, { equal: isSameBlock });
  /** The slide each slideshow shows, by document and block, while it isn't the first */
  readonly slides = signal<{ [docAndBlock: string]: number }>({});
  readonly editingId = signal<string | null>(null);
  /** The place the blocks to add are offered for, if they are */
  readonly inserter = signal<InserterView | null>(null);
  /** Why a site title or menu is faded: the site leaves it out of this section */
  readonly hiddenNotes = {
    title: 'The Navigation settings hide the site title on the first section',
    menu: 'The Navigation settings hide the menu on the first section',
  };

  private blockTypes = this.store.selectSignal(
    (state: { blockTypes: BlockTypesStateModel }) => state.blockTypes,
  );
  /** The open inserter, as a list, so another place makes another inserter, with its own search */
  readonly shownInserter = computed(() => {
    const inserter = this.inserter();

    return inserter ? [inserter] : [];
  });
  /** Whether the selected block's toolbar offers the blocks to add after it */
  readonly inserterOpen = computed(() => this.inserter()?.from === 'toolbar');
  /** The gap between blocks under the pointer, with its + */
  readonly gap = signal<GapView | null>(null);
  /** Whether the blocks to add in the gap are offered */
  readonly gapOpen = computed(() => this.inserter()?.from === 'gap');
  /** Below the + that offers the blocks, or above it when there's no room below */
  readonly inserterPositions: ConnectedPosition[] = [
    {
      originX: 'center',
      originY: 'bottom',
      overlayX: 'center',
      overlayY: 'top',
      offsetY: 6,
    },
    {
      originX: 'center',
      originY: 'top',
      overlayX: 'center',
      overlayY: 'bottom',
      offsetY: -6,
    },
  ];
  readonly shownGaps = computed(() => {
    const gap = this.gap();

    return gap ? [gap] : [];
  });
  /** The files a gallery takes */
  readonly galleryAllowedFileTypes = GALLERY_ALLOWED_FILE_TYPES;
  readonly videoFileTypes = VIDEO_FILE_TYPES;
  /** The image blocks whose file is being uploaded */
  readonly uploadingIds = signal<string[]>([]);
  /** The image, video or gallery block a file is being dragged over */
  readonly dropTargetId = signal<string | null>(null);
  /** Why the latest upload to an image block failed, by block id */
  readonly uploadErrors = signal<{ [blockId: string]: string }>({});
  readonly editingFormat = signal<BlockTextFormat>(NO_FORMAT);
  /** The address being typed for a link, while the toolbar shows its field */
  readonly linkInput = signal<string | null>(null);
  readonly linkNewWindow = signal(false);
  private linkField = viewChild<ElementRef<HTMLInputElement>>('linkField');
  readonly editingRichText = computed(
    () =>
      !!this.editingId() &&
      this.editingId() === this.selectedId() &&
      this.textEditing?.kind === 'rich',
  );
  private textEditing: TextEditing | null = null;

  constructor() {
    // After the template's style sheets, which the first render puts in place, so a block's design options come
    // last, as on the site. A style sheet a shadow root adopts comes after its own: the design settings as they are
    // now take the place of those style.css.php gave.
    afterNextRender({
      write: () => {
        const shadowRoot = this.host.nativeElement.shadowRoot;

        if (shadowRoot) {
          shadowRoot.appendChild(this.blockStyleSheet);
          shadowRoot.adoptedStyleSheets = [
            ...shadowRoot.adoptedStyleSheets,
            this.designStyleSheet,
          ];
        }
      },
    });

    // Menus fold when their links stop fitting, masonry places its files, and the frame and toolbar follow the
    // selected block, when the blocks change or move…
    afterEveryRender({
      write: () => {
        this.foldMenus();
        this.placeMasonries();
        this.placeSlideButtons();
        this.showStripButtons();
      },
      read: () => this.updateSelection(),
    });

    // …and when the canvas or the site changes size, as when images load
    effect((onCleanup) => {
      const scroll = this.scrollElement()?.nativeElement;
      const site = this.siteElement()?.nativeElement;

      if (!scroll || !site) {
        return;
      }

      const observer = new ResizeObserver(() => {
        this.foldMenus();
        this.placeMasonries();
        this.placeSlideButtons();
        this.showStripButtons();
        this.updateSelection();
      });

      observer.observe(scroll);
      observer.observe(site);
      onCleanup(() => observer.disconnect());
    });

    // …and once the site's fonts have loaded, which changes how much room the links of a menu and captions take
    document.fonts?.ready.then(() => {
      this.foldMenus();
      this.placeMasonries();
      this.updateSelection();
    });
  }

  ngOnInit() {
    this.destroyRef.onDestroy(() => this.blockSelection.selected.set(null));

    // Only the toolbar's handle starts a drag: a press on a block itself doesn't reach CDK. A press in the text being
    // edited does reach its editor: CDK doesn't drag that block while it's edited.
    const shadowRoot = this.host.nativeElement.shadowRoot as ShadowRoot;
    const stopBlockPress = (event: Event) => {
      const target = event.composedPath()[0];

      if (
        event.isTrusted &&
        target instanceof Element &&
        target.closest('.bb-site') &&
        !this.textEditing?.element.contains(target)
      ) {
        event.stopPropagation();
      }
    };

    shadowRoot.addEventListener('mousedown', stopBlockPress, true);
    shadowRoot.addEventListener('touchstart', stopBlockPress, true);

    // An image or video that loads can change the height of its masonry file, which the site's size doesn't show
    const placeLoaded = (event: Event) => {
      if (
        event.target instanceof Element &&
        event.target.closest('.bb-gallery-masonry')
      ) {
        this.placeMasonries();
        this.updateSelection();
      }
    };

    shadowRoot.addEventListener('load', placeLoaded, true);
    shadowRoot.addEventListener('loadedmetadata', placeLoaded, true);

    // Where the pointer is, for isInnermostList: CDK calls it without the position
    const trackPointer = (event: PointerEvent) => {
      this.pointer = { x: event.clientX, y: event.clientY };
    };

    window.addEventListener('pointermove', trackPointer, true);
    this.destroyRef.onDestroy(() =>
      window.removeEventListener('pointermove', trackPointer, true),
    );

    const site$ = this.store
      .select(AppState.getSite)
      .pipe(map((site) => site ?? ''));

    // The section the address names, or the site's first section, as the engine shows in edit mode
    const section$ = combineLatest([
      this.store.select(AppState.getSection),
      this.store.select(SiteSectionsState.getCurrentSiteSections),
    ]).pipe(
      map(([section, sections]) => {
        const names = sections.map((siteSection) => siteSection.name);

        return section && names.includes(section) ? section : names[0];
      }),
    );

    // The subsection the address names, when the section has it, as the engine shows in edit mode; otherwise the
    // section itself
    const shown$ = combineLatest([
      section$,
      this.store.select(AppState.getSubsection),
      this.store.select(SiteSectionsState.getCurrentSiteSections),
    ]).pipe(
      // A rename changes the sections and the shown name one after the other; the canvas takes them together
      auditTime(0),
      map(([section, subsection, sections]): ShownSection => {
        const subsections = subsectionsOf(
          sections.find((siteSection) => siteSection.name === section),
        );

        return {
          section,
          subsection: subsections.some((item) => item.name === subsection)
            ? subsection
            : null,
        };
      }),
    );

    combineLatest([site$, shown$])
      .pipe(
        filter(([, shown]) => !!shown.section),
        distinctUntilChanged(
          ([siteA, shownA], [siteB, shownB]) =>
            siteA === siteB &&
            shownA.section === shownB.section &&
            shownA.subsection === shownB.subsection,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(([site, shown]) => {
        const isOtherSite = this.shownDocs?.section.site !== site;

        this.shownDocs = shownDocRefs(site, shown);
        this.select(null);
        this.store.dispatch(new LoadBlocksAction(this.shownDocs.section));

        // The areas stay loaded from section to section, with their changes to undo
        if (isOtherSite) {
          this.store.dispatch([
            new LoadBlocksAction(this.shownDocs.header),
            new LoadBlocksAction(this.shownDocs.footer),
          ]);
        }
      });

    combineLatest([
      this.store.select(SiteTemplatesState.getCurrentTemplateConfig),
      this.store.select(
        SiteTemplateSettingsState.getCurrentSiteTemplateSettings,
      ),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([config, settings]) => this.showDesign(config, settings));

    const styleUrls$ = combineLatest([
      site$,
      this.store.select(SiteSettingsState.getCurrentSiteTemplate),
      this.store.select((state: { app: AppStateModel }) => state.app.version),
    ]).pipe(
      distinctUntilChanged(
        ([siteA, templateA, versionA], [siteB, templateB, versionB]) =>
          siteA === siteB && templateA === templateB && versionA === versionB,
      ),
      map(([site, template, version]) =>
        this.getStyleUrls(site, template, version),
      ),
    );

    this.canvas$ = combineLatest([
      site$,
      shown$,
      this.store.select(SitesState.getCurrentSite),
      this.store.select((state: { blocks: BlocksStateModel }) => state.blocks),
      styleUrls$,
      this.store.select(
        (state: { blockTypes: BlockTypesStateModel }) => state.blockTypes,
      ),
      toObservable(this.blockSelection.stylePreview, {
        injector: this.injector,
      }),
      this.store.select(SiteSettingsState.getCurrentSiteSettings),
      this.store.select(SiteSectionsState.getCurrentSiteSections),
      this.store.select(
        (state: { siteSettingsConfig: SiteSettingsConfigStateModel }) =>
          state.siteSettingsConfig,
      ),
    ]).pipe(
      map(
        ([
          site,
          shown,
          currentSite,
          blocksState,
          styleUrls,
          types,
          preview,
          settings,
          sections,
          settingsConfig,
        ]): CanvasView | null => {
          const refs = shown.section ? shownDocRefs(site, shown) : null;
          const loaded = refs && {
            header: loadedBlockDoc(blocksState, refs.header),
            section: loadedBlockDoc(blocksState, refs.section),
            footer: loadedBlockDoc(blocksState, refs.footer),
          };

          if (
            !refs ||
            !loaded?.header ||
            !loaded.section ||
            !loaded.footer ||
            !currentSite
          ) {
            this.blockStyleSheet.textContent = '';
            return null;
          }

          const blockSite = toBlockSite(
            currentSite.mediaUrl,
            site,
            settings,
            sections,
            shown.section,
            false,
            shown.subsection,
          );
          const docs = {} as Record<DocName, CanvasDoc>;
          const shownBlocks: Block[] = [];

          for (const name of DOC_NAMES) {
            const blocks = loaded[name]!.blocks;
            // The blocks with a change of a block's style the block inspector shows before it's made
            const shown =
              preview && isSameBlockDoc(preview.doc, refs[name])
                ? updateBlockStyle(blocks, preview.blockId, preview.changes)
                : blocks;
            const views = toBlockViews(shown, blockSite);

            docs[name] = {
              name,
              ref: refs[name],
              blocks: views,
              listIds: [null, ...listBlockIds(views)].map((id) =>
                this.listId(name, id),
              ),
            };
            this.shownBlocks[name] = placeBlockViews(views);
            shownBlocks.push(...shown);
          }

          this.blockStyleSheet.textContent = blockStylesCss(shownBlocks, types);

          return {
            site,
            sectionName: shown.section,
            styleUrls,
            canUndo: DOC_NAMES.some((name) => loaded[name]!.undo.length > 0),
            canRedo: DOC_NAMES.some((name) => loaded[name]!.redo.length > 0),
            ...docs,
            credit: toBertaCredit(settings, settingsConfig),
          };
        },
      ),
    );
  }

  /**
   * Shows the design settings as soon as one changes. Google fonts load in the editor's document, as fonts a shadow root loads
   * don't show.
   */
  private showDesign(
    config: { [group: string]: SettingGroupConfigModel } | undefined,
    settings: SettingsGroupModel[] | undefined,
  ) {
    this.designStyleSheet.replaceSync('.bb-site {}');

    const rule = this.designStyleSheet.cssRules[0] as CSSStyleRule;

    for (const { property, value } of blockDesignProperties(config, settings)) {
      rule.style.setProperty(property, value);
    }

    const fonts = blockGoogleFonts(settings).filter(
      (font) => !this.loadedGoogleFonts.has(font),
    );

    if (fonts.length) {
      fonts.forEach((font) => this.loadedGoogleFonts.add(font));
      WebFont.load({
        google: {
          families: fonts.map(
            (font) =>
              `${font}:latin,latin-ext,cyrillic-ext,greek-ext,greek,vietnamese,cyrillic`,
          ),
        },
      });
    }
  }

  /** The element id of a document's own list of blocks, or of a block's in it */
  listId(doc: DocName, parentId: string | null): string {
    return parentId === null ? `bb-list-${doc}` : `bb-list-${doc}-${parentId}`;
  }

  /**
   * The injector of the blocks in a list: they belong to the list and, inside a column or a columns block, to the
   * dragged column or columns block. CDK finds a block's list and parent drag only here: it looks them up skipping
   * the block's own element, and Angular then skips the elements around a block rendered with an injector too.
   */
  listInjector(list: CdkDropList, parentDrag?: CdkDrag): Injector {
    let injector = this.listInjectors.get(list);

    if (!injector) {
      const providers: StaticProvider[] = [
        { provide: CDK_DROP_LIST, useValue: list },
      ];

      if (parentDrag) {
        providers.push({ provide: CDK_DRAG_PARENT, useValue: parentDrag });
      }

      injector = Injector.create({ providers, parent: this.injector });
      this.listInjectors.set(list, injector);
    }

    return injector;
  }

  /**
   * The lists that take a dragged block: those whose block can hold its type. A list inside the dragged block takes
   * nothing.
   *
   * CDK asks every list when the drag starts, and lists that refuse then are left out until the drop. After that, a
   * block goes into the innermost list under the pointer: CDK offers it to every list whose area holds the pointer,
   * and a document's area holds its columns too.
   */
  isInnermostList = (drag: CdkDrag, list: CdkDropList): boolean => {
    const listElement = list.element.nativeElement;

    if (
      drag.element.nativeElement.contains(listElement) ||
      !this.allowsIn(docNameOf(listElement), list.data)(blockType(drag.data))
    ) {
      return false;
    }

    return (
      this.dragStarting ||
      this.listAt(this.dragPoint(this.pointer)) === listElement
    );
  };

  /**
   * Where CDK places the dragged block's chip and sorts the block. The handle is above the block, over the block
   * before it, which would take the dragged block's place right away. So the drag starts where the block is, at its
   * point nearest the handle, and follows the pointer exactly once it has moved away.
   */
  dragPoint = (point: Point): Point => {
    const moved = Math.hypot(
      point.x - this.dragOrigin.x,
      point.y - this.dragOrigin.y,
    );
    const share = Math.max(0, 1 - moved / HANDLE_OFFSET_FADE);

    return {
      x: point.x + this.dragOffset.x * share,
      y: point.y + this.dragOffset.y * share,
    };
  };

  /**
   * CDK asks the lists right after a drag starts, in the same task
   */
  onDragStarting() {
    this.stopTextEditing();
    this.dragging.set(true);
    this.dragStarting = true;
    queueMicrotask(() => (this.dragStarting = false));
  }

  onDragEnded() {
    this.dragOffset = { x: 0, y: 0 };
    this.dragging.set(false);
  }

  /**
   * The list under a point. In the gap between columns that is the columns block's list of columns, which takes no
   * blocks: the block being dragged stays where it is until it reaches one of the lists.
   */
  private listAt({ x, y }: Point): Element | null {
    const shadowRoot = this.host.nativeElement.shadowRoot as ShadowRoot;
    const element = shadowRoot.elementFromPoint(x, y);

    // The placeholder is a copy of the dragged block: lists inside it are no lists
    return (
      (
        element?.closest('.cdk-drag-placeholder')?.parentElement ?? element
      )?.closest('.cdk-drop-list') ?? null
    );
  }

  onDrop(
    event: CdkDragDrop<string | null, string | null, BlockView>,
    doc: CanvasDoc,
  ) {
    // Dropped where it was
    if (
      event.container === event.previousContainer &&
      event.currentIndex === event.previousIndex
    ) {
      return;
    }

    const blockId = event.item.data.id;
    // The blocks of the list the block was dropped in, as they were before the drag
    const siblingIds = event.container
      .getSortedItems()
      .map((item) => (item.data as BlockView).id)
      .filter((id) => id !== blockId);

    this.store.dispatch(
      new MoveBlockAction(
        doc.ref,
        blockId,
        event.container.data,
        siblingIds[event.currentIndex] ?? null,
      ),
    );
  }

  /**
   * A click selects the block under it, or the column, or nothing outside the blocks, and starts editing the text of a heading,
   * text or button block where it was clicked. Links in blocks don't leave the editor. A menu's link opens when the
   * menu is already selected, or on a Cmd/Ctrl+click: a link to a section or subsection of the site opens it in the
   * editor, an external link opens in a new tab.
   */
  onSiteClick(event: MouseEvent, canvas: CanvasView) {
    const target = event.target as Element;

    // The click's own handler removed what was clicked, as a + that added a block in its place: it was no click on
    // a block or on the site around the blocks
    if (!target.isConnected) {
      return;
    }

    if (target.closest('a')) {
      event.preventDefault();
    }

    this.toggleMenu(target);
    this.changeSlide(target);

    const menuLink = menuLinkToOpen(
      target,
      this.selectedId(),
      event.metaKey || event.ctrlKey,
    );

    if (menuLink && 'section' in menuLink) {
      this.openSection(canvas.site, menuLink.section, null);
      return;
    }

    if (menuLink && 'subsection' in menuLink) {
      this.openSection(canvas.site, canvas.sectionName, menuLink.subsection);
      return;
    }

    if (menuLink) {
      window.open(menuLink.url, '_blank', 'noopener');
      return;
    }

    const blockElement = target.closest<HTMLElement>('[data-bb-id]');
    const doc = blockElement && docNameOf(blockElement);

    // A click on a file of the selected gallery opens the gallery editor with that file selected
    const galleryItem = target.closest('.bb-gallery-item');

    if (
      galleryItem &&
      blockElement &&
      doc &&
      isSameBlock(this.selectedBlock(), {
        doc,
        id: blockElement.dataset['bbId'] ?? '',
      })
    ) {
      const index = [...(galleryItem.parentElement?.children ?? [])].indexOf(
        galleryItem,
      );
      const item = this.dragOf(blockElement)?.data.gallery?.items[index];

      this.editGallery(this.selectedBlock()!, item?.fileName);
      return;
    }

    // A click in the block being edited moves the caret
    if (
      blockElement &&
      blockElement === this.textEditing?.drag.element.nativeElement
    ) {
      return;
    }

    this.select(
      blockElement && doc
        ? { doc, id: blockElement.dataset['bbId'] ?? '' }
        : null,
    );

    const drag = this.dragOf(blockElement);

    if (drag && doc && TEXT_KINDS[drag.data.name]) {
      this.startTextEditing(drag, doc, {
        left: event.clientX,
        top: event.clientY,
      });
    }
  }

  setPreviewWidth(name: PreviewWidthName) {
    this.previewWidth.set(name);
    keepPreviewWidth(name);
  }

  isMenuOpen(doc: DocName, id: string): boolean {
    return isSameBlock(this.openMenu(), { doc, id });
  }

  /**
   * A click on a folded menu's button opens its links, or closes them; a click anywhere else, as on one of its links,
   * closes them
   */
  private toggleMenu(target: Element) {
    const menu = target
      .closest<HTMLElement>('.bb-menu-button')
      ?.closest<HTMLElement>('.bb-menu');
    const doc = menu && docNameOf(menu);
    const clicked =
      menu && doc ? { doc, id: menu.dataset['bbId'] ?? '' } : null;

    this.openMenu.set(
      clicked && !isSameBlock(this.openMenu(), clicked) ? clicked : null,
    );
  }

  /** Whether the gallery shows one slide at a time with buttons: a slideshow of more than one file */
  showsSlides(gallery: BlockViewGallery): boolean {
    return !gallery.playsVideos && gallery.items.length > 1;
  }

  /** The slide the slideshow shows, the first until its buttons show another */
  slideOf(doc: DocName, block: BlockView): number {
    return clamp(
      this.slides()[`${doc}/${block.id}`] ?? 0,
      0,
      (block.gallery?.items.length ?? 1) - 1,
    );
  }

  /**
   * A click on a slideshow's button shows its previous or next slide, the first after the last and the last before
   * the first, and a click on one of its image numbers shows that number's slide. The video of the slide shown plays
   * if it's set to autoplay. A strip's buttons scroll it back or on.
   */
  private changeSlide(target: Element) {
    const button = target.closest<HTMLElement>(
      '.bb-gallery-button, .bb-gallery-number',
    );
    const gallery = button?.closest<HTMLElement>('.bb-gallery');

    if (button && gallery?.classList.contains('bb-gallery-strip')) {
      scrollStrip(
        gallery,
        button.classList.contains('bb-gallery-next') ? 1 : -1,
      );
      return;
    }

    const doc = gallery && docNameOf(gallery);
    const block = gallery && this.dragOf(gallery)?.data;
    const count = block?.gallery?.items.length ?? 0;

    if (!button || !gallery || !doc || !block || count < 2) {
      return;
    }

    const slide = button.classList.contains('bb-gallery-number')
      ? [...gallery.querySelectorAll('.bb-gallery-number')].indexOf(button)
      : slideAfter(
          this.slideOf(doc, block),
          button.classList.contains('bb-gallery-next') ? 1 : -1,
          count,
        );

    this.slides.update((slides) => ({
      ...slides,
      [`${doc}/${block.id}`]: slide,
    }));
  }

  /** Shows each strip's buttons while there is more to scroll to on their side, as the site does */
  showStripButtons() {
    const site = this.siteElement()?.nativeElement;

    if (site) {
      showStripButtons(site);
    }
  }

  /** Puts each slideshow's buttons at the middle of the image or video it shows, as the site does */
  private placeSlideButtons() {
    const site = this.siteElement()?.nativeElement;

    if (site) {
      placeSlideButtons(site);
    }
  }

  /** Places the files of masonry galleries in reading order */
  private placeMasonries() {
    const site = this.siteElement()?.nativeElement;

    if (site) {
      placeMasonries(site);
    }
  }

  /** Folds the menus whose links don't fit, closing the links of one that unfolds */
  private foldMenus() {
    const site = this.siteElement()?.nativeElement;

    // A dragged block moves the blocks of its list about, so they don't show where they will be
    if (!site || this.dragging()) {
      return;
    }

    const open = this.openMenu();
    const folded = foldMenus(site);

    if (
      open &&
      !folded.some((menu) =>
        isSameBlock(open, {
          doc: docNameOf(menu) as DocName,
          id: menu.dataset['bbId'] ?? '',
        }),
      )
    ) {
      this.openMenu.set(null);
    }
  }

  /** Shows the section, or one of its subsections, in the editor, as choosing it in the sections list does */
  private openSection(
    site: string,
    section: string,
    subsection: string | null,
  ) {
    this.router.navigate([], {
      queryParams: { site: site || null, section, subsection },
      queryParamsHandling: 'merge',
    });
  }

  select(block: BlockKey | null) {
    if (
      this.textEditing &&
      !isSameBlock(block, {
        doc: this.textEditing.doc,
        id: this.textEditing.blockId,
      })
    ) {
      this.stopTextEditing();
    }

    this.closeInserter();
    this.selectedBlock.set(block);

    const ref = block && this.shownDocs?.[block.doc];

    this.blockSelection.selected.set(
      block && ref ? { doc: ref, blockId: block.id } : null,
    );
  }

  /** Offers the blocks to add after the selected block, or stops offering them */
  openInserter(doc: DocName, place: BlockPlace, origin: HTMLElement) {
    this.toggleInserter({
      from: 'toolbar',
      doc,
      place,
      allows: this.allowsAt(doc, place),
      origin,
    });
  }

  isAppenderOpen(doc: DocName, parentId: string | null): boolean {
    const inserter = this.inserter();

    return (
      inserter?.from === 'appender' &&
      inserter.doc === doc &&
      'parentId' in inserter.place &&
      inserter.place.parentId === parentId
    );
  }

  /** Offers the blocks to add at the end of a list, or stops offering them */
  openAppender(doc: DocName, parentId: string | null, origin: HTMLElement) {
    if (this.isAppenderOpen(doc, parentId)) {
      this.closeInserter();
      return;
    }

    this.select(null);
    this.inserter.set({
      from: 'appender',
      doc,
      place: { parentId },
      allows: this.allowsIn(doc, parentId),
      origin,
    });
  }

  /** Whether a block of a type can be at a place: in the block that holds the block it is next to */
  private allowsAt(doc: DocName, place: BlockPlace): (type: string) => boolean {
    if ('parentId' in place) {
      return this.allowsIn(doc, place.parentId);
    }

    const nextTo = 'afterId' in place ? place.afterId : place.beforeId;

    return this.allowsIn(
      doc,
      this.shownBlocks[doc].get(nextTo)?.parentId ?? null,
    );
  }

  /**
   * Whether a block of a type can be in a shown block, or at the top of its document (parent id null). The header
   * and the footer take the blocks a section takes.
   */
  private allowsIn(
    doc: DocName | null,
    parentId: string | null,
  ): (type: string) => boolean {
    const parent =
      doc === null
        ? undefined
        : parentId === null
          ? null
          : this.shownBlocks[doc].get(parentId);
    const types = this.blockTypes();

    if (parent === undefined) {
      return () => false;
    }

    return (type) =>
      canHold(types, parent ? blockType(parent.block) : null, type);
  }

  /** The + the inserter is below; while it is closed, any element will do */
  inserterOrigin(): HTMLElement {
    return this.inserter()?.origin ?? this.host.nativeElement;
  }

  closeInserter() {
    if (this.gapOpen()) {
      this.gap.set(null);
    }

    this.inserter.set(null);
  }

  /** Escape closes the inserter, giving the focus back to its +, if it's still there */
  onInserterKeydown(event: KeyboardEvent) {
    const origin = this.inserter()?.origin;

    if (event.key !== 'Escape' || hasModifierKey(event)) {
      return;
    }

    event.preventDefault();
    this.closeInserter();

    if (origin?.isConnected) {
      origin.focus();
    }
  }

  private toggleInserter(inserter: InserterView) {
    this.inserter.set(
      this.inserter()?.origin === inserter.origin ? null : inserter,
    );
  }

  /**
   * Adds a new block at a place, and selects it. The text of a new heading, text or button block is edited right
   * away.
   */
  insertBlock(name: InsertableBlockName, doc: DocName, place: BlockPlace) {
    const ref = this.shownDocs?.[doc];

    if (!ref) {
      return;
    }

    const block = newBlock(name);
    const key = { doc, id: block.id };

    this.select(null);
    this.store.dispatch(new InsertBlockAction(ref, block, place));
    this.select(key);

    // A new site title shows the site's heading, which may be set already: it is edited when clicked
    if (TEXT_KINDS[name] && name !== 'site-title') {
      afterNextRender(
        () => {
          const drag = this.dragOf(this.blockElement(key));

          if (drag && isSameBlock(this.selectedBlock(), key)) {
            this.startTextEditing(drag, doc);
          }
        },
        { injector: this.injector },
      );
    }
  }

  /**
   * Offers the blocks to add in the gap under the pointer. The gap stays where it is until a block is chosen or the
   * choice is closed.
   */
  openGapInserter(origin: HTMLElement) {
    const gap = this.gap();

    if (!gap) {
      return;
    }
    if (this.gapOpen()) {
      this.closeInserter();
      return;
    }

    this.select(null);
    this.gap.set(gap);
    this.inserter.set({
      from: 'gap',
      doc: gap.doc,
      place: gap.place,
      allows: this.allowsAt(gap.doc, gap.place),
      origin,
    });
  }

  /** Shows the gap between blocks under the pointer, unless blocks to add in a gap are offered or one is dragged */
  onCanvasMouseMove(event: MouseEvent) {
    const target = event.composedPath()[0];

    if (
      this.gapOpen() ||
      !(target instanceof Element) ||
      target.closest('.bb-gap')
    ) {
      return;
    }

    const gap = this.dragging() ? null : this.gapNear(target, event);
    const shown = this.gap();

    if (
      gap?.key !== shown?.key ||
      gap?.top !== shown?.top ||
      gap?.left !== shown?.left ||
      gap?.width !== shown?.width ||
      gap?.height !== shown?.height ||
      gap?.addLeft !== shown?.addLeft ||
      gap?.addTop !== shown?.addTop
    ) {
      this.gap.set(gap);
    }
  }

  onCanvasMouseLeave() {
    if (!this.gapOpen()) {
      this.gap.set(null);
    }
  }

  /**
   * The gap at the pointer in the list of blocks under it: a column's, a group's, an area's or the section's; in a
   * row, between blocks side by side. The space between the columns of a columns block is no gap, as a columns block
   * holds only columns, and neither is the space after the section's last block, where the section's own + is.
   */
  private gapNear(target: Element, event: MouseEvent): GapView | null {
    const list = target.closest<HTMLElement>(
      '.bb-column, .bb-group, .bb-header, .bb-section, .bb-footer',
    );
    const doc = list && docNameOf(list);
    const scroll = this.scrollElement()?.nativeElement;

    if (!list || !doc || !scroll) {
      return null;
    }

    const blocks = [...list.children]
      .filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement && child.dataset['bbId'] !== undefined,
      )
      .map((child) => ({
        id: child.dataset['bbId']!,
        rect: child.getBoundingClientRect(),
      }));
    const toolbar =
      (this.host.nativeElement as HTMLElement).shadowRoot
        ?.querySelector('.bb-block-toolbar')
        ?.getBoundingClientRect() ?? null;
    const scrollRect = scroll.getBoundingClientRect();
    const toScroll = (x: number, y: number) => ({
      left: x - scrollRect.left + scroll.scrollLeft,
      top: y - scrollRect.top + scroll.scrollTop,
    });
    const keyOf = (place: GapView['place']) =>
      'beforeId' in place
        ? `${doc} before ${place.beforeId}`
        : `${doc} after ${place.afterId}`;

    // A row's gaps are upright lines between its blocks
    if (list.classList.contains('bb-row')) {
      const gap = rowGapAt(event.clientX, event.clientY, blocks);
      const addY = gap && addButtonY(gap, toolbar);

      if (!gap || addY === null) {
        return null;
      }

      return {
        doc,
        place: gap.place,
        key: keyOf(gap.place),
        vertical: true,
        ...toScroll(gap.x, gap.top),
        width: 0,
        height: gap.bottom - gap.top,
        addLeft: 0,
        addTop: addY - gap.top,
      };
    }

    const inSection = list.classList.contains('bb-section');
    const found = gapAt(event.clientX, event.clientY, blocks);
    // The section ends with its own +; a column or group with blocks has none
    const gap = found && inSection && 'afterId' in found.place ? null : found;
    const addX = gap && addButtonX(gap, toolbar);

    if (!gap || addX === null) {
      return null;
    }

    return {
      doc,
      place: gap.place,
      key: keyOf(gap.place),
      vertical: false,
      ...toScroll(gap.left, gap.y),
      width: gap.right - gap.left,
      height: 0,
      addLeft: addX - gap.left,
      addTop: 0,
    };
  }

  onImageDragOver(event: DragEvent, blockId: string) {
    if (event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      this.dropTargetId.set(blockId);
    }
  }

  /**
   * The file left the block, not just went from the block onto its text or button
   */
  onImageDragLeave(event: DragEvent, blockId: string) {
    const block = event.currentTarget as HTMLElement;

    if (
      this.dropTargetId() === blockId &&
      !block.contains(event.relatedTarget as Node | null)
    ) {
      this.dropTargetId.set(null);
    }
  }

  onImageDrop(event: DragEvent, doc: DocName, blockId: string) {
    const file = event.dataTransfer?.files[0];

    this.dropTargetId.set(null);

    if (file) {
      event.preventDefault();
      this.uploadImage(doc, blockId, file);
    }
  }

  onImageChosen(event: Event, doc: DocName, blockId: string) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    input.value = '';

    if (file) {
      this.uploadImage(doc, blockId, file);
    }
  }

  onVideoDrop(event: DragEvent, doc: DocName, blockId: string) {
    const file = event.dataTransfer?.files[0];

    this.dropTargetId.set(null);

    if (file) {
      event.preventDefault();
      this.uploadVideo(doc, blockId, file);
    }
  }

  onVideoChosen(event: Event, doc: DocName, blockId: string) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    input.value = '';

    if (file) {
      this.uploadVideo(doc, blockId, file);
    }
  }

  /** Images and videos dropped on a gallery are added after its files, in the order they were picked */
  onGalleryDrop(event: DragEvent, doc: DocName, blockId: string) {
    const files = [...(event.dataTransfer?.files ?? [])];

    this.dropTargetId.set(null);

    if (files.length) {
      event.preventDefault();
      this.addGalleryFiles(doc, blockId, files);
    }
  }

  onGalleryChosen(event: Event, doc: DocName, blockId: string) {
    const input = event.target as HTMLInputElement;
    const files = [...(input.files ?? [])];

    input.value = '';
    this.addGalleryFiles(doc, blockId, files);
  }

  /** Whether files are being uploaded to the gallery */
  galleryUploading(doc: DocName, blockId: string): boolean {
    const ref = this.shownDocs?.[doc];

    return (
      !!ref &&
      this.galleryUploads
        .uploading()
        .includes(this.galleryUploads.galleryKey(ref, blockId))
    );
  }

  /** What the gallery shows while files are uploaded to it, or why some were refused */
  galleryNote(
    doc: DocName,
    blockId: string,
  ): { text: string; role: 'status' | 'alert' } | null {
    const ref = this.shownDocs?.[doc];

    if (!ref) {
      return null;
    }

    if (this.galleryUploading(doc, blockId)) {
      return { text: 'Uploading…', role: 'status' };
    }

    const errors =
      this.galleryUploads.errors()[
        this.galleryUploads.galleryKey(ref, blockId)
      ];

    return errors?.length ? { text: errors.join('\n'), role: 'alert' } : null;
  }

  /** Opens the gallery's files in the gallery editor, over the canvas, with the given file selected */
  editGallery(block: BlockKey, selectedSrc?: string) {
    const ref = this.shownDocs?.[block.doc];

    if (ref) {
      this.galleryEditor.open(ref, block.id, selectedSrc);
    }
  }

  private addGalleryFiles(doc: DocName, blockId: string, files: File[]) {
    const ref = this.shownDocs?.[doc];

    if (ref) {
      this.galleryUploads.addFiles(ref, blockId, files);
    }
  }

  /**
   * Uploads an image file to the site's block media and gives it to the image block, as a change that can be undone.
   * The API checks the file, and says why it refused one.
   */
  private uploadImage(doc: DocName, blockId: string, file: File) {
    const ref = this.shownDocs?.[doc];

    if (!ref) {
      return;
    }

    this.uploadingIds.update((ids) => [...ids, blockId]);
    this.uploadErrors.update(({ [blockId]: _, ...others }) => others);

    this.fileUploadService
      .upload('blockMediaUpload', { site: ref.site, file })
      .pipe(
        finalize(() =>
          this.uploadingIds.update((ids) => ids.filter((id) => id !== blockId)),
        ),
      )
      .subscribe({
        next: (media: { src: string; width: number; height: number }) =>
          this.store.dispatch(new UpdateBlockAttrsAction(ref, blockId, media)),
        error: (error: HttpErrorResponse) =>
          this.uploadErrors.update((errors) => ({
            ...errors,
            [blockId]:
              error.error?.errors?.file?.[0] ??
              error.error?.message ??
              'The image could not be uploaded.',
          })),
      });
  }

  /** Whether a file is being uploaded to the video block */
  videoUploading(doc: DocName, blockId: string): boolean {
    const ref = this.shownDocs?.[doc];

    return !!ref && this.videoUploads.isUploading(ref, blockId);
  }

  /** Why the latest file of the video block was refused */
  videoError(doc: DocName, blockId: string): string {
    const ref = this.shownDocs?.[doc];

    return ref ? this.videoUploads.error(ref, blockId) : '';
  }

  private uploadVideo(doc: DocName, blockId: string, file: File) {
    const ref = this.shownDocs?.[doc];

    if (ref) {
      this.videoUploads.upload(ref, blockId, file);
    }
  }

  /**
   * A file dropped anywhere else in the canvas would make the browser leave the editor to show it
   */
  @HostListener('dragover', ['$event'])
  @HostListener('drop', ['$event'])
  onFileDragOutsideImage(event: DragEvent) {
    if (event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
    }
  }

  /**
   * Removes the block and the blocks it holds. Editing its text ends first, so the editor doesn't stay on it.
   */
  removeBlock(block: BlockKey) {
    const ref = this.shownDocs?.[block.doc];

    if (!ref) {
      return;
    }

    this.select(null);
    this.store.dispatch(new RemoveBlockAction(ref, block.id));
  }

  /**
   * Puts a copy of the block right after it, and selects the copy
   */
  duplicateBlock(block: BlockKey) {
    const ref = this.shownDocs?.[block.doc];

    if (!ref) {
      return;
    }

    // Random ids, so blocks made in different editor windows don't get the same id
    const copyId = nanoid();

    this.select(null);
    this.store.dispatch(new DuplicateBlockAction(ref, block.id, copyId));
    this.select({ doc: block.doc, id: copyId });
  }

  /**
   * Puts back the blocks as they were before the latest change to the header, the section or the footer. Text being
   * edited goes into the blocks first, so its edit is the change undone; the Undo button can be used while editing
   * for this. The selected block stays selected, unless the undone change added it.
   */
  undo() {
    const shown = this.shownDocs;

    if (shown) {
      this.keepingSelection(() =>
        this.store.dispatch(new UndoBlocksAction(Object.values(shown))),
      );
    }
  }

  redo() {
    const shown = this.shownDocs;

    if (shown) {
      this.keepingSelection(() =>
        this.store.dispatch(new RedoBlocksAction(Object.values(shown))),
      );
    }
  }

  /**
   * Makes a change to the shown blocks after the text being edited went into them, then selects the block selected
   * before, if it's still there
   */
  private keepingSelection(change: () => void) {
    const selected = this.selectedBlock();

    this.select(null);
    change();

    const ref = selected && this.shownDocs?.[selected.doc];
    const blocks =
      ref &&
      loadedBlockDoc(
        this.store.selectSnapshot(
          (state: { blocks: BlocksStateModel }) => state.blocks,
        ),
        ref,
      )?.blocks;

    if (selected && blocks && findBlock(blocks, selected.id)) {
      this.select(selected);
    }
  }

  /**
   * The canvas's keys, while no text is being edited and nothing outside the canvas has the focus, as a field of the
   * editor's settings: Backspace and Delete remove the selected block, Shift+Cmd/Ctrl+D duplicates it, Cmd/Ctrl+Z
   * undoes, Shift+Cmd/Ctrl+Z and Ctrl+Y redo. Undo and redo also work from the block inspector's controls that take
   * no text. While a gallery's files show over the canvas, only undo and redo work, so a key doesn't remove the
   * gallery under them.
   */
  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    const command = event.metaKey || event.ctrlKey;
    const selected = this.selectedBlock();
    const undoOrRedo = command && (key === 'z' || key === 'y');

    if (
      event.defaultPrevented ||
      event.altKey ||
      this.textEditing ||
      this.inserter() !== null ||
      (this.galleryEditor.edited() && !undoOrRedo) ||
      !(
        this.isCanvasKey(event) ||
        (undoOrRedo && this.isInspectorControlKey(event))
      )
    ) {
      return;
    }

    if (command && key === 'z') {
      event.preventDefault();

      if (event.shiftKey) {
        this.redo();
      } else {
        this.undo();
      }
    } else if (command && event.shiftKey && selected && key === 'd') {
      event.preventDefault();
      this.duplicateBlock(selected);
    } else if (command && !event.shiftKey && key === 'y') {
      event.preventDefault();
      this.redo();
    } else if (
      !command &&
      !event.shiftKey &&
      selected &&
      (key === 'backspace' || key === 'delete')
    ) {
      event.preventDefault();
      this.removeBlock(selected);
    }
  }

  /**
   * Escape closes the gallery's files over the canvas first, also from their buttons, keeping the gallery selected.
   * Else it closes a menu's open links, then leaves the text being edited, keeping its block selected, then clears
   * the selection.
   */
  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event) {
    if (event.defaultPrevented) {
      return;
    }

    if (
      this.galleryEditor.edited() &&
      (this.isCanvasKey(event) ||
        (event.target instanceof Element &&
          !!event.target.closest('berta-block-gallery-editor')))
    ) {
      this.galleryEditor.close();
      return;
    }

    if (!this.isCanvasKey(event)) {
      return;
    }

    if (this.openMenu()) {
      this.openMenu.set(null);
    } else if (this.textEditing) {
      this.stopTextEditing();
    } else {
      this.select(null);
    }
  }

  /**
   * A key pressed in the canvas or with nothing focused. A key in a field outside the canvas, as of the block
   * inspector, is the field's, even when the field lets go of the focus on it, as on Escape.
   */
  private isCanvasKey(event: Event): boolean {
    return (
      event.target === document.body || event.target === this.host.nativeElement
    );
  }

  /**
   * A key on a control of the block inspector that takes no text, as the button of a select, which keeps the focus
   * after a choice. Undo and redo of the blocks work there; in a text field they are the field's own.
   */
  private isInspectorControlKey(event: Event): boolean {
    const target = event.target;

    return (
      target instanceof HTMLElement &&
      !!target.closest('berta-block-inspector') &&
      !target.matches('input, textarea, select') &&
      !target.isContentEditable
    );
  }

  toggleMark(mark: BlockTextMark) {
    this.textEditing?.editor?.toggleMark(mark);
  }

  setTextType(event: Event) {
    const select = event.target as HTMLSelectElement;

    if (select.value) {
      this.textEditing?.editor?.setType(select.value as BlockTextType);
    }

    // The menu shows the type of the text, also when the text can't take the chosen one
    select.value = this.editingFormat().type ?? '';
  }

  toggleList(list: BlockTextList) {
    this.textEditing?.editor?.toggleList(list);
  }

  openLinkInput() {
    this.linkInput.set(this.editingFormat().link ?? '');
    this.linkNewWindow.set(this.editingFormat().linkNewWindow);
    afterNextRender(
      () => {
        this.linkField()?.nativeElement.focus();
        this.linkField()?.nativeElement.select();
      },
      { injector: this.injector },
    );
  }

  /**
   * Links the selected text, or the link at the caret, to the address; no address removes the link. An unsafe
   * address, as a javascript: one, leaves the field open.
   */
  applyLink(value: string, event?: Event) {
    // The key press would reach the text, which takes the focus back
    event?.preventDefault();
    const href = normalizeHref(value);

    if (value.trim() && !href) {
      return;
    }

    this.textEditing?.editor?.setLink(href, this.linkNewWindow());
    this.linkInput.set(null);
  }

  closeLinkInput(event: Event) {
    // Not the Escape that leaves the text
    event.preventDefault();
    this.linkInput.set(null);
    this.textEditing?.editor?.focus();
  }

  private startTextEditing(
    drag: CdkDrag,
    doc: DocName,
    caretAt?: { left: number; top: number },
  ) {
    const ref = this.shownDocs?.[doc];

    if (!ref) {
      return;
    }

    const block = drag.data as BlockView;
    const editing: TextEditing = {
      doc,
      ref,
      blockId: block.id,
      name: block.name,
      kind: TEXT_KINDS[block.name],
      element: textElement(drag.element.nativeElement),
      drag,
      editor: null,
      initialValue: '',
    };

    this.stopTextEditing();
    this.textEditing = editing;
    this.editingId.set(block.id);
    drag.disabled = true;

    createBlockTextEditor(editing.element, {
      kind: editing.kind,
      caretAt,
      onDone: () => this.stopTextEditing(),
      onFormatChange: (format) => this.editingFormat.set(format),
    }).then((editor) => {
      // Editing ended while ProseMirror was loading
      if (this.textEditing !== editing) {
        editor.destroy();

        return;
      }

      editing.editor = editor;
      editing.initialValue = editor.value();
    });
  }

  /**
   * Ends editing: the edited text goes into its document's blocks
   */
  private stopTextEditing() {
    const editing = this.textEditing;

    if (!editing) {
      return;
    }

    this.textEditing = null;
    this.editingId.set(null);
    this.editingFormat.set(NO_FORMAT);
    this.linkInput.set(null);
    editing.drag.disabled = false;

    if (!editing.editor) {
      return;
    }

    const value = editing.editor.value();

    editing.editor.destroy();

    // A site title's text is the site's heading, as Settings and the other templates have it
    if (value !== editing.initialValue && editing.name === 'site-title') {
      this.store.dispatch(
        new UpdateSiteSettingsAction('siteTexts', { siteHeading: value }),
      );
    } else if (value !== editing.initialValue) {
      this.store.dispatch(
        new UpdateBlockAttrsAction(editing.ref, editing.blockId, {
          text: value,
        }),
      );
      // The block's element shows the edited text already. Rendering it now lets the template know that text, so a
      // change back to the text it had, as an undo right after, updates the element.
      this.changeDetector.detectChanges();
    }
  }

  /**
   * The handle hands its press to the selected block, where CDK starts dragging it
   */
  startDrag(event: MouseEvent, selected: Selection) {
    if (event.button !== 0) {
      return;
    }

    // An edited block can't be dragged
    this.stopTextEditing();

    // No focus on the handle and no text selection
    event.preventDefault();

    const rect = selected.element.getBoundingClientRect();
    const inset = 2;

    this.dragOrigin = { x: event.clientX, y: event.clientY };
    this.dragOffset = {
      x:
        clamp(event.clientX, rect.left + inset, rect.right - inset) -
        event.clientX,
      y:
        clamp(event.clientY, rect.top + inset, rect.bottom - inset) -
        event.clientY,
    };

    selected.element.dispatchEvent(
      new MouseEvent('mousedown', {
        bubbles: true,
        composed: true,
        cancelable: true,
        view: window,
        // CDK takes a press without buttons or clicks for a screen reader's
        detail: 1,
        button: 0,
        buttons: 1,
        clientX: event.clientX,
        clientY: event.clientY,
        screenX: event.screenX,
        screenY: event.screenY,
      }),
    );
  }

  private updateSelection() {
    // The dragged block is out of the canvas until it's dropped
    if (this.dragging()) {
      return;
    }

    const selected = this.selectedBlock();
    const placed = selected
      ? this.shownBlocks[selected.doc].get(selected.id)
      : undefined;
    const element = selected ? this.blockElement(selected) : null;
    const scroll = this.scrollElement()?.nativeElement;

    if (!placed || !element || !scroll) {
      this.selection.set(null);

      return;
    }

    const drag = this.dragOf(element);
    const rect = element.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    const top = rect.top - scrollRect.top + scroll.scrollTop;
    const left = rect.left - scrollRect.left + scroll.scrollLeft;

    this.selection.set({
      doc: selected!.doc,
      id: placed.block.id,
      name: placed.block.name,
      label: blockLabel(placed.block, this.blockTypes()),
      element,
      parentId: placed.parentId,
      top,
      left,
      width: rect.width,
      height: rect.height,
      toolbarTop: toolbarTop(
        { top, bottom: top + rect.height },
        scroll.scrollTop + scroll.clientHeight,
      ),
      toolbarLeft: toolbarLeft(left),
      injector: drag ? this.toolbarInjector(drag) : this.injector,
    });
  }

  private blockElement({ doc, id }: BlockKey): HTMLElement | null {
    return (
      (
        this.host.nativeElement as HTMLElement
      ).shadowRoot?.querySelector<HTMLElement>(
        `[data-bb-doc="${doc}"] [data-bb-id="${CSS.escape(id)}"]`,
      ) ?? null
    );
  }

  /** The drag of a block's element */
  private dragOf(element: Element | null): CdkDrag<BlockView> | undefined {
    return element
      ? this.drags().find((each) => each.element.nativeElement === element)
      : undefined;
  }

  private toolbarInjector(drag: CdkDrag): Injector {
    let injector = this.toolbarInjectors.get(drag);

    if (!injector) {
      injector = Injector.create({
        providers: [{ provide: CDK_DRAG_PARENT, useValue: drag }],
        parent: this.injector,
      });
      this.toolbarInjectors.set(drag, injector);
    }

    return injector;
  }

  /**
   * The player of a video, trusted as toBlockVideo builds it from the video's id only. Each address is trusted once,
   * so the player isn't loaded again at every change detection.
   */
  videoSrc(src: string): SafeResourceUrl {
    let trusted = this.videoSrcs.get(src);

    if (!trusted) {
      trusted = this.sanitizer.bypassSecurityTrustResourceUrl(src);
      this.videoSrcs.set(src, trusted);
    }

    return trusted;
  }

  /**
   * The template's styles, as the site links them: style.css with the Berta version, so an update loads its new
   * styles, and the design settings, never from the cache
   */
  private getStyleUrls(
    site: string,
    template: string | undefined,
    version: string,
  ): SafeResourceUrl[] {
    if (!template) {
      return [];
    }

    const templateUrl = `/_templates/${encodeURIComponent(template)}`;
    const siteQuery = site ? `&site=${encodeURIComponent(site)}` : '';

    return [
      `${templateUrl}/style.css?${encodeURIComponent(version)}`,
      `${templateUrl}/style.css.php?${Date.now()}${siteQuery}`,
    ].map((url) => this.sanitizer.bypassSecurityTrustResourceUrl(url));
  }
}

/** The documents the canvas shows for a section or one of its subsections */
function shownDocRefs(
  site: string,
  shown: ShownSection,
): Record<DocName, BlockDocRef> {
  return {
    header: { site, area: 'header' },
    section: shown.subsection
      ? { site, section: shown.section, subsection: shown.subsection }
      : { site, section: shown.section },
    footer: { site, area: 'footer' },
  };
}

/** The document an element of the canvas is in */
function docNameOf(element: Element): DocName | null {
  const name = element.closest<HTMLElement>('[data-bb-doc]')?.dataset['bbDoc'];

  return DOC_NAMES.find((doc) => doc === name) ?? null;
}

function isSameBlock(a: BlockKey | null, b: BlockKey | null): boolean {
  return a === b || (!!a && !!b && a.doc === b.doc && a.id === b.id);
}

/** The blocks whose blocks are a list a block can be dragged to: columns and groups */
function listBlockIds(blocks: BlockView[]): string[] {
  return blocks.flatMap((block) => [
    ...(LIST_BLOCKS.includes(block.name) ? [block.id] : []),
    ...listBlockIds(block.children),
  ]);
}

function blockType(block: BlockView): string {
  return `core/${block.name}`;
}

/** The title of the block's type, as Site title, or Row for a group set to a row, as the inserter names it */
function blockLabel(block: BlockView, types: BlockTypesStateModel): string {
  if (block.isRow) {
    return 'Row';
  }

  return (
    types[`core/${block.name}`]?.title ??
    block.name.charAt(0).toUpperCase() + block.name.slice(1)
  );
}

function isSameSelection(a: Selection | null, b: Selection | null): boolean {
  return (
    a === b ||
    (!!a &&
      !!b &&
      (Object.keys(a) as (keyof Selection)[]).every((key) => a[key] === b[key]))
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * The element of a block that holds its text: the block element, or the element in it marked data-bb-text, as a
 * button's link
 */
function textElement(blockElement: HTMLElement): HTMLElement {
  return (
    blockElement.querySelector<HTMLElement>('[data-bb-text]') ?? blockElement
  );
}
