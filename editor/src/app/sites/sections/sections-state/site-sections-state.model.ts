export interface SiteSectionStateModel {
  name: string;
  order: number;
  title: string;
  site_name: string;
  link?: string;
  target?: string;
  seoTitle?: string;
  seoDescription?: string;
  /** The subsections of a section of the blocks template, in their order */
  subsections?: { subsection: SiteSubsectionModel[] };
  backgroundVideoEmbed?: string;
  positionXY?: string;
  mediafolder?: string;
  marked_items_imageselect?: string;
  marked_items_count?: string;
  columns?: string;
  entryPadding?: string;
  entryMaxWidth?: string;
  sectionBgColor?: string;
  backgroundVideoRatio?: string;
  mediaCacheData?: {
    file?: SiteSectionBackgroundFile[];
    '@attributes'?: {
      hide_navigation?: 'yes' | 'no';
      caption_bg_color?: string;
      caption_color?: string;
      autoplay?: 0 | 1;
      image_size?: string;
      animation?: string;
      fade_content?: 'enabled' | 'disabled';
    };
  };
  '@attributes'?: {
    tags_behavior?: string;
    entry_count?: number;
    published?: '0' | '1';
    has_direct_content?: '0' | '1';
    type?: string;
  };
}

/** A subsection of a section of the blocks template, with blocks of its own at `/<section>/<subsection>/` */
export interface SiteSubsectionModel {
  name: string;
  title?: string;
  seoTitle?: string;
  seoDescription?: string;
  '@attributes'?: {
    published?: '0' | '1';
  };
}

export interface SiteSectionBackgroundFile {
  '@value': string;
  '@attributes': {
    type: string;
    src: string;
    width: number;
    height: number;
  };
}
