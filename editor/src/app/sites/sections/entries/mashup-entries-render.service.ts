import { Injectable } from '@angular/core';
import { shuffleArray, toHtmlAttributes } from '../../../shared/helpers';
import { SiteSectionStateModel } from '../sections-state/site-sections-state.model';
import { SectionEntry } from './entries-state/section-entries-state.model';
import {
  GalleryItem,
  GalleryRenderService,
} from './galleries/gallery-render.service';
import { TwigTemplateRenderService } from '../../../render/twig-template-render.service';
import { SettingsMap } from '../../../render/render.types';
import { SiteTemplateSectionTypesModel } from '../../template-settings/site-templates.interface';

/**
 * What a mash-up shows of an entry: its first gallery item, or else its text
 */
interface MashupContentItem {
  content?: string;
  url: string | null;
  galleryItem: GalleryItem | null;
}

@Injectable({
  providedIn: 'root',
})
export class MashupEntriesRenderService {
  USED_IN_TEMPLATES = ['mashup'];

  constructor(
    public galleryRenderService: GalleryRenderService,
    private twigTemplateRenderService: TwigTemplateRenderService,
  ) {}

  getContent(
    siteSlug: string,
    entry: SectionEntry,
    siteSettings: SettingsMap,
    siteTemplateSettings: SettingsMap,
    isRandom: boolean,
  ): MashupContentItem {
    if (
      !entry.mediaCacheData ||
      !entry.mediaCacheData.file ||
      entry.mediaCacheData.file.length < 1
    ) {
      return {
        content:
          entry.content && entry.content.description
            ? entry.content.description
            : '',
        url: null,
        galleryItem: null,
      };
    }

    const items = [...entry.mediaCacheData.file];

    if (isRandom) {
      shuffleArray(items);
    }

    const item = items[0];

    let galleryItem = this.galleryRenderService.getGalleryItem(
      siteSlug,
      item,
      entry,
      siteSettings,
    );

    const imageSizeRatio = parseFloat(
      siteTemplateSettings.firstPage.imageSizeRatio,
    );

    if (imageSizeRatio > 0) {
      galleryItem = {
        ...galleryItem,
        ...{
          width: galleryItem.width
            ? galleryItem.width * imageSizeRatio
            : galleryItem.width,
          height: galleryItem.height
            ? galleryItem.height * imageSizeRatio
            : galleryItem.height,
        },
      };
    }

    return {
      url: null,
      galleryItem: galleryItem,
    };
  }

  getStyles(
    entry: SectionEntry,
    contentItem: MashupContentItem,
    isResponsive: boolean,
  ) {
    if (isResponsive) {
      return null;
    }

    const width = contentItem.galleryItem!.width
      ? contentItem.galleryItem!.width
      : 0;
    const height = contentItem.galleryItem!.height
      ? contentItem.galleryItem!.height
      : 0;

    const viewportWidth = 980;
    const viewportHeight = 800;

    const [left, top] =
      entry.content && entry.content.positionXY
        ? entry.content.positionXY.split(',')
        : [
            Math.floor(Math.random() * (viewportWidth - width) + 1),
            Math.floor(Math.random() * (viewportHeight - height) + 1),
          ];

    return `left:${left}px;top:${top}px`;
  }

  getAttributes(
    entry: SectionEntry,
    contentItem: MashupContentItem,
    siteSlug: string,
    siteTemplateSettings: SettingsMap,
    isResponsive: boolean,
  ) {
    let classes = [
      'firstPagePic',
      'xEntry',
      `xEntryId-${entry.id}`,
      `xSection-${entry.sectionName}`,
    ];

    if (entry.content && entry.content.fixed === '1') {
      classes.push('xFixed');
    }

    if (siteTemplateSettings.firstPage.hoverWiggle === 'yes') {
      classes.push('firstPageWiggle');
    }

    if (!isResponsive) {
      classes = [...classes, ...['xNgEditableDragXY', 'xProperty-positionXY']];
    }

    return toHtmlAttributes({
      class: classes.join(' '),
      style: this.getStyles(entry, contentItem, isResponsive),
      'data-path': !isResponsive
        ? `${siteSlug}/entry/${entry.sectionName}/${entry.id}/content/positionXY`
        : null,
    });
  }

  // Get marked entries from all sections
  getEntries(
    siteSlug: string,
    entries: SectionEntry[],
    currentSection: SiteSectionStateModel,
    siteTemplateSectionTypes: SiteTemplateSectionTypesModel,
    siteSettings: SettingsMap,
    siteTemplateSettings: SettingsMap,
  ) {
    const order = currentSection.marked_items_imageselect
      ? currentSection.marked_items_imageselect
      : siteTemplateSectionTypes.mash_up.params!.marked_items_imageselect
          .default;
    const isRandom = order === 'random';

    let mashupEntries = entries.filter(
      (entry) =>
        entry.sectionName !== currentSection.name && entry.marked === '1',
    );

    if (isRandom) {
      shuffleArray(mashupEntries);
    }

    const markedItemsCount = currentSection.marked_items_count
      ? currentSection.marked_items_count
      : siteTemplateSectionTypes.mash_up.params!.marked_items_count.default;

    const isResponsive = siteTemplateSettings.pageLayout.responsive === 'yes';

    mashupEntries = mashupEntries
      .slice(0, parseInt(String(markedItemsCount), 10))
      .map((entry) => {
        const contentItem = this.getContent(
          siteSlug,
          entry,
          siteSettings,
          siteTemplateSettings,
          isRandom,
        );
        return {
          ...entry,
          ...{
            item: contentItem,
            attributes: this.getAttributes(
              entry,
              contentItem,
              siteSlug,
              siteTemplateSettings,
              isResponsive,
            ),
          },
        };
      });

    return mashupEntries;
  }

  getWrapperAttributes(
    siteTemplateSettings: SettingsMap,
    currentSection: SiteSectionStateModel,
    tagSlug: string | null,
  ) {
    let classes = [
      'xEntriesList',
      `xSection-${currentSection.name}`,
      `xTag-${tagSlug}`,
      'xNoEntryOrdering',
    ];

    const columnCount = parseInt(
      siteTemplateSettings.pageLayout.mashUpColumns,
      10,
    );
    if (columnCount > 1) {
      classes.push(`columns-${columnCount}`);
    }

    return toHtmlAttributes({
      id: 'firstPageMarkedEntries',
      class: classes.join(' '),
    });
  }

  getViewData(
    siteSlug: string,
    currentSection: SiteSectionStateModel,
    siteSettings: SettingsMap,
    siteTemplateSettings: SettingsMap,
    siteTemplateSectionTypes: SiteTemplateSectionTypesModel,
    entries: SectionEntry[],
    tagSlug: string | null,
  ) {
    return {
      entries: this.getEntries(
        siteSlug,
        entries,
        currentSection,
        siteTemplateSectionTypes,
        siteSettings,
        siteTemplateSettings,
      ),
      wrapperAttributes: this.getWrapperAttributes(
        siteTemplateSettings,
        currentSection,
        tagSlug,
      ),
      isEditMode: true,
    };
  }

  render(
    siteSlug: string,
    templateName: string,
    currentSection: SiteSectionStateModel,
    currentSectionType: string,
    siteSettings: SettingsMap,
    siteTemplateSettings: SettingsMap,
    siteTemplateSectionTypes: SiteTemplateSectionTypesModel,
    entries: SectionEntry[],
    tagSlug: string | null,
  ) {
    if (
      !this.USED_IN_TEMPLATES.includes(templateName) ||
      currentSectionType !== 'mash_up'
    ) {
      return '';
    }

    const viewData = this.getViewData(
      siteSlug,
      currentSection,
      siteSettings,
      siteTemplateSettings,
      siteTemplateSectionTypes,
      entries,
      tagSlug,
    );

    try {
      return this.twigTemplateRenderService.render(
        'Sites/Sections/Entries/mashupEntries',
        viewData,
      );
    } catch (error) {
      console.error('Failed to render template:', error);
      return '';
    }
  }
}
