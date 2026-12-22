import { Component, NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';

import { SettingComponent, SettingUpdate } from './setting.component';

@Component({
  template: `
    @if (shown) {
      <berta-setting
        [setting]="{ slug: 'caption', value: '' }"
        [config]="{ title: 'Caption', format: 'text' }"
        (update)="updates.push($event)"
      ></berta-setting>
    }
  `,
  standalone: false,
})
class HostComponent {
  shown = true;
  updates: SettingUpdate[] = [];
}

describe('SettingComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [HostComponent, SettingComponent],
      // The setting's inputs aren't needed to send its updates
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: Store, useValue: { dispatch: () => {} } }],
    });
  });

  it('sends an update made just before it goes away', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const setting = fixture.debugElement.children[0]
      .componentInstance as SettingComponent;

    setting.updateComponentField('caption', 'Coral reef');
    fixture.componentInstance.shown = false;
    fixture.detectChanges();

    expect(fixture.componentInstance.updates).toEqual([
      { field: 'caption', value: 'Coral reef' },
    ]);
  });
});
