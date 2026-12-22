import { BlockTypesStateModel } from './block-types-state/block-types-state.model';

/**
 * Whether a block of a type can be in a block of another type, or at the top of a section (parent type null), as the
 * server checks it: the parent allows the type, and the type, if it names its parents, names this one.
 */
export function canHold(
  types: BlockTypesStateModel,
  parentType: string | null,
  type: string,
): boolean {
  const definition = types[type];

  if (!definition) {
    return false;
  }
  if (parentType === null) {
    return !definition.parent;
  }

  return (
    (types[parentType]?.allowedBlocks ?? []).includes(type) &&
    (!definition.parent || definition.parent.includes(parentType))
  );
}
