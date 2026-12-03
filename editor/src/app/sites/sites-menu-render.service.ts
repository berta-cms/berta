import { Injectable } from '@angular/core';
import { toHtmlAttributes } from '../shared/helpers';
import { TwigTemplateRenderService } from '../render/twig-template-render.service';
import { SettingsMap } from '../render/render.types';
import { AppStateModel } from '../app-state/app-state.interface';
import { UserStateModel } from '../user/user.state.model';
import { SiteStateModel } from './sites-state/site-state.model';

@Injectable({
  providedIn: 'root',
})
export class SitesMenuRenderService {
  DRAGGABLE_MENU_CLASSES = 'mess xNgEditableDragXY xProperty-multisitesXY';

  constructor(private twigTemplateRenderService: TwigTemplateRenderService) {}

  getStyles(siteSettings: SettingsMap) {
    const [left, top] =
      siteSettings.siteTexts && siteSettings.siteTexts.multisitesXY
        ? siteSettings.siteTexts.multisitesXY.split(',')
        : [
            Math.floor(Math.random() * 960 + 1),
            Math.floor(Math.random() * 600 + 1),
          ];

    return `left:${left}px;top:${top}px`;
  }

  getViewData(
    appState: AppStateModel,
    siteSettings: SettingsMap,
    templateName: string,
    siteTemplateSettings: SettingsMap,
    sites: SiteStateModel[],
  ) {
    const isResponsive = siteTemplateSettings.pageLayout.responsive === 'yes';
    let menuAttributes: {
      [key: string]: string;
    } = {};

    if (templateName === 'messy' && !isResponsive) {
      menuAttributes = {
        'data-path': `${appState.site}/settings/siteTexts/multisitesXY`,
        class: this.DRAGGABLE_MENU_CLASSES,
        style: this.getStyles(siteSettings),
      };
    }

    return {
      sites: sites.map((site) => {
        return {
          name: site.title || site.name,
          className: appState.site === site.name ? 'selected' : null,
          link: './' + (site.name ? `?site=${site.name}` : ''),
        };
      }),
      attributes: toHtmlAttributes(menuAttributes),
    };
  }

  render(
    appState: AppStateModel,
    user: UserStateModel,
    siteSettings: SettingsMap,
    templateName: string,
    siteTemplateSettings: SettingsMap,
    sites: SiteStateModel[],
  ) {
    if (!user.features.includes('multisite')) {
      return '';
    }

    if (sites.length < 2) {
      return '';
    }

    const viewData = this.getViewData(
      appState,
      siteSettings,
      templateName,
      siteTemplateSettings,
      sites,
    );

    if (!viewData.sites.length) {
      return '';
    }

    try {
      return this.twigTemplateRenderService.render('Sites/sitesMenu', viewData);
    } catch (error) {
      console.error('Failed to render template:', error);
      return '';
    }
  }
}
