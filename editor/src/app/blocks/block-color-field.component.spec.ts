import { TestBed } from '@angular/core/testing';
import { ColorPickerDirective } from 'ngx-color-picker';

import { BlockColorFieldComponent } from './block-color-field.component';

describe('BlockColorFieldComponent', () => {
  function create(value: string | null = null) {
    TestBed.configureTestingModule({
      declarations: [BlockColorFieldComponent],
      imports: [ColorPickerDirective],
    });

    const fixture = TestBed.createComponent(BlockColorFieldComponent);
    const changes: (string | null)[] = [];
    const previews: (string | null)[] = [];

    fixture.componentRef.setInput('label', 'Background color');
    fixture.componentRef.setInput('palette', [
      { name: 'accent', title: 'Accent', value: '#aa4618' },
    ]);
    fixture.componentRef.setInput('value', value);
    fixture.componentInstance.change.subscribe((color) => changes.push(color));
    fixture.componentInstance.preview.subscribe((color) =>
      previews.push(color),
    );
    fixture.detectChanges();

    const field = fixture.componentInstance;

    field.picking.set(true);

    return { fixture, field, changes, previews };
  }

  it('shows the colours being picked, and makes the one chosen with OK the block colour', () => {
    const { field, changes, previews } = create('#1f5eff');

    // The colour the picker opens with
    field.show('#1f5effff');
    field.show('#ff0000ff');
    field.show('#ff000080');
    field.choose(field.opaque('#ff000080'));

    expect(previews).toEqual(['#ff0000', '#ff000080', null]);
    expect(changes).toEqual(['#ff000080']);
    expect(field.picking()).toBeFalse();
  });

  it('gives a chosen opaque colour as #rrggbb', () => {
    const { field, changes } = create();

    field.show('#1f5effff');
    field.choose(field.opaque('#1f5effff'));

    expect(changes).toEqual(['#1f5eff']);
  });

  it('leaves the block colour as it was when the picker is cancelled, or the field goes', () => {
    const cancelled = create();

    cancelled.field.show('#ff0000ff');
    cancelled.field.closePicker();

    expect(cancelled.previews).toEqual(['#ff0000', null]);
    expect(cancelled.changes).toEqual([]);

    TestBed.resetTestingModule();

    const removed = create();

    removed.field.show('#ff0000ff');
    removed.fixture.destroy();

    expect(removed.previews).toEqual(['#ff0000', null]);
    expect(removed.changes).toEqual([]);
  });

  it('closes the picker when a colour of the design is chosen, and the block shows that colour', () => {
    const { fixture, field, changes, previews } = create();

    field.show('#ff0000ff');
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[aria-label="Accent"]')!
      .click();

    expect(changes).toEqual(['accent']);
    expect(previews).toEqual(['#ff0000', null]);
    expect(field.picking()).toBeFalse();
  });
});
