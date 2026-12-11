import { BlockTypesStateModel } from './block-types-state.model';

export class InitBlockTypesAction {
  static readonly type = 'BLOCK_TYPES:INIT';
  constructor(public blockTypes: BlockTypesStateModel) {}
}
