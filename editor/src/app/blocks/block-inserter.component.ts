import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import {
  INSERTABLE_BLOCK_CATEGORIES,
  InsertableBlock,
  InsertableBlockName,
  insertableBlocks,
} from './new-block';

/**
 * The blocks that can be added at a place, by category, and a field to search them. The search field has the focus
 * when it opens: Enter adds the first block found, and the arrow keys move between the blocks.
 */
@Component({
  selector: 'berta-block-inserter',
  standalone: false,
  template: `
    <div
      class="block-inserter"
      role="dialog"
      aria-label="Add block"
      (keydown)="onKeydown($event)"
    >
      <input
        #search
        type="search"
        class="block-inserter-search"
        placeholder="Search blocks"
        aria-label="Search blocks"
        autocomplete="off"
        [value]="query()"
        (input)="query.set(search.value)"
      />
      @if (found(); as found) {
        @if (found.length) {
          <div class="block-inserter-blocks">
            @for (block of found; track block.name) {
              <ng-container
                *ngTemplateOutlet="choice; context: { $implicit: block }"
              ></ng-container>
            }
          </div>
        } @else {
          <p class="block-inserter-none">No blocks found.</p>
        }
      } @else {
        @for (group of groups(); track group.category) {
          <h4 class="block-inserter-category">{{ group.title }}</h4>
          <div class="block-inserter-blocks">
            @for (block of group.blocks; track block.name) {
              <ng-container
                *ngTemplateOutlet="choice; context: { $implicit: block }"
              ></ng-container>
            }
          </div>
        }
      }
    </div>

    <ng-template #choice let-block>
      <button
        type="button"
        class="block-inserter-block"
        (click)="choose.emit(block.name)"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path [attr.d]="block.icon" />
        </svg>
        {{ block.title }}
      </button>
    </ng-template>
  `,
  styles: [
    `
      .block-inserter {
        box-sizing: border-box;
        width: 272px;
        max-height: 420px;
        overflow-y: auto;
        padding: 8px;
        border: 1px solid #333;
        border-radius: 4px;
        background-color: #fff;
        color: #333;
        font:
          13px/1.2 AvenirNext,
          Helvetica,
          Arial,
          sans-serif;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
      }

      .block-inserter-search {
        box-sizing: border-box;
        width: 100%;
        height: 32px;
        margin: 0 0 4px;
        padding: 0 8px;
        border: 1px solid #ccc;
        border-radius: 4px;
        font: inherit;
      }

      .block-inserter-search:focus {
        border-color: #0c4dff;
        outline: 1px solid #0c4dff;
      }

      .block-inserter-category {
        margin: 10px 4px 4px;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #777;
      }

      .block-inserter-blocks {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 2px;
        padding-top: 4px;
      }

      .block-inserter-block {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 10px 4px;
        border: 0;
        border-radius: 4px;
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
      }

      .block-inserter-block:hover {
        background-color: #f0f0f0;
        color: #0c4dff;
      }

      .block-inserter-block:focus-visible {
        outline: 2px solid #0c4dff;
        outline-offset: -2px;
      }

      .block-inserter-block svg {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.5;
        stroke-linejoin: round;
      }

      .block-inserter-none {
        margin: 12px 4px 8px;
        color: #777;
      }
    `,
  ],
})
export class BlockInserterComponent {
  /** Whether the place is in a column, where blocks that go only at the top of a section aren't offered */
  readonly inColumn = input(false);
  readonly choose = output<InsertableBlockName>();

  readonly query = signal('');
  private search = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** The blocks found, or null while nothing is searched for */
  readonly found = computed((): InsertableBlock[] | null =>
    this.query().trim()
      ? insertableBlocks(this.inColumn(), this.query())
      : null,
  );
  readonly groups = computed(() => {
    const blocks = insertableBlocks(this.inColumn());

    return INSERTABLE_BLOCK_CATEGORIES.map((group) => ({
      ...group,
      blocks: blocks.filter((block) => block.category === group.category),
    })).filter((group) => group.blocks.length);
  });

  constructor() {
    afterNextRender(() => this.search().nativeElement.focus());
  }

  onKeydown(event: KeyboardEvent) {
    const field = this.search().nativeElement;
    const choices = [
      ...this.host.querySelectorAll<HTMLElement>('.block-inserter-block'),
    ];
    const current = choices.indexOf(event.target as HTMLElement);

    if (event.target === field) {
      if (event.key === 'Enter' && this.found()?.length) {
        event.preventDefault();
        this.choose.emit(this.found()![0].name);
      } else if (event.key === 'ArrowDown' && choices.length) {
        event.preventDefault();
        choices[0].focus();
      }
      return;
    }

    if (current < 0) {
      return;
    }

    const next = nextChoice(choices, current, event.key);

    if (next !== undefined) {
      event.preventDefault();
      (next ?? field).focus();
    }
  }
}

/**
 * The block an arrow key moves to from a block: the one before or after it, or the nearest one in the row above or
 * below. Null is the search field, above the first row; undefined is no move.
 */
function nextChoice(
  choices: HTMLElement[],
  current: number,
  key: string,
): HTMLElement | null | undefined {
  if (key === 'ArrowLeft') {
    return choices[current - 1];
  }
  if (key === 'ArrowRight') {
    return choices[current + 1];
  }
  if (key !== 'ArrowUp' && key !== 'ArrowDown') {
    return undefined;
  }

  const rects = choices.map((choice) => choice.getBoundingClientRect());
  const from = rects[current];
  const below = key === 'ArrowDown';
  const rowTops = rects
    .map((rect) => rect.top)
    .filter((top) => (below ? top > from.top : top < from.top));

  if (!rowTops.length) {
    return below ? undefined : null;
  }

  const rowTop = below ? Math.min(...rowTops) : Math.max(...rowTops);
  const middle = (rect: DOMRect) => rect.left + rect.width / 2;
  let nearest = -1;

  rects.forEach((rect, index) => {
    if (
      rect.top === rowTop &&
      (nearest < 0 ||
        Math.abs(middle(rect) - middle(from)) <
          Math.abs(middle(rects[nearest]) - middle(from)))
    ) {
      nearest = index;
    }
  });

  return choices[nearest];
}
