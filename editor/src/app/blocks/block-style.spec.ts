import fixtures from './block-style.fixtures.json';
import {
  blockStyleClass,
  blockStylesCss,
  withBlockStyleOptions,
} from './block-style';
import { BlockTypesStateModel } from './block-types-state/block-types-state.model';
import { Block } from './section-blocks-state/section-blocks-state.model';

describe('blockStylesCss', () => {
  // The block types' selectors and layouts as the server's tests find them in the block definitions
  const types = Object.fromEntries(
    Object.entries(fixtures.types).map(([type, definition]) => [
      type,
      { name: type, title: type, attributes: {}, ...definition },
    ]),
  ) as BlockTypesStateModel;

  // The same cases as the site's (BlockRenderServiceTest), so the canvas shows the design options as the site
  for (const fixture of fixtures.cases) {
    it(`builds the site's style sheet: ${fixture.title}`, () => {
      expect(blockStylesCss(fixture.blocks as Block[], types)).toBe(
        fixture.css,
      );
    });
  }
});

describe('blockStyleClass', () => {
  it('names the rule of a block with a style the site shows', () => {
    expect(
      blockStyleClass({
        id: 'g1',
        type: 'core/group',
        style: { color: { text: 'accent' } },
      }),
    ).toBe('bb-s-g1');
    expect(
      blockStyleClass({
        id: 'g1',
        type: 'core/group',
        style: { color: { text: 'red' } },
      }),
    ).toBeNull();
    expect(blockStyleClass({ id: 'g1', type: 'core/group' })).toBeNull();
  });
});

describe('withBlockStyleOptions', () => {
  it('sets options, keeping the others', () => {
    expect(
      withBlockStyleOptions({ color: { text: 'accent' } }, [
        { option: ['spacing', 'padding', 'top'], value: 'l' },
        { option: ['spacing', 'padding', 'bottom'], value: 's' },
      ]),
    ).toEqual({
      color: { text: 'accent' },
      spacing: { padding: { top: 'l', bottom: 's' } },
    });
    expect(
      withBlockStyleOptions(undefined, [
        { option: ['color', 'background'], value: '#ffffff' },
      ]),
    ).toEqual({ color: { background: '#ffffff' } });
  });

  it('removes options set to null, and the parts left empty', () => {
    expect(
      withBlockStyleOptions(
        { color: { text: 'accent' }, spacing: { padding: { top: 'l' } } },
        [{ option: ['spacing', 'padding', 'top'], value: null }],
      ),
    ).toEqual({ color: { text: 'accent' } });
    expect(
      withBlockStyleOptions({ color: { text: 'accent' } }, [
        { option: ['color', 'text'], value: null },
      ]),
    ).toBeUndefined();
  });
});
