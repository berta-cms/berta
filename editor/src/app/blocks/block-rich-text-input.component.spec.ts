import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BlockRichTextInputComponent } from './block-rich-text-input.component';

describe('BlockRichTextInputComponent', () => {
  let fixture: ComponentFixture<BlockRichTextInputComponent>;
  let updates: string[];

  const text = () =>
    fixture.nativeElement.querySelector('.block-rich-text-text') as HTMLElement;

  /** Shows the field with the caption, once Tiptap has taken over its text */
  async function show(value: string) {
    fixture = TestBed.createComponent(BlockRichTextInputComponent);
    fixture.componentRef.setInput('label', 'Caption for a.jpg');
    fixture.componentRef.setInput('placeholder', 'Enter item caption here...');
    fixture.componentRef.setInput('value', value);
    updates = [];
    fixture.componentInstance.update.subscribe((value) => updates.push(value));
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();

    for (let tries = 0; !text().classList.contains('ProseMirror'); tries++) {
      if (tries > 100) {
        throw new Error('The caption editor did not start');
      }

      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    fixture.detectChanges();
  }

  /** Types at the end of the caption, once the editor has the focus, which it takes in the next frame */
  async function type(value: string) {
    const editor = (text() as HTMLElement & { editor: { commands: any } })
      .editor;

    editor.commands.focus('end');
    editor.commands.insertContent(value);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }

  afterEach(() => {
    fixture.destroy();
    fixture.nativeElement.remove();
  });

  it('shows the caption, and what to type while it is empty', async () => {
    await show('<p><strong>Acorn</strong> in autumn</p>');

    expect(text().innerHTML).toContain('<strong>Acorn</strong> in autumn');
    expect(text().getAttribute('aria-label')).toBe('Caption for a.jpg');
    expect(text().classList).not.toContain('bb-empty');
    fixture.destroy();

    await show('');
    expect(text().classList).toContain('bb-empty');
    expect(text().dataset['placeholder']).toBe('Enter item caption here...');
  });

  it('gives out the caption when the focus leaves the field, and only when it changed', async () => {
    await show('<p>Acorn</p>');
    const outside = document.createElement('button');

    document.body.appendChild(outside);
    await type(' in autumn');
    outside.focus();
    expect(updates).toEqual(['<p>Acorn in autumn</p>']);

    text().focus();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    outside.focus();
    expect(updates).toEqual(['<p>Acorn in autumn</p>']);
    outside.remove();
  });

  it("keeps the caption while the focus moves to the link's address field", async () => {
    await show('<p>Acorn</p>');

    await type('!');
    fixture.componentInstance.openLinkInput();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));

    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('.block-rich-text-link'),
    );
    expect(updates).toEqual([]);
  });

  it('gives out what was typed when it goes away, as when another file is selected', async () => {
    await show('<p>Acorn</p>');

    await type(' shell');
    fixture.destroy();

    expect(updates).toEqual(['<p>Acorn shell</p>']);
  });

  it('keeps only what a caption holds: paragraphs, line breaks, bold, italic and links', async () => {
    await show(
      '<h2>Acorn</h2><ul><li>Oak</li></ul><p><u>Autumn</u> <em>2026</em><br>by <a href="/about/">me</a></p>',
    );

    await type('.');
    fixture.destroy();

    expect(updates).toEqual([
      '<p>Acorn</p><p>Oak</p><p>Autumn <em>2026</em><br>by <a href="/about/">me</a>.</p>',
    ]);
  });

  it('links the selection to a safe address, in a new window if asked, and refuses others', async () => {
    await show('<p>Acorn</p>');
    const component = fixture.componentInstance;
    const editor = (text() as HTMLElement & { editor: { commands: any } })
      .editor;

    editor.commands.selectAll();
    component.openLinkInput();
    component.applyLink('javascript:alert(1)');
    expect(component.linkInput()).toBe('');

    component.linkNewWindow.set(true);
    component.applyLink('berta.me');
    expect(component.linkInput()).toBeNull();
    fixture.destroy();

    expect(updates).toEqual([
      '<p><a target="_blank" rel="noopener" href="https://berta.me">Acorn</a></p>',
    ]);
  });
});
