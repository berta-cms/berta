import {
  CDK_DRAG_PARENT,
  CDK_DROP_LIST,
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
  Point,
} from '@angular/cdk/drag-drop';
import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  OnInit,
  StaticProvider,
  ViewEncapsulation,
  afterEveryRender,
  effect,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Store } from '@ngxs/store';
import { Observable, combineLatest } from 'rxjs';
import { distinctUntilChanged, filter, map } from 'rxjs/operators';

import { AppState } from '../app-state/app.state';
import { SitesState } from '../sites/sites-state/sites.state';
import { SiteSectionsState } from '../sites/sections/sections-state/site-sections.state';
import { SiteSettingsState } from '../sites/settings/site-settings.state';
import { SectionBlocksStateModel } from './section-blocks-state/section-blocks-state.model';
import {
  LoadSectionBlocksAction,
  MoveSectionBlockAction,
} from './section-blocks-state/section-blocks.actions';
import { BlockView, toBlockViews } from './block-view';

interface CanvasView {
  site: string;
  section: string;
  styleUrls: SafeResourceUrl[];
  blocks: BlockView[];
  /** The ids of the block lists a block can be dragged to: the section and its columns */
  listIds: string[];
}

/**
 * The selected block, and where its frame and toolbar go in the canvas
 */
interface Selection {
  id: string;
  label: string;
  element: HTMLElement;
  /** The block that holds the selected block, if it can be selected */
  parentId: string | null;
  top: number;
  left: number;
  width: number;
  height: number;
  toolbarTop: number;
  /** Gives the toolbar's drag preview to the selected block */
  injector: Injector;
}

const TOOLBAR_HEIGHT = 36;
/** How far the pointer moves before the dragged block follows it exactly, not the block's own place */
const HANDLE_OFFSET_FADE = 80;
const TOOLBAR_GAP = 6;

/**
 * Shows the current section of a blocks template site, in place of the preview iframe. The canvas is a shadow root
 * that loads the template's own styles, so the section looks as on the site and the editor's styles don't reach it.
 * Its markup is the markup of the site's Twig templates.
 *
 * Blocks are dragged within the section and its columns. The blocks of a list come from a template declared outside
 * the list, so the list, and the block that holds it, are handed to them through the outlet's injector.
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
      <div class="bb-canvas-scroll" cdkScrollable #scroll>
        <div class="bb-site" #site (click)="onSiteClick($event)">
          <main
            class="bb-section"
            cdkDropList
            #sectionList="cdkDropList"
            [id]="listId(sectionParentId)"
            [cdkDropListData]="sectionParentId"
            [cdkDropListConnectedTo]="canvas.listIds"
            [cdkDropListEnterPredicate]="isInnermostList"
            (cdkDropListDropped)="onDrop($event, canvas)"
          >
            <ng-container
              *ngTemplateOutlet="
                blockList;
                context: { $implicit: canvas.blocks, canvas, site };
                injector: listInjector(sectionList)
              "
            ></ng-container>
          </main>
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
      </div>
    }

    <ng-template #toolbar let-selected>
      <div
        class="bb-toolbar"
        role="toolbar"
        [attr.aria-label]="selected.label"
        [class.bb-hidden]="dragging()"
        [style.top.px]="selected.toolbarTop"
        [style.left.px]="selected.left"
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
        @if (selected.parentId; as parentId) {
          <button
            type="button"
            title="Select parent block"
            aria-label="Select parent block"
            (click)="select(parentId)"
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
      </div>
      <!-- A dragged block shows as its name: a tall block would cover the place it goes to -->
      <ng-template cdkDragPreview>
        <div class="bb-drag-chip">{{ selected.label }}</div>
      </ng-template>
    </ng-template>

    <!-- Each block element is itself the draggable element, so no wrapper comes between it and the block styles -->
    <ng-template #blockList let-blocks let-canvas="canvas" let-site="site">
      @for (block of blocks; track block.id) {
        @switch (block.name) {
          @case ('heading') {
            @switch (block.level) {
              @case (1) {
                <h1
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h1>
              }
              @case (3) {
                <h3
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h3>
              }
              @case (4) {
                <h4
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h4>
              }
              @case (5) {
                <h5
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h5>
              }
              @case (6) {
                <h6
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h6>
              }
              @default {
                <h2
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h2>
              }
            }
          }
          @case ('paragraph') {
            <p
              [class]="block.classes"
              [innerHTML]="block.text"
              cdkDrag
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            ></p>
          }
          @case ('image') {
            @if (block.image; as image) {
              <figure
                [class]="block.classes"
                cdkDrag
                [cdkDragData]="block"
                [cdkDragPreviewContainer]="site"
              >
                <img
                  [src]="image.src"
                  [alt]="image.alt"
                  [attr.width]="image.width"
                  [attr.height]="image.height"
                  loading="lazy"
                />
                @if (image.caption) {
                  <figcaption>{{ image.caption }}</figcaption>
                }
              </figure>
            }
          }
          @case ('columns') {
            <div
              [class]="block.classes"
              cdkDrag
              #columnsDrag="cdkDrag"
              [cdkDragData]="block"
              [cdkDragPreviewContainer]="site"
            >
              @for (column of block.children; track column.id) {
                @if (column.name === 'column') {
                  <div
                    [class]="column.classes"
                    cdkDropList
                    #columnList="cdkDropList"
                    [id]="listId(column.id)"
                    [cdkDropListData]="column.id"
                    [cdkDropListConnectedTo]="canvas.listIds"
                    [cdkDropListEnterPredicate]="isInnermostList"
                    (cdkDropListDropped)="onDrop($event, canvas)"
                  >
                    <ng-container
                      *ngTemplateOutlet="
                        blockList;
                        context: { $implicit: column.children, canvas, site };
                        injector: listInjector(columnList, columnsDrag)
                      "
                    ></ng-container>
                  </div>
                }
              }
            </div>
          }
        }
      }
    </ng-template>
  `,
  styles: [
    `
      :host {
        position: relative;
        display: block;
        flex-grow: 1;
        width: 100%;
        height: 100%;
      }

      /* The canvas scrolls its site, filling the space the editor gives it, without growing with the site */
      .bb-canvas-scroll {
        position: absolute;
        inset: 0;
        overflow: auto;
      }

      /* The site fills the window; in the editor it fills the canvas */
      .bb-site {
        min-height: 100%;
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

      .bb-toolbar button {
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

      .bb-toolbar button:hover {
        background-color: #e6e6e6;
      }

      .bb-toolbar button.bb-toolbar-handle {
        cursor: grab;
      }

      .bb-toolbar-handle svg {
        fill: currentColor;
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

      /* An empty column keeps room to drop a block into it */
      .bb-column:empty {
        min-height: 4rem;
        outline: 1px dashed rgb(128 128 128 / 50%);
      }
    `,
  ],
  standalone: false,
})
export class BlockCanvasComponent implements OnInit {
  private store = inject(Store);
  private sanitizer = inject(DomSanitizer);
  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private host = inject(ElementRef<HTMLElement>);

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

  /** The parent of the section's top-level blocks */
  readonly sectionParentId: string | null = null;

  canvas$!: Observable<CanvasView | null>;

  readonly selectedId = signal<string | null>(null);
  readonly selection = signal<Selection | null>(null, {
    equal: isSameSelection,
  });
  readonly dragging = signal(false);

  constructor() {
    // The frame and toolbar follow the selected block when the blocks change or move…
    afterEveryRender({ read: () => this.updateSelection() });

    // …and when the canvas or the site changes size, as when images load
    effect((onCleanup) => {
      const scroll = this.scrollElement()?.nativeElement;
      const site = this.siteElement()?.nativeElement;

      if (!scroll || !site) {
        return;
      }

      const observer = new ResizeObserver(() => this.updateSelection());

      observer.observe(scroll);
      observer.observe(site);
      onCleanup(() => observer.disconnect());
    });
  }

  ngOnInit() {
    // Only the toolbar's handle starts a drag: a press on a block itself doesn't reach CDK
    const shadowRoot = this.host.nativeElement.shadowRoot as ShadowRoot;
    const stopBlockPress = (event: Event) => {
      const target = event.composedPath()[0];

      if (
        event.isTrusted &&
        target instanceof Element &&
        target.closest('.bb-site')
      ) {
        event.stopPropagation();
      }
    };

    shadowRoot.addEventListener('mousedown', stopBlockPress, true);
    shadowRoot.addEventListener('touchstart', stopBlockPress, true);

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

    combineLatest([site$, section$])
      .pipe(
        filter(([, section]) => !!section),
        distinctUntilChanged(
          ([siteA, sectionA], [siteB, sectionB]) =>
            siteA === siteB && sectionA === sectionB,
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(([site, section]) => {
        this.selectedId.set(null);
        this.store.dispatch(new LoadSectionBlocksAction(site, section));
      });

    const styleUrls$ = combineLatest([
      site$,
      this.store.select(SiteSettingsState.getCurrentSiteTemplate),
    ]).pipe(
      distinctUntilChanged(
        ([siteA, templateA], [siteB, templateB]) =>
          siteA === siteB && templateA === templateB,
      ),
      map(([site, template]) => this.getStyleUrls(site, template)),
    );

    this.canvas$ = combineLatest([
      site$,
      section$,
      this.store.select(SitesState.getCurrentSite),
      this.store.select(
        (state: { sectionBlocks: SectionBlocksStateModel }) =>
          state.sectionBlocks,
      ),
      styleUrls$,
    ]).pipe(
      map(([site, section, currentSite, sectionBlocks, styleUrls]) => {
        const blocks = section && sectionBlocks[site]?.[section];

        if (!blocks || !currentSite) {
          return null;
        }

        const views = toBlockViews(blocks.blocks, currentSite.mediaUrl);

        return {
          site,
          section,
          styleUrls,
          blocks: views,
          listIds: [null, ...columnIds(views)].map((id) => this.listId(id)),
        };
      }),
    );
  }

  listId(parentId: string | null): string {
    return `bb-list-${parentId ?? 'section'}`;
  }

  /**
   * The injector of the blocks in a list: they belong to the list and, inside columns, to the dragged columns block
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
   * The lists that take a dragged block. A list inside the dragged block takes nothing.
   *
   * CDK asks every list when the drag starts, and lists that refuse then are left out until the drop. After that, a
   * block goes into the innermost list under the pointer: CDK offers it to every list whose area holds the pointer,
   * and the section's area holds its columns too.
   */
  isInnermostList = (drag: CdkDrag, list: CdkDropList): boolean => {
    const listElement = list.element.nativeElement;

    if (drag.element.nativeElement.contains(listElement)) {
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
    this.dragging.set(true);
    this.dragStarting = true;
    queueMicrotask(() => (this.dragStarting = false));
  }

  onDragEnded() {
    this.dragOffset = { x: 0, y: 0 };
    this.dragging.set(false);
  }

  /**
   * The list under a point. Over a block that holds lists but outside them, as in the gap between columns, there
   * is none: the block being dragged stays where it is until it reaches one of the lists.
   */
  private listAt({ x, y }: Point): Element | null {
    const shadowRoot = this.host.nativeElement.shadowRoot as ShadowRoot;
    let element = shadowRoot.elementFromPoint(x, y);

    // The placeholder is a copy of the dragged block: lists inside it are no lists
    element =
      element?.closest('.cdk-drag-placeholder')?.parentElement ?? element;

    while (element && !element.classList.contains('cdk-drop-list')) {
      if (
        element.classList.contains('cdk-drag') &&
        element.querySelector('.cdk-drop-list')
      ) {
        return null;
      }

      element = element.parentElement;
    }

    return element;
  }

  onDrop(
    event: CdkDragDrop<string | null, string | null, BlockView>,
    canvas: CanvasView,
  ) {
    const blockId = event.item.data.id;
    // The blocks of the list the block was dropped in, as they were before the drag
    const siblingIds = event.container
      .getSortedItems()
      .map((item) => (item.data as BlockView).id)
      .filter((id) => id !== blockId);

    this.store.dispatch(
      new MoveSectionBlockAction(
        canvas.site,
        canvas.section,
        blockId,
        event.container.data,
        siblingIds[event.currentIndex] ?? null,
      ),
    );
  }

  /**
   * A click selects the block under it, or nothing outside the blocks. Links in blocks don't leave the editor.
   */
  onSiteClick(event: MouseEvent) {
    const target = event.target as Element;

    if (target.closest('a')) {
      event.preventDefault();
    }

    const blockElement = target.closest('.cdk-drag');

    this.selectedId.set(
      this.drags().find((drag) => drag.element.nativeElement === blockElement)
        ?.data.id ?? null,
    );
  }

  select(id: string) {
    this.selectedId.set(id);
  }

  @HostListener('document:keydown.escape')
  deselect() {
    this.selectedId.set(null);
  }

  /**
   * The handle hands its press to the selected block, where CDK starts dragging it
   */
  startDrag(event: MouseEvent, selected: Selection) {
    if (event.button !== 0) {
      return;
    }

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

    const id = this.selectedId();
    const drags = this.drags();
    const drag = id ? drags.find((each) => each.data.id === id) : undefined;
    const scroll = this.scrollElement()?.nativeElement;

    if (!drag || !scroll) {
      this.selection.set(null);

      return;
    }

    const element = drag.element.nativeElement as HTMLElement;
    const rect = element.getBoundingClientRect();
    const scrollRect = scroll.getBoundingClientRect();
    const top = rect.top - scrollRect.top + scroll.scrollTop;
    const parentElement = element.parentElement?.closest('.cdk-drag');
    const toolbarTop = top - TOOLBAR_HEIGHT - TOOLBAR_GAP;

    this.selection.set({
      id: drag.data.id,
      label: blockLabel(drag.data),
      element,
      parentId:
        drags.find((each) => each.element.nativeElement === parentElement)?.data
          .id ?? null,
      top,
      left: rect.left - scrollRect.left + scroll.scrollLeft,
      width: rect.width,
      height: rect.height,
      // Over the block, or inside its top when there is no room above
      toolbarTop: toolbarTop >= 0 ? toolbarTop : top + TOOLBAR_GAP,
      injector: this.toolbarInjector(drag),
    });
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
   * The template's styles, and the site's design settings as CSS custom properties. The design is read fresh each
   * time the site or template changes, past the browser's cache.
   */
  private getStyleUrls(
    site: string,
    template: string | undefined,
  ): SafeResourceUrl[] {
    if (!template) {
      return [];
    }

    const templateUrl = `/_templates/${encodeURIComponent(template)}`;
    const siteQuery = site ? `&site=${encodeURIComponent(site)}` : '';

    return [
      `${templateUrl}/style.css`,
      `${templateUrl}/style.css.php?${Date.now()}${siteQuery}`,
    ].map((url) => this.sanitizer.bypassSecurityTrustResourceUrl(url));
  }
}

function columnIds(blocks: BlockView[]): string[] {
  return blocks.flatMap((block) => [
    ...(block.name === 'column' ? [block.id] : []),
    ...columnIds(block.children),
  ]);
}

function blockLabel(block: BlockView): string {
  return block.name.charAt(0).toUpperCase() + block.name.slice(1);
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
