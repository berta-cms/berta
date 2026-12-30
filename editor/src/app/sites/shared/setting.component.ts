import { Subject } from 'rxjs';
import { bufferTime } from 'rxjs/operators';
import {
  Component,
  OnInit,
  OnDestroy,
  Input,
  Output,
  EventEmitter,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Store } from '@ngxs/store';
import { SettingModel, SettingConfigModel } from '../../shared/interfaces';
import { UpdateInputFocus } from '../../app-state/app.actions';

/**
 * A setting's new value; file and image settings give the chosen file
 */
export interface SettingUpdate {
  field: string;
  value: SettingModel['value'] | File;
}

@Component({
  selector: 'berta-setting',
  template: `
    @switch (config.format) {
      @case ('text') {
        <berta-text-input
          [label]="config.title"
          [tip]="config.tip"
          [placeholder]="config.placeholder"
          [value]="textValue"
          [disabled]="disabled"
          [disabledReason]="disabledReason"
          [allowBlank]="config.allow_blank"
          [validation]="config.validation"
          [cssUnitsRequired]="config.css_units"
          [enabledOnUpdate]="config.enabledOnUpdate"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateComponentField(setting.slug, $event)"
        ></berta-text-input>
      }
      @case ('url') {
        <berta-url-input
          [label]="config.title"
          [placeholder]="config.placeholder"
          [value]="textValue"
          [allowBlank]="config.allow_blank"
          [enabledOnUpdate]="config.enabledOnUpdate"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateComponentField(setting.slug, $event)"
        ></berta-url-input>
      }
      @case ('color') {
        <berta-color-input
          [label]="config.title"
          [value]="textValue"
          [enabledOnUpdate]="config.enabledOnUpdate"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateComponentField(setting.slug, $event)"
        ></berta-color-input>
      }
      @case ('icon') {
        <berta-file-input
          [label]="config.title"
          [property]="setting.slug"
          [accept]="'image/png'"
          [value]="textValue"
          [disabled]="disabled"
          [error]="error"
          (update)="updateComponentField(setting.slug, $event)"
        ></berta-file-input>
      }
      @case ('icon-readonly') {
        <berta-icon-readonly [value]="textValue"></berta-icon-readonly>
      }
      @case ('route') {
        <berta-route-button
          [label]="config.title"
          [route]="textValue"
        ></berta-route-button>
      }
      @case ('action') {
        <berta-action-button
          [label]="config.title"
          [action]="actionName"
          (emitAction)="runAction($event)"
        ></berta-action-button>
      }
      @case ('image') {
        <berta-file-input
          [label]="config.title"
          [property]="setting.slug"
          [accept]="'image/*'"
          [value]="textValue"
          [disabled]="disabled"
          [disableRemove]="config.disableRemove"
          [error]="error"
          (update)="updateComponentField(setting.slug, $event)"
        ></berta-file-input>
      }
      @case ('longtext') {
        <berta-long-text-input
          [label]="config.title"
          [placeholder]="config.placeholder"
          [value]="textValue"
          [disabled]="disabled"
          [disabledReason]="disabledReason"
          [enabledOnUpdate]="config.enabledOnUpdate"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateComponentField(setting.slug, $event)"
        ></berta-long-text-input>
      }
      @case ('richtext') {
        <berta-rich-text-input
          [label]="config.title"
          [placeholder]="config.placeholder"
          [value]="textValue"
          [disabled]="disabled"
          [disabledReason]="disabledReason"
          [enabledOnUpdate]="config.enabledOnUpdate"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateComponentField(setting.slug, $event)"
        ></berta-rich-text-input>
      }
      @case ('select') {
        <berta-select-input
          [label]="config.title"
          [tip]="config.tip"
          [value]="setting.value"
          [values]="config.values"
          (inputFocus)="updateComponentFocus($event)"
          [enabledOnUpdate]="config.enabledOnUpdate"
          (update)="updateComponentField(setting.slug, $event)"
        >
        </berta-select-input>
      }
      @case ('fontselect') {
        <berta-select-input
          [label]="config.title"
          [value]="setting.value"
          [values]="config.values"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateComponentField(setting.slug, $event)"
        >
        </berta-select-input>
      }
      @case ('toggle') {
        <berta-toggle-input
          [label]="config.title"
          [value]="setting.value"
          [values]="config.values"
          [enabledOnUpdate]="config.enabledOnUpdate"
          (update)="updateComponentField(setting.slug, $event)"
        >
        </berta-toggle-input>
      }
      @default {
        <h4>{{ config.title }}</h4>
      }
    }

    @if (description) {
      <p [innerHTML]="description" class="setting-description"></p>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      label {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
    `,
  ],
  standalone: false,
})
export class SettingComponent implements OnInit, OnDestroy {
  @Input('setting') setting!: SettingModel;
  @Input('config') config!: SettingConfigModel;
  @Input() disabled?: boolean;
  @Input() disabledReason?: string;
  @Input() error?: string;
  @Output('update') update = new EventEmitter<SettingUpdate>();
  @Output('emitAction') emitAction = new EventEmitter<{ action: string }>();

  description?: SafeHtml;

  /**
   * Array values only occur on settings with children, which are rendered as
   * setting rows; the formats rendered here hold string values.
   */
  get textValue(): string {
    return this.setting.value as string;
  }

  get actionName(): string {
    return this.config.default as string;
  }

  private syncEvents$ = new Subject<[string, any]>();

  constructor(
    private store: Store,
    private sanitizer: DomSanitizer,
  ) {}

  ngOnInit() {
    if (this.config.description) {
      this.description = this.sanitizer.bypassSecurityTrustHtml(
        this.config.description,
      );
    }

    /* Make events execute synchoruniosly so we don't get Change after Change error */
    this.syncEvents$.pipe(bufferTime(200)).subscribe((events) => {
      for (const [name, val] of events) {
        switch (name) {
          case 'focus':
            this.store.dispatch(val);
            break;

          case 'update':
            this.update.emit(val);
            break;

          case 'emitAction':
            this.emitAction.emit(val);
            break;
        }
      }
    });
  }

  /**
   * Sends the events still held back, as a value typed into a field that goes away on blur, before the listeners of
   * this setting's outputs are removed
   */
  ngOnDestroy() {
    this.syncEvents$.complete();
  }

  updateComponentFocus(isFocused: boolean) {
    this.syncEvents$.next(['focus', new UpdateInputFocus(isFocused)]);
  }

  updateComponentField(field: string, value: SettingUpdate['value']) {
    this.syncEvents$.next(['update', { field, value }]);
  }

  runAction(event: { action: string }) {
    this.syncEvents$.next(['emitAction', { action: event.action }]);
  }
}
