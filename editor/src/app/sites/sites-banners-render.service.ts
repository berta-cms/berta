import { Injectable } from '@angular/core';
import { toHtmlAttributes, toImageHtmlAttributes } from '../shared/helpers';
import { TwigTemplateRenderService } from '../render/twig-template-render.service';
import { SettingsMap } from '../render/render.types';

/**
 * A floating banner, gathered from the site's `bannerN_*` settings
 */
interface Banner {
  index: number;
  image?: string;
  image_width?: string;
  image_height?: string;
  [property: string]: string | number | undefined;
}

@Injectable({
  providedIn: 'root',
})
export class SitesBannersRenderService {
  constructor(private twigTemplateRenderService: TwigTemplateRenderService) {}

  getClassList(banner: Banner, isResponsive: boolean) {
    let classes = ['floating-banner', `banner-${banner.index}`];

    if (!isResponsive) {
      classes.push('xNgEditableDragXY');
      classes.push(`xProperty-banner${banner.index}XY`);
    }

    return classes.join(' ');
  }

  getStyleList(
    banner: Banner,
    siteSettings: SettingsMap,
    isResponsive: boolean,
  ) {
    if (isResponsive) {
      return '';
    }

    const posXY = `banner${banner.index}XY`;
    const [left, top] =
      siteSettings.siteTexts && siteSettings.siteTexts[posXY]
        ? siteSettings.siteTexts[posXY].split(',')
        : [
            Math.floor(Math.random() * 960 + 1),
            Math.floor(Math.random() * 600 + 1),
          ];

    return `left:${left}px;top:${top}px`;
  }

  getAttributes(
    banner: Banner,
    siteSettings: SettingsMap,
    siteSlug: string,
    isResponsive: boolean,
  ) {
    return toHtmlAttributes({
      class: this.getClassList(banner, isResponsive),
      style: this.getStyleList(banner, siteSettings, isResponsive),
      'data-path': !isResponsive
        ? `${siteSlug}/settings/siteTexts/banner${banner.index}XY`
        : '',
    });
  }

  getImageAttributes(banner: Banner, siteSlug: string) {
    const width = banner.image_width || null;
    const height = banner.image_height || null;

    return (
      toImageHtmlAttributes(siteSlug, {
        filename: banner.image,
        width,
        height,
      }) + ' loading="lazy"'
    );
  }

  getViewData(
    siteSlug: string,
    siteSettings: SettingsMap,
    isResponsive: boolean,
  ) {
    const banners = Object.entries(siteSettings.banners)
      .reduce((banners, banner) => {
        const [key, value] = banner;
        const [keyPart, property] = key.split(/_(.+)/);
        const index = parseInt(keyPart.substring(6), 10);

        banners[index] = {
          ...banners[index],
          ...{ index: index, [property]: value },
        };

        return banners;
      }, [] as Banner[])
      .filter((banner) => banner.image.length > 0)
      .map((banner) => {
        return {
          ...banner,
          ...{
            attributes: this.getAttributes(
              banner,
              siteSettings,
              siteSlug,
              isResponsive,
            ),
            imageAttributes: this.getImageAttributes(banner, siteSlug),
          },
        };
      });

    return {
      banners: banners,
      isResponsive: isResponsive,
      isEditMode: true,
    };
  }

  render(siteSlug: string, siteSettings: SettingsMap, isResponsive: boolean) {
    const viewData = this.getViewData(siteSlug, siteSettings, isResponsive);

    try {
      return this.twigTemplateRenderService.render(
        'Sites/sitesBanners',
        viewData,
      );
    } catch (error) {
      console.error('Failed to render template:', error);
      return '';
    }
  }
}
