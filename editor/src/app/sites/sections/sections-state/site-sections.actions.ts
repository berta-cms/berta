import { SiteStateModel } from '../../sites-state/site-state.model';
import { SiteSectionStateModel } from '../sections-state/site-sections-state.model';

export class CreateSectionAction {
  static readonly type = 'SITE_SECTION:CREATE';
  constructor(public section?: SiteSectionStateModel) {}
}

export class AddSiteSectionAction {
  static readonly type = 'SITE_SECTION:ADD';
  constructor(public section: SiteSectionStateModel) {}
}

export class AddSiteSectionsAction {
  static readonly type = 'SITE_SECTIONS:ADD';
  constructor(public sections: SiteSectionStateModel[]) {}
}

export class UpdateSiteSectionAction {
  static readonly type = 'SITE_SECTION:UPDATE';
  constructor(
    public site: string,
    public order: number,
    public payload: { [k: string]: any },
  ) {}
}

export class UpdateSiteSectionFromSyncAction {
  static readonly type = 'SITE_SECTION:UPDATE:SYNC';
  constructor(
    public path: string,
    public payload: any,
  ) {}
}

export class UpdateSiteSectionByPathAction {
  static readonly type = 'SITE_SECTION:UPDATE_BY_PATH';
  constructor(
    public path: string,
    public payload: string,
  ) {}
}

export class UpdateSiteSectionBackgroundFromSyncAction {
  static readonly type = 'SITE_SECTION_BACKGROUND:UPDATE:SYNC';
  constructor(
    public site: string,
    public section: string,
    public files: string[],
  ) {}
}

export class OrderSiteSectionBackgroundAction {
  static readonly type = 'SITE_SECTION_BACKGROUND:ORDER';
  constructor(
    public site: string,
    public section: string,
    public files: string[],
  ) {}
}

export class DeleteSiteSectionBackgroundFileAction {
  static readonly type = 'SITE_SECTION_BACKGROUND:DELETE_FILE';
  constructor(
    public site: string,
    public section: string,
    public file: string,
  ) {}
}

export class AddSiteSectionBackgroundFileAction {
  static readonly type = 'SITE_SECTION_BACKGROUND:ADD_FILE';
  constructor(
    public site: string,
    public section: string,
    public file: File,
  ) {}
}

export class UpdateSectionBackgroundFileAction {
  static readonly type = 'SITE_SECTION_BACKGROUND:UPDATE_FILE';
  constructor(
    public path: string,
    public payload: string,
  ) {}
}

export class RenameSiteSectionAction {
  static readonly type = 'SITE_SECTION:RENAME';
  constructor(
    public section: SiteSectionStateModel,
    public order: number,
    public payload: { [k: string]: any },
  ) {}
}

export class RenameSiteSectionsSitenameAction {
  static readonly type = 'SITE_SECTIONS_SITENAME:RENAME';
  constructor(
    public site: SiteStateModel,
    public siteName: string,
  ) {}
}

export class SwapContentsSitesSectionsAction {
  static readonly type = 'SITE_SECTIONS:SWAP_SITE_CONTENTS';
  constructor(public payload: { siteSlugFrom: string; siteSlugTo: string }) {}
}

export class CloneSectionAction {
  static readonly type = 'SITE_SECTION:CLONE';
  constructor(public section: SiteSectionStateModel) {}
}

export class DeleteSiteSectionAction {
  static readonly type = 'SITE_SECTION:DELETE';
  constructor(public section: SiteSectionStateModel) {}
}

export class ReOrderSiteSectionsAction {
  static readonly type = 'SITE_SECTIONS:REORDER';
  constructor(
    public currentOrder: number,
    public payload: number,
  ) {}
}

export class DeleteSiteSectionsAction {
  static readonly type = 'SITE_SECTIONS:DELETE';
  constructor(public siteName: string) {}
}

/**
 * Replaces a site's sections with the given ones, fresh from the server.
 */
export class ReplaceSiteSectionsAction {
  static readonly type = 'SITE_SECTIONS:REPLACE';
  constructor(
    public siteName: string,
    public sections: SiteSectionStateModel[],
  ) {}
}

export class ResetSiteSectionsAction {
  static readonly type = 'SITE_SECTIONS:RESET';
}

export class InitSiteSectionsAction {
  static readonly type = 'SITE_SECTIONS:INIT';
  constructor(public payload: SiteSectionStateModel[]) {}
}

/** The field of a subsection a change sets: a text field, or whether it is published */
export type SubsectionField =
  'title' | 'seoTitle' | 'seoDescription' | 'published';

/**
 * Adds a published subsection after the section's others, with the title or untitled. The server names it after its
 * title, or "untitled".
 */
export class CreateSubsectionAction {
  static readonly type = 'SITE_SECTIONS:CREATE_SUBSECTION';
  constructor(
    public site: string,
    public section: string,
    public title: string | null = null,
  ) {}
}

/**
 * Changes a field of a subsection. A new title renames the subsection, and its blocks go with it.
 */
export class UpdateSubsectionAction {
  static readonly type = 'SITE_SECTIONS:UPDATE_SUBSECTION';
  constructor(
    public site: string,
    public section: string,
    public subsection: string,
    public field: SubsectionField,
    public value: string | boolean,
  ) {}
}

/**
 * Puts the section's subsections in the order of the given names, which are all of theirs
 */
export class OrderSubsectionsAction {
  static readonly type = 'SITE_SECTIONS:ORDER_SUBSECTIONS';
  constructor(
    public site: string,
    public section: string,
    public subsections: string[],
  ) {}
}

/**
 * Deletes a subsection with its blocks
 */
export class DeleteSubsectionAction {
  static readonly type = 'SITE_SECTIONS:DELETE_SUBSECTION';
  constructor(
    public site: string,
    public section: string,
    public subsection: string,
  ) {}
}
