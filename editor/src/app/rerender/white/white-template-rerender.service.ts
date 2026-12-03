import { Injectable } from '@angular/core';
import { TemplateRerenderService } from '../template-rerender.service';
import { WhiteTemplateRenderService } from '../../render/white-template-render.service';
import { Actions, ofActionSuccessful } from '@ngxs/store';
import { SiteSettingChildrenHandler } from '../types/components';
import { HandleSiteTemplateSettingsAction } from '../../sites/template-settings/site-template-settings.actions';
import { replaceContent } from '../utilities/content';
import { PageLayoutService } from '../common/page-layout.service';

@Injectable({
  providedIn: 'root',
})
export class WhiteTemplateRerenderService extends TemplateRerenderService {
  /* config for live settings re-rendering.
  'id' is id of the wrapper element. All content inside will be replaced with a new one
  'dataKey' is a key of re-rendered data from 'viewData' object
   */
  private static readonly SETTINGS_IDS_DATA_KEYS: SiteSettingChildrenHandler = {
    socialMediaComp: [
      { id: 'additionalTextBlock', dataKey: 'additionalTextBlock' },
      { id: 'socialMediaLinks', dataKey: 'socialMediaLinks' },
      { id: 'sectionFooter', dataKey: 'sectionFooter' },
    ],
    banners: { id: 'siteBanners', dataKey: 'siteBanners' },
    settings: { id: 'sectionFooter', dataKey: 'sectionFooter' },
    entryLayout: { id: 'pageEntries', dataKey: 'entries' },
    siteTexts: { id: 'siteHeader', dataKey: 'siteHeader' },
  };

  constructor(
    whiteRenderService: WhiteTemplateRenderService,
    actions$: Actions,
    private pageLayoutService: PageLayoutService,
  ) {
    super(whiteRenderService, actions$);
  }

  handle(iframe: HTMLIFrameElement) {
    const dom = iframe.contentDocument!;
    const win = iframe.contentWindow!;

    const iframeHardReloadSubscr = this.handleIframeHardReload(win);

    const sitesMenuSubscr = this.handleSitesMenuRerender(iframe);

    // menus and entries after fresh content from the server, e.g. AI chat changes

    const siteContentRefreshSubscr =
      this.handleSiteContentRefreshRerender(iframe);

    // sites sections crud
    const siteSectionSubscr = this.handleSiteSectionsRerender(iframe);

    // entry creation
    const entryCreationSubscr = this.handleEntryCreationRerender(iframe);

    // re-renders sections menu every time after entry deletion or tag updates
    const entryDeletionSubscr = this.handleEntryDeletionRerender(iframe);

    // redirects to main section if we removed the last entry from submenu
    const lastEntryDeletionSubscr = this.handleLastEntryDeletion();

    // re-renders sections menu, entries and portfolio after submenu creation
    const siteSectionEntryUpdateSubscr =
      this.handleSectionEntryUpdateRerender(iframe);

    // re-renders in case of settings changes
    const siteSettingChildrenHandleSubscr =
      this.handleSiteSettingChildrenHandleRerender(
        iframe,
        WhiteTemplateRerenderService.SETTINGS_IDS_DATA_KEYS,
      );

    // re-renders in case of design settings changes
    const siteTemplateSettingHandleSubscr = this.actions$
      .pipe(ofActionSuccessful(HandleSiteTemplateSettingsAction))
      .subscribe((action: HandleSiteTemplateSettingsAction) => {
        const viewData = this.renderService.getViewData();

        if (action.settingGroup === 'pageLayout') {
          this.pageLayoutService.handle(iframe, viewData);
        } else if (action.settingGroup === 'pageHeading') {
          replaceContent(dom, 'siteHeader', viewData.siteHeader);
        } else if (action.settingGroup === 'css') {
          WhiteTemplateRerenderService.handleCssDesignSettingChange(
            dom,
            action,
          );
        }
      });

    this.unsubscribe(win, [
      siteContentRefreshSubscr,
      iframeHardReloadSubscr,
      sitesMenuSubscr,
      siteSectionSubscr,
      entryCreationSubscr,
      entryDeletionSubscr,
      lastEntryDeletionSubscr,
      siteSectionEntryUpdateSubscr,
      siteSettingChildrenHandleSubscr,
      siteTemplateSettingHandleSubscr,
    ]);
  }
}
