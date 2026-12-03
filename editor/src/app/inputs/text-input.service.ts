import { BehaviorSubject, Subject } from 'rxjs';
import { Injectable } from '@angular/core';

/**
 * This service is meant to manage input in text elements. And should be injected only in component directly so that
 * each component has it's own instance.
 */
@Injectable()
export class TextInputService {
  private lastValue: string | null | undefined = null;
  private hideIcon = false;
  private isLongInput = false;

  public value = new Subject<string>();
  public focus = new BehaviorSubject<boolean>(false);
  public showIcon = new BehaviorSubject<boolean>(true);

  initValue(
    value: string | undefined,
    { hideIcon, isLongInput }: { hideIcon?: boolean; isLongInput?: boolean },
  ) {
    this.lastValue = value;
    this.hideIcon = !!hideIcon;
    this.isLongInput = !!isLongInput;

    if (!value && !this.hideIcon) {
      this.showIcon.next(true);
    } else {
      this.showIcon.next(false);
    }
  }

  getLastValue() {
    return this.lastValue;
  }

  onComponentFocused() {
    this.focus.next(true);
    if (!this.hideIcon) {
      this.showIcon.next(false);
    }
  }

  onComponentBlurred(event: FocusEvent) {
    this.focus.next(false);
    if (!(event.target as HTMLInputElement).value && !this.hideIcon) {
      this.showIcon.next(true);
    }
    this.updateField(event);
  }

  updateField(event: KeyboardEvent | FocusEvent): void {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;

    if (
      event instanceof KeyboardEvent &&
      (event.key === 'Escape' || event.keyCode === 27)
    ) {
      target.value = this.lastValue ?? '';
      target.blur();
      return;
    }

    if (
      event instanceof KeyboardEvent &&
      target.tagName !== 'TEXTAREA' &&
      (event.key === 'ArrowDown' ||
        event.keyCode === 40 ||
        event.key === 'ArrowUp' ||
        event.keyCode === 38)
    ) {
      const integerUnits = ['px', '%', 'pt'];
      const decimalUnits = ['em', 'rem', 'vw', 'vh'];

      const unitRegex = /[a-z%]+/g;
      const digitRegex = /-?[0-9]\d*(\.\d+)?/g;

      const found = target.value.match(unitRegex);
      const digit = target.value.match(digitRegex);

      if (digit !== null && digit.length <= 1) {
        let value = Number(digit.shift());
        const unit = found === null ? null : found.shift();
        let i = 0;

        if (found === null || integerUnits.includes(unit!)) {
          i = 1;
        } else if (decimalUnits.includes(unit!)) {
          i = 0.1;
        }

        if (event.ctrlKey === true || event.metaKey === true) {
          i = i * 10;
        }

        if (event.key === 'ArrowDown' || event.keyCode === 40) {
          value = Math.round((value - i) * 10) / 10;
        }

        if (event.key === 'ArrowUp' || event.keyCode === 38) {
          value = Math.round((value + i) * 10) / 10;
        }
        target.value = String(value) + (unit ?? '');
        return;
      }
    }

    if (target.value === this.lastValue) {
      return;
    }

    if (
      event instanceof KeyboardEvent &&
      ((this.isLongInput && !event.ctrlKey) ||
        !(event.key === 'Enter' || event.keyCode === 13))
    ) {
      return;
    }

    this.lastValue = target.value;
    if (event instanceof KeyboardEvent) {
      target.blur();
    }
    this.value.next(target.value);
  }
}
