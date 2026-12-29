import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  SecurityContext,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

import {
  BlockTextEditor,
  BlockTextFormat,
  BlockTextMark,
  NO_FORMAT,
  createBlockTextEditor,
  normalizeHref,
} from './block-text-editor';

/**
 * A caption field of the block inspector: paragraphs and line breaks with bold, italic and links, as the server
 * keeps a block's caption. The caption is given out when the field loses the focus to something outside it, and
 * when the field goes away, as when another file is selected, so what was typed goes to the file it was typed for.
 */
@Component({
  selector: 'berta-block-rich-text-input',
  template: `
    <div class="form-group">
      <label (click)="focus()">{{ label }}</label>
      <div class="block-rich-text" (focusout)="onFocusOut($event)">
        <div class="block-rich-text-toolbar">
          @if (linkInput() === null) {
            <!-- A press on these doesn't take the focus from the text -->
            <button
              type="button"
              title="Bold"
              aria-label="Bold"
              [class.active]="format().marks.includes('strong')"
              (mousedown)="$event.preventDefault()"
              (click)="toggleMark('strong')"
            >
              <b>B</b>
            </button>
            <button
              type="button"
              title="Italic"
              aria-label="Italic"
              [class.active]="format().marks.includes('em')"
              (mousedown)="$event.preventDefault()"
              (click)="toggleMark('em')"
            >
              <i>I</i>
            </button>
            <button
              type="button"
              title="Link"
              aria-label="Link"
              [class.active]="!!format().link"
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
          } @else {
            <!-- The address of the link: Enter applies it, Escape goes back to the text -->
            <input
              #linkField
              class="block-rich-text-link"
              type="text"
              placeholder="Paste or type a link"
              aria-label="Link address"
              [value]="linkInput()"
              (keydown.enter)="applyLink(linkField.value, $event)"
              (keydown.escape)="closeLinkInput($event)"
            />
            <!-- A press on these leaves the focus in the address field, so Enter still applies the link -->
            <button
              type="button"
              title="Open in a new window"
              aria-label="Open in a new window"
              [class.active]="linkNewWindow()"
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
              (mousedown)="$event.preventDefault()"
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
            @if (format().link) {
              <button
                type="button"
                title="Remove link"
                aria-label="Remove link"
                (mousedown)="$event.preventDefault()"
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
        </div>
        <div
          #text
          class="block-rich-text-text"
          [attr.data-placeholder]="placeholder"
          [attr.aria-label]="label"
        ></div>
      </div>
    </div>
  `,
})
export class BlockRichTextInputComponent implements AfterViewInit, OnDestroy {
  private sanitizer = inject(DomSanitizer);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  @Input() label = '';
  @Input() placeholder = '';
  /** The caption the field starts with; the field shows one caption, so a new one needs a new field */
  @Input() value = '';
  @Output() update = new EventEmitter<string>();

  readonly format = signal<BlockTextFormat>(NO_FORMAT);
  /** The address being typed for a link, while the field for it shows */
  readonly linkInput = signal<string | null>(null);
  readonly linkNewWindow = signal(false);

  private text = viewChild.required<ElementRef<HTMLElement>>('text');
  private linkField = viewChild<ElementRef<HTMLInputElement>>('linkField');
  private editor: BlockTextEditor | null = null;
  private destroyed = false;
  /** The caption as given out last */
  private saved = '';

  async ngAfterViewInit() {
    const element = this.text().nativeElement;

    this.saved = this.value;
    element.innerHTML =
      this.sanitizer.sanitize(SecurityContext.HTML, this.value) ?? '';

    const editor = await createBlockTextEditor(element, {
      kind: 'caption',
      focus: false,
      onDone: () => element.blur(),
      onFormatChange: (format) => this.format.set(format),
    });

    if (this.destroyed) {
      editor.destroy();
    } else {
      this.editor = editor;
    }
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.save();
    this.editor?.destroy();
  }

  focus() {
    this.editor?.focus();
  }

  /** The text, or the address field of a link, lost the focus to something outside the field */
  onFocusOut(event: FocusEvent) {
    if (!this.host.nativeElement.contains(event.relatedTarget as Node | null)) {
      this.linkInput.set(null);
      this.save();
    }
  }

  toggleMark(mark: BlockTextMark) {
    this.editor?.toggleMark(mark);
  }

  openLinkInput() {
    this.linkInput.set(this.format().link ?? '');
    this.linkNewWindow.set(this.format().linkNewWindow);
    setTimeout(() => {
      this.linkField()?.nativeElement.focus();
      this.linkField()?.nativeElement.select();
    });
  }

  /**
   * Links the selected text, or the link at the caret, to the address; no address removes the link. An unsafe
   * address, as a javascript: one, leaves the field open.
   */
  applyLink(value: string, event?: Event) {
    event?.preventDefault();
    const href = normalizeHref(value);

    if (value.trim() && !href) {
      return;
    }

    this.editor?.setLink(href, this.linkNewWindow());
    this.linkInput.set(null);
  }

  closeLinkInput(event: Event) {
    event.preventDefault();
    this.linkInput.set(null);
    this.editor?.focus();
  }

  private save() {
    const value = this.editor?.value();

    if (value !== undefined && value !== this.saved) {
      this.saved = value;
      this.update.emit(value);
    }
  }
}
