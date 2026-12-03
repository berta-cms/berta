import { tap } from 'rxjs/operators';
import {
  afterNextRender,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { TextInputService } from './text-input.service';

@Component({
  selector: 'berta-long-text-input',
  template: ` <div
    class="form-group"
    [class.bt-focus]="textInputService.focus | async"
    [class.bt-disabled]="disabled"
  >
    <label>
      {{ label }} <span [innerHTML]="disabledReason"></span>
      <textarea
        #textarea
        (focus)="onFocus()"
        (keydown)="onKeyDown($event)"
        (blur)="onBlur($event)"
        rows="3"
        >{{ value }}</textarea>
    </label>
  </div>`,
  styles: [
    `
      :host label {
        display: block;
      }
    `,
  ],
  /* Provide text input service here, so each component has its own service */
  providers: [TextInputService],
  standalone: false,
})
export class LongTextInputComponent implements OnInit {
  @Input() label?: string;
  @Input() name?: string;
  @Input() title?: string;
  @Input() type?: string;
  @Input() placeholder?: string;
  @Input() disabled?: boolean;
  @Input() disabledReason?: string;
  @Input() enabledOnUpdate?: boolean;
  /** Focuses the textarea once it's shown */
  @Input() autofocus?: boolean;
  @Input() value: string | undefined;
  @Output() update = new EventEmitter<string>();
  @Output() inputFocus = new EventEmitter<boolean>();
  @ViewChild('textarea') textarea!: ElementRef<HTMLTextAreaElement>;

  constructor(public textInputService: TextInputService) {
    afterNextRender(() => {
      if (this.autofocus) {
        this.textarea.nativeElement.focus();
      }
    });
  }

  ngOnInit() {
    this.textInputService.initValue(this.value, { isLongInput: true });
    this.textInputService.value
      .pipe(
        tap(() => {
          if (!this.enabledOnUpdate) {
            this.disabled = true;
          }
        }),
      )
      .subscribe((value) => this.update.emit(value));
  }

  onFocus() {
    this.textInputService.onComponentFocused();
    this.inputFocus.emit(true);
  }

  onBlur(event: FocusEvent) {
    this.textInputService.onComponentBlurred(event);
    this.inputFocus.emit(false);
  }

  onKeyDown(event: KeyboardEvent) {
    this.textInputService.updateField(event);
  }
}
