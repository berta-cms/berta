import {
  Component,
  OnDestroy,
  computed,
  input,
  output,
  signal,
} from '@angular/core';

/** A colour of the site's design, as the Colors design settings have it */
export interface BlockPaletteColor {
  /** As the block's style names it, as accent */
  name: string;
  title: string;
  /** The colour it is now, to show */
  value: string;
}

let nextId = 0;

/**
 * A colour of a block: one of the site's design, which follows a change of the design, or a colour of its own,
 * picked in the picker that the custom colour opens under the colours. The block shows the colour being picked right
 * away; OK makes it the block's colour, and Cancel, or closing the picker another way, leaves the block as it was.
 * Clear leaves the block the colour it has from the design.
 */
@Component({
  selector: 'berta-block-color-field',
  standalone: false,
  template: `
    <div class="block-color-field">
      <span class="block-color-label" [id]="labelId">{{ label() }}</span>
      <div
        class="block-color-choices"
        role="group"
        [attr.aria-labelledby]="labelId"
      >
        @for (color of palette(); track color.name) {
          <button
            type="button"
            class="block-color-swatch"
            [style.background-color]="color.value"
            [title]="color.title"
            [attr.aria-label]="color.title"
            [attr.aria-pressed]="value() === color.name"
            (click)="choose(color.name)"
          ></button>
        }
        <button
          type="button"
          class="block-color-swatch block-color-custom"
          [class.is-set]="shownCustom()"
          [style.--block-color]="shownCustom()"
          title="Custom color"
          aria-label="Custom color"
          [attr.aria-pressed]="!!custom()"
          [attr.aria-expanded]="picking()"
          (click)="picking() ? closePicker() : picking.set(true)"
        ></button>
        @if (value()) {
          <button
            type="button"
            class="block-color-clear"
            (click)="choose(null)"
          >
            Clear
          </button>
        }
      </div>
      @if (picking()) {
        <div
          class="block-color-picker"
          [colorPicker]="pickerStart()"
          cpDialogDisplay="inline"
          [cpToggle]="true"
          cpOutputFormat="hex"
          cpAlphaChannel="always"
          [cpOKButton]="true"
          cpOKButtonClass="button"
          [cpCancelButton]="true"
          cpCancelButtonClass="button secondary"
          (colorPickerChange)="show($event)"
          (colorPickerSelect)="choose(opaque($event))"
          (colorPickerCancel)="closePicker()"
        ></div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .block-color-label {
        display: block;
        margin-bottom: 0.5em;
      }

      .block-color-choices {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }

      .block-color-swatch {
        width: 24px;
        height: 24px;
        padding: 0;
        border: 1px solid rgb(0 0 0 / 20%);
        border-radius: 50%;
        cursor: pointer;
      }

      .block-color-swatch[aria-pressed='true'] {
        outline: 2px solid #0c4dff;
        outline-offset: 2px;
      }

      /* A see-through colour shows over squares */
      .block-color-custom.is-set {
        background:
          linear-gradient(var(--block-color), var(--block-color)),
          repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 8px 8px;
      }

      .block-color-custom:not(.is-set) {
        background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);
      }

      .block-color-picker {
        margin-top: 0.75em;
      }

      .block-color-clear {
        margin-left: auto;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-decoration: underline;
        cursor: pointer;
      }
    `,
  ],
})
export class BlockColorFieldComponent implements OnDestroy {
  readonly label = input.required<string>();
  readonly palette = input.required<BlockPaletteColor[]>();
  /** A palette colour's name, a colour as #rrggbb or, when not opaque, #rrggbbaa, or null for none */
  readonly value = input<string | null>(null);
  /** The new colour, or null to clear it */
  readonly change = output<string | null>();
  /** The colour being picked, for the block to show before it's chosen, or null when the block shows its own again */
  readonly preview = output<string | null>();

  readonly labelId = `block-color-label-${nextId++}`;
  /** Whether the picker of a colour of the block's own is open */
  readonly picking = signal(false);
  /** The block's colour of its own, if it has one */
  readonly custom = computed(() => {
    const value = this.value();

    return value?.startsWith('#') ? value : null;
  });
  /** The colour being picked, once it differs from the one the picker opened with */
  readonly previewed = signal<string | null>(null);
  readonly shownCustom = computed(() => this.previewed() ?? this.custom());
  readonly pickerStart = computed(() => this.custom() ?? '#ffffff');

  /** Keeps an opaque colour as #rrggbb: the picker gives each colour its opacity */
  opaque(color: string): string {
    return color.replace(/^(#[0-9a-f]{6})ff$/i, '$1');
  }

  /** Shows a colour of the picker on the block. The picker gives the colour it opens with too, which changes nothing. */
  show(color: string) {
    const shown = this.opaque(color);

    if (
      this.previewed() === null &&
      shown === this.opaque(this.pickerStart())
    ) {
      return;
    }

    this.previewed.set(shown);
    this.preview.emit(shown);
  }

  choose(color: string | null) {
    this.change.emit(color);
    this.closePicker();
  }

  /** Closes the picker, and the block shows its own colour again */
  closePicker() {
    this.picking.set(false);

    if (this.previewed() !== null) {
      this.previewed.set(null);
      this.preview.emit(null);
    }
  }

  /** The field goes, as when another block is selected: the colour being picked goes with it */
  ngOnDestroy() {
    this.closePicker();
  }
}
