import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';

@Component({
  selector: 'berta-inline-text-input',
  template: `
    @if (!focus) {
      <span
        class="input-placeholder"
        [class.is-empty]="!value"
        (click)="onTextClick()"
        >{{ value || placeholder || '...' }}</span
      >
    }
    @if (focus) {
      <input
        bertaAutofocus
        [value]="value"
        [placeholder]="placeholder || ''"
        (focus)="onFocus()"
        (keydown)="updateField($event)"
        (blur)="onBlur($event)"
        type="text"
      />
    }
    @if (!focus) {
      <svg
        (click)="onFocus()"
        class="edit-icon"
        title="Edit"
        type="button"
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        version="1.1"
        viewBox="0 0 16 16"
      >
        <path
          class="icon"
          d="m3.8 14.6 1-1-2.5-2.5-1 1v1.1h1.4v1.4zm5.5-9.8q0-0.2-0.2-0.2-0.1 0-0.2 0.1l-5.7 5.7q-0.1 0.1-0.1 0.2 0 0.2 0.2 0.2 0.1 0 0.2-0.1l5.7-5.7q0.1-0.1 0.1-0.2zm-0.6-2 4.4 4.4-8.8 8.8h-4.4v-4.4zm7.2 1q0 0.6-0.4 1l-1.8 1.8-4.4-4.4 1.8-1.7q0.4-0.4 1-0.4 0.6 0 1 0.4l2.5 2.5q0.4 0.4 0.4 1z"
          stroke-width="0"
        />
      </svg>
    }
  `,
  styles: [
    `
      :host {
        display: flex;
        align-items: center;
      }

      :host.clickable-text .input-placeholder {
        cursor: pointer;
      }

      .input-placeholder.is-empty {
        opacity: 0.5;
      }
    `,
  ],
  standalone: false,
})
export class InlineTextInputComponent implements OnInit {
  @Input() value!: string;
  @Input() placeholder!: string;
  @Output() update = new EventEmitter();
  @Output() inputFocus = new EventEmitter();
  @Output() textClick = new EventEmitter();
  focus = false;

  private lastValue!: string;

  ngOnInit() {
    // Cache the value, so we don't update if nothing changes
    this.lastValue = this.value;
  }

  onTextClick() {
    this.textClick.emit(true);
  }

  startEditing() {
    this.onFocus();
  }

  onFocus() {
    this.focus = true;
    setTimeout(() => {
      this.inputFocus.emit(true);
    });
  }

  onBlur($event: FocusEvent) {
    this.focus = false;

    // Waiting for possible click on app overlay
    setTimeout(() => {
      this.inputFocus.emit(false);
    });

    this.updateField($event);
  }

  updateField($event: KeyboardEvent | FocusEvent) {
    const target = $event.target as HTMLInputElement;

    if (
      $event instanceof KeyboardEvent &&
      ($event.key === 'Escape' || $event.keyCode === 27)
    ) {
      target.value = this.lastValue;
      target.blur();
      return;
    }

    if (target.value === this.lastValue) {
      return;
    }

    if (
      $event instanceof KeyboardEvent &&
      !($event.key === 'Enter' || $event.keyCode === 13)
    ) {
      return;
    }

    this.lastValue = target.value;
    target.disabled = true;

    this.update.emit(target.value);
  }
}
