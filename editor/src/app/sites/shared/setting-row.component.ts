import { Component, Input, Output, EventEmitter } from '@angular/core';

import { SettingChildModel } from '../../shared/interfaces';
import { PopupService } from '../../../app/popup/popup.service';
import { SettingUpdate } from './setting.component';

@Component({
  selector: 'berta-setting-row',
  template: `
    <div class="setting">
      <div class="input-row">
        @for (inputField of inputFields; track inputField) {
          <berta-setting
            [class.bt-auto-width]="inputField.config.format === 'icon-readonly'"
            [setting]="inputField.setting"
            [config]="inputField.config"
            (update)="updateField($event)"
          ></berta-setting>
        }
        <button type="button" class="button" (click)="deleteRow($event)">
          Delete
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
    `,
  ],
  standalone: false,
})
export class SettingRowComponent {
  @Input('inputFields') inputFields!: SettingChildModel[];

  @Output() update = new EventEmitter<SettingUpdate>();
  @Output() delete = new EventEmitter();

  constructor(private popupService: PopupService) {}

  updateField(event: SettingUpdate) {
    this.update.emit(event);
  }

  deleteRow(event: MouseEvent) {
    this.popupService.showPopup({
      type: 'warn',
      content: 'Are you sure you want to delete?',
      showOverlay: true,
      actions: [
        {
          type: 'primary',
          label: 'OK',
          callback: (popupService) => {
            (event.target as HTMLButtonElement).disabled = true;
            this.delete.emit();
            popupService.closePopup();
          },
        },
        {
          label: 'Cancel',
        },
      ],
    });
  }
}
