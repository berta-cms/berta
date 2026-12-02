export interface SectionTagsStateModel {
  [siteName: string]: {
    section: SectionTagsInterface[];
  };
}

export interface SectionTagsInterface {
  tag: SectionTag[];
  '@attributes': { [k: string]: string };
}

export interface SectionTag {
  '@value': string;
  '@attributes': { name: string; [k: string]: string };
  order: number;
}
