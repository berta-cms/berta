import {
  Component,
  DestroyRef,
  OnInit,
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
import { LoadSectionBlocksAction } from './section-blocks-state/section-blocks.actions';
import { BlockView, toBlockViews } from './block-view';

interface CanvasView {
  styleUrls: SafeResourceUrl[];
  blocks: BlockView[];
}

/**
 * Shows the current section of a blocks template site, in place of the preview iframe. The canvas is a shadow root
 * that loads the template's own styles, so the section looks as on the site and the editor's styles don't reach it.
 * Its markup is the markup of the site's Twig templates.
 */
@Component({
  selector: 'berta-block-canvas',
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    @if (canvas$ | async; as canvas) {
      @for (styleUrl of canvas.styleUrls; track $index) {
        <link rel="stylesheet" [href]="styleUrl" />
      }
      <div class="bb-site">
        <main class="bb-section">
          <ng-container
            *ngTemplateOutlet="blockList; context: { $implicit: canvas.blocks }"
          ></ng-container>
        </main>
      </div>
    }

    <ng-template #blockList let-blocks>
      @for (block of blocks; track block.id) {
        @switch (block.name) {
          @case ('heading') {
            @switch (block.level) {
              @case (1) {
                <h1 [class]="block.classes">{{ block.text }}</h1>
              }
              @case (3) {
                <h3 [class]="block.classes">{{ block.text }}</h3>
              }
              @case (4) {
                <h4 [class]="block.classes">{{ block.text }}</h4>
              }
              @case (5) {
                <h5 [class]="block.classes">{{ block.text }}</h5>
              }
              @case (6) {
                <h6 [class]="block.classes">{{ block.text }}</h6>
              }
              @default {
                <h2 [class]="block.classes">{{ block.text }}</h2>
              }
            }
          }
          @case ('paragraph') {
            <p [class]="block.classes" [innerHTML]="block.text"></p>
          }
          @case ('image') {
            @if (block.image; as image) {
              <figure [class]="block.classes">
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
            <div [class]="block.classes">
              <ng-container
                *ngTemplateOutlet="
                  blockList;
                  context: { $implicit: block.children }
                "
              ></ng-container>
            </div>
          }
          @case ('column') {
            <div [class]="block.classes">
              <ng-container
                *ngTemplateOutlet="
                  blockList;
                  context: { $implicit: block.children }
                "
              ></ng-container>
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
        overflow: auto;
      }

      /* The site fills the window; in the editor it fills the canvas */
      :host .bb-site {
        min-height: 100%;
      }
    `,
  ],
  standalone: false,
})
export class BlockCanvasComponent implements OnInit {
  private store = inject(Store);
  private sanitizer = inject(DomSanitizer);
  private destroyRef = inject(DestroyRef);

  canvas$!: Observable<CanvasView | null>;

  ngOnInit() {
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

        return {
          styleUrls,
          blocks: toBlockViews(blocks.blocks, currentSite.mediaUrl),
        };
      }),
    );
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
