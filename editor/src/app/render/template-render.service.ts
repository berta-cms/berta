import { Injectable } from '@angular/core';
import { Store } from '@ngxs/store';
import { AppState } from '../app-state/app.state';
import { ShopRegionalCostsState } from '../shop/regional-costs/shop-regional-costs.state';
import { ShopSettingsState } from '../shop/settings/shop-settings.state';
import { ShopCartRenderService } from '../shop/shop-cart-render.service';
import { AdditionalFooterTextRenderService } from '../sites/sections/additional-footer-text-render.service';
import { AdditionalTextRenderService } from '../sites/sections/additional-text-render.service';
import { BackgroundGalleryRenderService } from '../sites/sections/background-gallery-render.service';
import { SectionEntry } from '../sites/sections/entries/entries-state/section-entries-state.model';
import { SectionEntriesState } from '../sites/sections/entries/entries-state/section-entries.state';
import { MashupEntriesRenderService } from '../sites/sections/entries/mashup-entries-render.service';
import { PortfolioThumbnailsRenderService } from '../sites/sections/entries/portfolio-thumbnails-render.service';
import { SectionEntriesService } from '../sites/sections/entries/section-entries.service';
import { SectionEntryRenderService } from '../sites/sections/entries/section-entry-render.service';
import { GridViewRenderService } from '../sites/sections/grid-view-render.service';
import { SectionFooterRenderService } from '../sites/sections/section-footer-render.service';
import { SectionHeadRenderService } from '../sites/sections/section-head-render.service';
import { SectionRenderService } from '../sites/sections/section-render.service';
import { SectionsMenuRenderService } from '../sites/sections/sections-menu-render.service';
import { SiteSectionStateModel } from '../sites/sections/sections-state/site-sections-state.model';
import { SiteSectionsState } from '../sites/sections/sections-state/site-sections.state';
import { SectionTagsService } from '../sites/sections/tags/section-tags.service';
import { SectionTagsState } from '../sites/sections/tags/section-tags.state';
import { SiteSettingsState } from '../sites/settings/site-settings.state';
import { SitesBannersRenderService } from '../sites/sites-banners-render.service';
import { SitesHeaderRenderService } from '../sites/sites-header-render.service';
import { SitesMenuRenderService } from '../sites/sites-menu-render.service';
import { SiteTemplateSettingsState } from '../sites/template-settings/site-template-settings.state';
import { SiteTemplatesState } from '../sites/template-settings/site-templates.state';
import { UserCopyright } from '../../types/user-copyright';
import { TwigTemplateRenderService } from './twig-template-render.service';
import { AppStateModel } from '../app-state/app-state.interface';
import { UserStateModel } from '../user/user.state.model';
import { SettingsConfigMap, SettingsMap } from './render.types';

@Injectable({
  providedIn: 'root',
})
export class TemplateRenderService {
  constructor(
    public readonly store: Store,
    public sectionRenderService: SectionRenderService,
    public sectionHeadRenderService: SectionHeadRenderService,
    public sitesMenuRenderService: SitesMenuRenderService,
    public sitesHeaderRenderService: SitesHeaderRenderService,
    public additionalTextRenderService: AdditionalTextRenderService,
    public sectionsMenuRenderService: SectionsMenuRenderService,
    public sectionTagsService: SectionTagsService,
    public sitesBannersRenderService: SitesBannersRenderService,
    public sectionFooterRenderService: SectionFooterRenderService,
    public sectionEntriesService: SectionEntriesService,
    public sectionEntryRenderService: SectionEntryRenderService,
    public portfolioThumbnailsRenderService: PortfolioThumbnailsRenderService,
    public additionalFooterTextRenderService: AdditionalFooterTextRenderService,
    public mashupEntriesRenderService: MashupEntriesRenderService,
    public gridViewRenderService: GridViewRenderService,
    public backgroundGalleryRenderService: BackgroundGalleryRenderService,
    public shopCartRenderService: ShopCartRenderService,
    public twigTemplateRenderService: TwigTemplateRenderService,
  ) {}

  getUserCopyright(siteSlug: string, siteSettings: SettingsMap): UserCopyright {
    const rawContent =
      siteSettings.siteTexts && siteSettings.siteTexts.siteFooter
        ? siteSettings.siteTexts.siteFooter
        : '';
    const content = rawContent
      ? rawContent
      : '<span class="xEmpty">&nbsp;footer text&nbsp;</span>';
    const attributes = {
      class: 'xNgEditableTA xProperty-siteFooter',
      'data-path': `${siteSlug}/settings/siteTexts/siteFooter`,
      'data-empty-caption': 'footer text',
    };

    return {
      content: content,
      attributes: attributes,
    };
  }

  getBertaCopyright(siteSettings: SettingsMap, user: UserStateModel) {
    const hideBertaCopyright =
      siteSettings.settings.hideBertaCopyright === 'yes';

    if (hideBertaCopyright && user.features.includes('hide_berta_copyright')) {
      return '';
    }

    // @todo: load current language translation here, we don't have all translations in state
    return 'Built with <a href="https://www.berta.me/" target="_blank" title="Create your own website with Berta.me in minutes!">Berta.me</a>';
  }

  getEntries(
    user: UserStateModel,
    appState: AppStateModel,
    siteSlug: string,
    sections: SiteSectionStateModel[],
    currentSection: SiteSectionStateModel | null | undefined,
    currentSectionType: string,
    tagSlug: string | null,
    entries: SectionEntry[],
    siteSettings: SettingsMap,
    siteTemplateSettings: SettingsMap,
    shopSettings: SettingsMap,
    templateName: string,
    isResponsive: boolean,
  ) {
    if (!currentSection) {
      return '';
    }

    const sectionEntries = this.sectionEntriesService.getSectionEntries(
      entries,
      currentSection.name,
      tagSlug,
    );

    let entriesHTML = '';
    sectionEntries.forEach((entry) => {
      entriesHTML += this.sectionEntryRenderService.render(
        user,
        appState,
        siteSettings,
        siteSlug,
        entry,
        templateName,
        sections,
        currentSection,
        currentSectionType,
        siteTemplateSettings,
        isResponsive,
        shopSettings,
      );
    });

    return entriesHTML;
  }

  getViewData(): { [key: string]: any } {
    const user = this.store.selectSnapshot((state) => state.user);
    const isShopAvailable = user.features.includes('shop');
    const appState = this.store.selectSnapshot((state) => state.app);
    const siteSettings = this.store
      .selectSnapshot(SiteSettingsState.getCurrentSiteSettings)!
      .reduce<SettingsMap>((settings, settingGroup) => {
        settingGroup.settings.forEach((setting) => {
          settings = {
            ...settings,
            [settingGroup.slug]: {
              ...settings[settingGroup.slug],
              [setting.slug]: setting.value,
            },
          };
        });

        return settings;
      }, {});
    const siteSlug = this.store.selectSnapshot(AppState.getSite)!;
    const sectionSlug = this.store.selectSnapshot(AppState.getSection);
    const sites = this.store.selectSnapshot((state) => state.sites);
    const sectionTags = this.store.selectSnapshot(
      SectionTagsState.getCurrentSiteTags,
    );
    const sections = this.store.selectSnapshot(
      SiteSectionsState.getCurrentSiteSections,
    );
    const currentSection = this.sectionRenderService.getCurrentSection(
      sections,
      sectionSlug,
    );
    const currentSectionType =
      this.sectionRenderService.getCurrentSectionType(currentSection);
    const selectedTag = this.store.selectSnapshot(AppState.getTag);
    const tagSlug = this.sectionTagsService.getCurrentTag(
      siteSettings,
      sectionTags,
      currentSection,
      selectedTag,
    );

    const templateName = this.store
      .selectSnapshot(SiteSettingsState.getCurrentSiteTemplate)!
      .split('-')[0];

    const siteTemplateSettings = this.store
      .selectSnapshot(SiteTemplateSettingsState.getCurrentSiteTemplateSettings)!
      .reduce<SettingsMap>((settings, settingGroup) => {
        settingGroup.settings.forEach((setting) => {
          settings = {
            ...settings,
            [settingGroup.slug]: {
              ...settings[settingGroup.slug],
              [setting.slug]: setting.value,
            },
          };
        });
        return settings;
      }, {});

    const siteTemplateSectionTypes = this.store.selectSnapshot(
      SiteTemplatesState.getCurrentTemplateSectionTypes,
    )!;
    const siteTemplateConfig = this.store.selectSnapshot(
      SiteTemplatesState.getCurrentTemplateConfig,
    );

    const entries = this.store.selectSnapshot(
      SectionEntriesState.getCurrentSiteEntries,
    );

    const isResponsiveTemplate =
      siteTemplateSettings.pageLayout.responsive === 'yes';

    const isResponsive =
      isResponsiveTemplate ||
      (currentSectionType === 'portfolio' && templateName === 'messy');

    const isAutoResponsive =
      !isResponsive &&
      siteTemplateSettings.pageLayout &&
      siteTemplateSettings.pageLayout.autoResponsive === 'yes';

    let shopSettings: SettingsMap = {};
    let shopSettingsConfig: SettingsConfigMap = {};

    if (isShopAvailable) {
      shopSettingsConfig =
        this.store.selectSnapshot((state) => state.shopSettingsConfig) || {};
      const shopSettingsState = this.store.selectSnapshot(
        ShopSettingsState.getCurrentSiteSettings,
      );

      if (shopSettingsState) {
        shopSettings = shopSettingsState.reduce<SettingsMap>(
          (settings, settingGroup) => {
            settingGroup.settings.forEach((setting) => {
              settings = {
                ...settings,
                [settingGroup.slug]: {
                  ...settings[settingGroup.slug],
                  [setting.slug]: setting.value,
                },
              };
            });

            return settings;
          },
          {},
        );
      }
    }

    const shippingRegions = isShopAvailable
      ? this.store.selectSnapshot(
          ShopRegionalCostsState.getCurrentSiteRegionalCosts,
        )
      : {};

    const viewData = {
      appState: appState,
      siteSlug: siteSlug,
      siteSettings: siteSettings,
      templateName: templateName,
      sections: sections,
      currentSection: currentSection,
      currentSectionType: currentSectionType,
      siteTemplateSettings: siteTemplateSettings,
      siteTemplateSectionTypes: siteTemplateSectionTypes,
      sectionSlug: sectionSlug,
      tagSlug: tagSlug,
      user: user,
      allEntries: entries,
      isResponsive: isResponsive,
      isAutoResponsive: isAutoResponsive,
      isShopAvailable: isShopAvailable,
      shopSettings: shopSettings,
      shippingRegions: shippingRegions,
      sectionHead: this.sectionHeadRenderService.render(
        appState,
        siteSlug,
        currentSection,
        currentSectionType,
        siteSettings,
        templateName,
        siteTemplateSettings,
        siteTemplateSectionTypes,
        isShopAvailable,
        shopSettings,
        isResponsive,
        isAutoResponsive,
        user,
        siteTemplateConfig,
        shopSettingsConfig,
      ),
      googleTagManagerNoscript:
        this.googleTagManagerNoscriptRender(siteSettings),
      sitesMenu: this.sitesMenuRenderService.render(
        appState,
        user,
        siteSettings,
        templateName,
        siteTemplateSettings,
        sites,
      ),
      siteHeader: this.sitesHeaderRenderService.render(
        siteSlug,
        siteSettings,
        templateName,
        siteTemplateSettings,
        isResponsive,
      ),
      additionalTextBlock: this.additionalTextRenderService.render(
        appState,
        siteSlug,
        siteSettings,
        templateName,
        isResponsive,
      ),
      sectionsMenu: this.sectionsMenuRenderService.render(
        siteSlug,
        sections,
        sectionSlug,
        templateName,
        siteTemplateSettings,
        sectionTags,
        tagSlug,
      ),
      entries: this.getEntries(
        user,
        appState,
        siteSlug,
        sections,
        currentSection,
        currentSectionType,
        tagSlug,
        entries,
        siteSettings,
        siteTemplateSettings,
        shopSettings,
        templateName,
        isResponsive,
      ),
      portfolioThumbnails: this.portfolioThumbnailsRenderService.render(
        siteSlug,
        siteSettings,
        currentSection,
        currentSectionType,
        tagSlug,
        entries,
      ),
      siteBanners: this.sitesBannersRenderService.render(
        siteSlug,
        siteSettings,
        isResponsive,
      ),
      userCopyright: this.getUserCopyright(siteSlug, siteSettings),
      bertaCopyright: this.getBertaCopyright(siteSettings, user),
      sectionFooter: this.sectionFooterRenderService.render(
        siteSettings,
        sections,
        user,
      ),
    };

    return viewData;
  }

  replaceIframeContent(contentWindow: Window, html: string) {
    Array.from(contentWindow.document.childNodes).forEach((node) =>
      node.remove(),
    );

    contentWindow.document.open();
    contentWindow.document.write(html);
    contentWindow.document.close();
  }

  googleTagManagerNoscriptRender(siteSettings: SettingsMap) {
    try {
      return this.twigTemplateRenderService.render(
        'Sites/Sections/googleTagManagerNoscript',
        {
          googleTagManagerContainerId:
            siteSettings.settings.googleTagManagerContainerId,
        },
      );
    } catch (error) {
      console.error('Failed to render template:', error);
      return '';
    }
  }
}
