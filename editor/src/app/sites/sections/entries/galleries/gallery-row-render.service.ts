import { Injectable } from '@angular/core';
import { GalleryRenderService, GalleryItem } from './gallery-render.service';
import { AppStateModel } from '../../../../app-state/app-state.interface';
import { SettingsMap } from '../../../../render/render.types';
import {
  SectionEntry,
  SectionEntryGalleryFile,
} from '../entries-state/section-entries-state.model';

@Injectable({
  providedIn: 'root',
})
export class GalleryRowRenderService extends GalleryRenderService {
  SPACE_BETWEEN_ITEMS = 12;

  override getGalleryClassList(
    galleryItemsData: SectionEntryGalleryFile[],
    galleryType: string,
  ): string[] | string {
    let classes = super.getGalleryClassList(galleryItemsData, galleryType);

    if (galleryItemsData && galleryItemsData.length === 1) {
      (classes as string[]).push('bt-gallery-has-one-item');
    }

    return (classes as string[]).join(' ');
  }

  getGalleryStyles(galleryItems: GalleryItem[]): string {
    const galleryWidth = this.getGalleryWidth(galleryItems);

    return galleryWidth ? `width:${galleryWidth}px` : null;
  }

  getGalleryWidth(galleryItems: GalleryItem[]) {
    if (!galleryItems.length) {
      return null;
    }

    return galleryItems.reduce((width: number, galleryItem) => {
      return width + galleryItem.width + this.SPACE_BETWEEN_ITEMS;
    }, 0);
  }

  getGalleryItemsLimit(entry: SectionEntry, appState: AppStateModel) {
    const gallerySize =
      entry.mediaCacheData &&
      entry.mediaCacheData['@attributes'] &&
      entry.mediaCacheData['@attributes'].size
        ? entry.mediaCacheData['@attributes'].size
        : 'large';

    return appState.rowGalleryImageLimit[gallerySize];
  }

  getGalleryLoaderSize(galleryItems: GalleryItem[], galleryItemsLimit: number) {
    if (galleryItems.length <= galleryItemsLimit) {
      return false;
    }

    // Calculate width of loader from remaining items total width
    const loaderWidth = this.getGalleryWidth(
      galleryItems.slice(0, galleryItemsLimit),
    );
    const lastItem = galleryItems.slice(-1)[0];

    const loaderHeight = lastItem.height
      ? lastItem.height
      : lastItem.width * 0.5625; // 16:9 ratio

    return {
      width: loaderWidth,
      height: loaderHeight,
    };
  }

  getRowViewData(
    appState: AppStateModel,
    siteSlug: string,
    entry: SectionEntry,
    siteSettings: SettingsMap,
    siteTemplateSettings: SettingsMap,
    galleryItemsData: SectionEntryGalleryFile[],
    galleryItems: GalleryItem[],
    galleryType: string,
  ): { [key: string]: any } {
    galleryItemsData = this.getGalleryItemsData(entry);
    galleryItems = this.generateGalleryItems(
      siteSlug,
      galleryItemsData,
      entry,
      siteSettings,
    );
    galleryType =
      entry.mediaCacheData &&
      entry.mediaCacheData['@attributes'] &&
      entry.mediaCacheData['@attributes'].type
        ? entry.mediaCacheData['@attributes'].type
        : siteTemplateSettings.entryLayout.defaultGalleryType;

    const data = super.getViewData(
      entry,
      galleryItemsData,
      galleryItems,
      galleryType,
    );

    const galleryItemsLimit = this.getGalleryItemsLimit(entry, appState);

    return {
      ...data,
      ...{
        galleryClassList: this.getGalleryClassList(
          galleryItemsData,
          galleryType,
        ),
        galleryStyles: this.getGalleryStyles(galleryItems),
        items: galleryItems.slice(0, galleryItemsLimit),
        loader: this.getGalleryLoaderSize(galleryItems, galleryItemsLimit),
      },
    };
  }

  render(
    appState: AppStateModel,
    siteSlug: string,
    siteSettings: SettingsMap,
    entry: SectionEntry,
    siteTemplateSettings: SettingsMap,
  ) {
    if (
      !entry.mediaCacheData ||
      !entry.mediaCacheData.file ||
      entry.mediaCacheData.file.length < 1
    ) {
      try {
        return this.twigTemplateRenderService.render(
          'Sites/Sections/Entries/Galleries/editEmptyGallery',
          {},
        );
      } catch (error) {
        console.error('Failed to render template:', error);
        return '';
      }
    }

    const viewData = this.getRowViewData(
      appState,
      siteSlug,
      entry,
      siteSettings,
      siteTemplateSettings,
      null,
      null,
      null,
    );

    try {
      return this.twigTemplateRenderService.render(
        'Sites/Sections/Entries/Galleries/galleryRow',
        viewData,
      );
    } catch (error) {
      console.error('Failed to render template:', error);
      return '';
    }
  }
}
