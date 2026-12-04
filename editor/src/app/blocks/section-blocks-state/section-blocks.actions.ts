export class LoadSectionBlocksAction {
  static readonly type = 'SECTION_BLOCKS:LOAD';
  constructor(
    public site: string,
    public section: string,
  ) {}
}
