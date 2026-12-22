import { canHold } from './block-rules';
import { BlockTypesStateModel } from './block-types-state/block-types-state.model';

describe('canHold', () => {
  const type = (name: string, more = {}) => ({
    name,
    title: name,
    attributes: {},
    ...more,
  });
  const types: BlockTypesStateModel = {
    'core/heading': type('core/heading'),
    'core/group': type('core/group', { allowedBlocks: ['core/heading'] }),
    'core/columns': type('core/columns', { allowedBlocks: ['core/column'] }),
    'core/column': type('core/column', {
      parent: ['core/columns'],
      allowedBlocks: ['core/heading', 'core/group'],
    }),
  };

  it('puts at the top of a section the blocks that name no parent', () => {
    expect(canHold(types, null, 'core/heading')).toBeTrue();
    expect(canHold(types, null, 'core/group')).toBeTrue();
    expect(canHold(types, null, 'core/column')).toBeFalse();
  });

  it('puts in a block the blocks it allows, which name it as a parent if they name any', () => {
    expect(canHold(types, 'core/group', 'core/heading')).toBeTrue();
    expect(canHold(types, 'core/column', 'core/group')).toBeTrue();
    expect(canHold(types, 'core/columns', 'core/column')).toBeTrue();
    expect(canHold(types, 'core/group', 'core/group')).toBeFalse();
    expect(canHold(types, 'core/group', 'core/columns')).toBeFalse();
    expect(canHold(types, 'core/heading', 'core/heading')).toBeFalse();
  });

  it('puts nowhere a block of an unknown type', () => {
    expect(canHold(types, null, 'core/table')).toBeFalse();
    expect(canHold(types, 'core/table', 'core/heading')).toBeFalse();
  });
});
