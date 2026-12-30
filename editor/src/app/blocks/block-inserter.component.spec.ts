import { TestBed } from '@angular/core/testing';

import { BlockInserterComponent } from './block-inserter.component';
import { InsertableBlockName } from './new-block';

describe('BlockInserterComponent', () => {
  function create(allows: (type: string) => boolean = () => true) {
    TestBed.configureTestingModule({ declarations: [BlockInserterComponent] });

    const fixture = TestBed.createComponent(BlockInserterComponent);
    const chosen: InsertableBlockName[] = [];

    fixture.componentRef.setInput('allows', allows);
    fixture.componentInstance.choose.subscribe((name) => chosen.push(name));
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const search = element.querySelector('input')!;
    const texts = (selector: string) =>
      [...element.querySelectorAll(selector)].map((each) =>
        each.textContent!.trim(),
      );
    const type = (value: string) => {
      search.value = value;
      search.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const press = (target: HTMLElement, key: string) =>
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );

    return { element, search, chosen, texts, type, press };
  }

  it('offers the blocks the place allows by category', () => {
    const top = create();

    expect(top.texts('.block-inserter-category')).toEqual([
      'Text',
      'Media',
      'Design',
      'Site',
    ]);
    expect(top.texts('.block-inserter-block')).toContain('Columns');

    TestBed.resetTestingModule();

    const inColumn = create((type) => type !== 'core/columns');

    expect(inColumn.texts('.block-inserter-block')).not.toContain('Columns');
    expect(inColumn.texts('.block-inserter-block')).toContain('Group');

    TestBed.resetTestingModule();

    expect(
      create((type) => type === 'core/heading').texts(
        '.block-inserter-category',
      ),
    ).toEqual(['Text']);
  });

  it('shows the blocks found without categories, and says when none are', () => {
    const inserter = create();

    inserter.type('youtube');
    expect(inserter.texts('.block-inserter-category')).toEqual([]);
    expect(inserter.texts('.block-inserter-block')).toEqual(['Video']);

    inserter.type('carousel');
    expect(inserter.texts('.block-inserter-block')).toEqual([]);
    expect(inserter.texts('.block-inserter-none')).toEqual([
      'No blocks found.',
    ]);
  });

  it('adds the first block found on Enter, and a block clicked', () => {
    const inserter = create();

    inserter.press(inserter.search, 'Enter');
    expect(inserter.chosen).toEqual([]);

    inserter.type('s');
    inserter.press(inserter.search, 'Enter');
    inserter.element
      .querySelector<HTMLElement>('.block-inserter-block')!
      .click();

    expect(inserter.chosen).toEqual(['separator', 'separator']);
  });

  it('moves the focus from the search field to the blocks and between them with the arrow keys', () => {
    const inserter = create();
    document.body.appendChild(inserter.element);
    const blocks = [
      ...inserter.element.querySelectorAll<HTMLElement>(
        '.block-inserter-block',
      ),
    ];

    inserter.press(inserter.search, 'ArrowDown');
    expect(document.activeElement).toBe(blocks[0]);

    inserter.press(blocks[0], 'ArrowRight');
    expect(document.activeElement).toBe(blocks[1]);

    inserter.press(blocks[1], 'ArrowUp');
    expect(document.activeElement).toBe(inserter.search);

    inserter.element.remove();
  });
});
