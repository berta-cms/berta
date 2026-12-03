import { Injectable } from '@angular/core';
import { toHtmlAttributes } from '../../shared/helpers';
import { SectionRenderService } from './section-render.service';
import { SiteSectionStateModel } from './sections-state/site-sections-state.model';
import { TwigTemplateRenderService } from '../../render/twig-template-render.service';
import { SettingsMap } from '../../render/render.types';
import {
  SectionTag,
  SectionTagsInterface,
} from './tags/section-tags-state.model';

@Injectable({
  providedIn: 'root',
})
export class SectionsMenuRenderService {
  DRAGGABLE_MENU_CLASSES = [
    'mess',
    'xNgEditableDragXY',
    'xProperty-positionXY',
  ];

  constructor(
    public sectionRenderService: SectionRenderService,
    public twigTemplateRenderService: TwigTemplateRenderService,
  ) {}

  getSectionClassList(
    section: SiteSectionStateModel,
    currentSection: SiteSectionStateModel | null | undefined,
    templateName: string,
    siteTemplateSettings: SettingsMap,
    isResponsive: boolean,
  ): string {
    let classes: string[] = [];

    if (currentSection && section.name === currentSection.name) {
      classes.push('selected');
    }

    if (templateName === 'messy') {
      classes.push(`xSection-${section.name}`);

      if (siteTemplateSettings.menu.position === 'fixed') {
        classes.push('xFixed');
      } else {
        const i = classes.indexOf('xFixed');
        if (i > -1) {
          classes.splice(i, 1);
        }
      }

      if (!isResponsive) {
        classes = [...classes, ...this.DRAGGABLE_MENU_CLASSES];
      }
    }

    return classes.join(' ');
  }

  getSectionStyleList(
    section: SiteSectionStateModel,
    isResponsive: boolean,
    templateName: string,
    siteTemplateSettings: SettingsMap,
  ): string {
    if (templateName !== 'messy' || isResponsive) {
      return '';
    }

    const [left, top] = section.positionXY
      ? section.positionXY.split(',')
      : [
          Math.floor(Math.random() * 960 + 1),
          Math.floor(Math.random() * 600 + 1),
        ];

    let position = 'absolute';
    if (siteTemplateSettings.menu.position === 'fixed') {
      position = 'fixed';
    }

    return `left:${left}px;top:${top}px;position:${position} !important;`;
  }

  getUrl(
    section: SiteSectionStateModel,
    siteSlug: string,
    tagSlug: string | null,
  ): string {
    let urlParts = [];
    const isExternalLink =
      section['@attributes'] &&
      section['@attributes'].type &&
      section['@attributes'].type == 'external_link';
    if (isExternalLink && section.link) {
      return section.link;
    }

    if (siteSlug) {
      urlParts.push(`site=${siteSlug}`);
    }

    urlParts.push(`section=${section.name}`);

    if (tagSlug) {
      urlParts.push(`tag=${tagSlug}`);
    }

    return `/engine/editor/?${urlParts.join('&')}`;
  }

  getSubmenuItemClassList(
    section: SiteSectionStateModel,
    tag: SectionTag,
    currentSection: SiteSectionStateModel | null | undefined,
    tagSlug: string | null,
  ) {
    let classList = [`xTag-${tag['@attributes'].name}`];

    if (
      tag['@attributes'].name === tagSlug &&
      section.name === currentSection?.name
    ) {
      classList.push('selected');
    }

    return classList.join(' ');
  }

  getTags(sectionTags: SectionTagsInterface[]) {
    return (
      sectionTags &&
      sectionTags.reduce<{ [sectionName: string]: SectionTag[] }>(
        (sections, section) => {
          sections[section['@attributes'].name] = section.tag;

          return sections;
        },
        {},
      )
    );
  }

  getSectionTags(
    siteSlug: string,
    tags: { [sectionName: string]: SectionTag[] },
    tagSlug: string | null,
    section: SiteSectionStateModel,
    currentSection: SiteSectionStateModel | null | undefined,
    templateName: string,
    siteTemplateSettings: SettingsMap,
    isResponsive: boolean,
  ) {
    const sectionTags = tags ? tags[section.name] || [] : [];

    const filteredTags = sectionTags
      .filter(() => {
        switch (templateName) {
          case 'messy':
            if (siteTemplateSettings.tagsMenu.hidden === 'yes') {
              return false;
            }

            if (
              isResponsive &&
              siteTemplateSettings.tagsMenu.alwaysOpen !== 'yes' &&
              currentSection?.name !== section.name
            ) {
              return false;
            }
            break;

          case 'white':
            if (currentSection?.name !== section.name) {
              return false;
            }
            break;
        }

        // mashup template shows all submenus open
        // default template has separate submenu
        return true;
      })
      .sort((a, b) => a.order - b.order)
      .map((tag) => {
        return {
          name: tag['@attributes'].name,
          title: tag['@value'],
          attributes: toHtmlAttributes({
            class: this.getSubmenuItemClassList(
              section,
              tag,
              currentSection,
              tagSlug,
            ),
          }),
          linkAttributes: toHtmlAttributes({
            class: 'handle',
            href: this.getUrl(section, siteSlug, tag['@attributes'].name),
          }),
        };
      });

    return filteredTags;
  }

  submenuAttributes(section: SiteSectionStateModel, sectionTags: unknown[]) {
    let classList = ['subMenu', `xSection-${section.name}`];

    if (sectionTags.length > 1) {
      classList.push('xAllowOrdering');
    }

    return toHtmlAttributes({
      class: classList.join(' '),
    });
  }

  getViewData(
    siteSlug: string,
    sections: SiteSectionStateModel[],
    sectionSlug: string | null,
    templateName: string,
    siteTemplateSettings: SettingsMap,
    sectionTags: SectionTagsInterface[],
    tagSlug: string | null,
  ) {
    const currentSection = this.sectionRenderService.getCurrentSection(
      sections,
      sectionSlug,
    );
    const isResponsiveTemplate =
      siteTemplateSettings.pageLayout.responsive === 'yes';
    const isResponsive = this.sectionRenderService.isResponsive(
      currentSection,
      siteTemplateSettings,
    );

    const tags = this.getTags(sectionTags);

    let availableSections = sections.filter(
      (section) =>
        section.title.length > 0 &&
        !(
          section['@attributes'] &&
          section['@attributes'].type &&
          section['@attributes'].type === 'shopping_cart'
        ),
    );

    let submenu = {};

    availableSections = availableSections.map((section) => {
      let sectionTags = this.getSectionTags(
        siteSlug,
        tags,
        tagSlug,
        section,
        currentSection,
        templateName,
        siteTemplateSettings,
        isResponsive,
      );

      const submenuAttributes = this.submenuAttributes(section, sectionTags);

      if (templateName === 'default' && currentSection) {
        if (currentSection.name === section.name) {
          submenu = {
            tags: sectionTags,
            submenuAttributes: submenuAttributes,
          };
        }

        if (!isResponsiveTemplate) {
          sectionTags = [];
        }
      }

      return {
        ...section,
        ...{
          attributes: toHtmlAttributes({
            class: this.getSectionClassList(
              section,
              currentSection,
              templateName,
              siteTemplateSettings,
              isResponsive,
            ),
            style: this.getSectionStyleList(
              section,
              isResponsive,
              templateName,
              siteTemplateSettings,
            ),
            'data-path': !isResponsive
              ? `${siteSlug}/section/${section.order}/positionXY`
              : '',
          }),
          linkAttributes: toHtmlAttributes({
            href: this.getUrl(section, siteSlug, null),
            target:
              section['@attributes'] &&
              section['@attributes'].type &&
              section['@attributes'].type === 'external_link'
                ? section.target
                  ? section.target
                  : ''
                : '',
          }),
          tags: sectionTags,
          submenuAttributes: submenuAttributes,
        },
      };
    });

    return {
      sections: availableSections,
      submenu: submenu,
    };
  }

  render(
    siteSlug: string,
    sections: SiteSectionStateModel[],
    sectionSlug: string | null,
    templateName: string,
    siteTemplateSettings: SettingsMap,
    sectionTags: SectionTagsInterface[],
    tagSlug: string | null,
  ) {
    if (!sections) {
      return '';
    }

    const viewData = this.getViewData(
      siteSlug,
      sections,
      sectionSlug,
      templateName,
      siteTemplateSettings,
      sectionTags,
      tagSlug,
    );

    if (!viewData.sections || viewData.sections.length === 0) {
      return '';
    }

    try {
      return this.twigTemplateRenderService.render(
        'Sites/Sections/sectionsMenu',
        viewData,
      );
    } catch (error) {
      console.error('Failed to render template:', error);
      return '';
    }
  }
}
