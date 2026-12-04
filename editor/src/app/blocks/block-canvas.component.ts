import {
  CDK_DRAG_PARENT,
  CDK_DROP_LIST,
  CdkDrag,
  CdkDragDrop,
  CdkDropList,
} from '@angular/cdk/drag-drop';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  StaticProvider,
  ViewEncapsulation,
  inject,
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
 * Shows the current section of a blocks template site, in place of the preview iframe. The canvas is a shadow root
 * that loads the template's own styles, so the section looks as on the site and the editor's styles don't reach it.
 * Its markup is the markup of the site's Twig templates.
 *
 * Blocks are dragged within the section and its columns. The blocks of a list come from a template declared outside
 * the list, so the list, and the block that holds it, are handed to them through the outlet's injector.
 */
@Component({
  selector: 'berta-block-canvas',
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    @if (canvas$ | async; as canvas) {
      @for (styleUrl of canvas.styleUrls; track $index) {
        <link rel="stylesheet" [href]="styleUrl" />
      }
      <div class="bb-canvas-scroll" cdkScrollable>
        <div class="bb-site" #site (click)="preventNavigation($event)">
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
      </div>
    }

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
                  [cdkDragData]="block.id"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h1>
              }
              @case (3) {
                <h3
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block.id"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h3>
              }
              @case (4) {
                <h4
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block.id"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h4>
              }
              @case (5) {
                <h5
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block.id"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h5>
              }
              @case (6) {
                <h6
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block.id"
                  [cdkDragPreviewContainer]="site"
                >
                  {{ block.text }}
                </h6>
              }
              @default {
                <h2
                  [class]="block.classes"
                  cdkDrag
                  [cdkDragData]="block.id"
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
              [cdkDragData]="block.id"
              [cdkDragPreviewContainer]="site"
            ></p>
          }
          @case ('image') {
            @if (block.image; as image) {
              <figure
                [class]="block.classes"
                cdkDrag
                [cdkDragData]="block.id"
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
              [cdkDragData]="block.id"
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
        display: block;
        flex-grow: 1;
        width: 100%;
        height: 100%;
      }

      .bb-canvas-scroll {
        height: 100%;
        overflow: auto;
      }

      /* The site fills the window; in the editor it fills the canvas */
      .bb-site {
        min-height: 100%;
      }

      /* Pressing a block and moving starts a drag, not a text selection */
      .cdk-drag {
        cursor: grab;
        user-select: none;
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
  private pointer = { x: 0, y: 0 };
  private dragStarting = false;

  /** The parent of the section's top-level blocks */
  readonly sectionParentId: string | null = null;

  canvas$!: Observable<CanvasView | null>;

  ngOnInit() {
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
      this.listAt(this.pointer.x, this.pointer.y) === listElement
    );
  };

  /**
   * CDK asks the lists right after a drag starts, in the same task
   */
  onDragStarting() {
    this.dragStarting = true;
    queueMicrotask(() => (this.dragStarting = false));
  }

  /**
   * The list under a point. Over a block that holds lists but outside them, as in the gap between columns, there
   * is none: the block being dragged stays where it is until it reaches one of the lists.
   */
  private listAt(x: number, y: number): Element | null {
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
    event: CdkDragDrop<string | null, string | null, string>,
    canvas: CanvasView,
  ) {
    const blockId = event.item.data;
    // The blocks of the list the block was dropped in, as they were before the drag
    const siblingIds = event.container
      .getSortedItems()
      .map((item) => item.data as string)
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
   * Links in blocks don't leave the editor
   */
  preventNavigation(event: MouseEvent) {
    if ((event.target as Element).closest('a')) {
      event.preventDefault();
    }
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
