import {
  SiteSectionStateModel,
  SiteSubsectionModel,
} from '../sites/sections/sections-state/site-sections-state.model';
import {
  SettingGroupConfigModel,
  SettingsGroupModel,
} from '../shared/interfaces';
import { isSafeLink } from './block-link';

/**
 * A link of a menu block, as BlockSite on the server makes it
 */
export interface BlockMenuItem {
  title: string;
  href: string;
  /** The section a link to one of the site's own sections opens, none for an external link */
  section: string | null;
  target: string | null;
  current: boolean;
}

/**
 * A link of a menu block's submenu to a subsection of the current section, as BlockSite on the server makes it
 */
export interface BlockSubmenuItem {
  title: string;
  href: string;
  subsection: string;
  current: boolean;
}

/**
 * What blocks show of their site, as BlockSite on the server has it: the address of its block media, its title, the
 * address of its front and the sections of its menu. The site's navigation settings can leave the first
 * section out of the menu, and hide the menu or the site title on the first section. A section's subsections
 * are its submenu, shown on the section and its subsections.
 */
export interface BlockSite {
  mediaUrl: string;
  title: string;
  homeLink: string;
  menu: BlockMenuItem[];
  /** Whether the navigation settings hide the site title here */
  titleHidden: boolean;
  /** Whether the navigation settings hide the menu here */
  menuHidden: boolean;
  /** The current section's subsections, when the menu links to it */
  submenu: BlockSubmenuItem[];
  /** The subsection shown, none when the section itself is */
  currentSubsection: string | null;
}

/**
 * The site as a section or subsection shows it
 */
export function toBlockSite(
  mediaUrl: string,
  site: string,
  settings: SettingsGroupModel[] | undefined,
  sections: SiteSectionStateModel[],
  currentSection: string | null,
  isPreview = false,
  currentSubsection: string | null = null,
): BlockSite {
  const isFirstSectionShown =
    currentSection !== null && firstSection(sections) === currentSection;
  const menu = blockMenu(
    site,
    sections,
    currentSection,
    isPreview,
    settingOf(settings, 'navigation', 'landingSectionVisible') !== 'no',
  );
  const isCurrentSectionInMenu =
    currentSection !== null &&
    menu.some((item) => item.section === currentSection);

  return {
    mediaUrl,
    title: (settingOf(settings, 'siteTexts', 'siteHeading') ?? '').trim(),
    homeLink: sitePath(site ? [site] : [], isPreview),
    menu,
    titleHidden:
      isFirstSectionShown &&
      settingOf(settings, 'navigation', 'landingSectionPageHeadingVisible') ===
        'no',
    menuHidden:
      isFirstSectionShown &&
      settingOf(settings, 'navigation', 'landingSectionMenuVisible') === 'no',
    submenu: isCurrentSectionInMenu
      ? blockSubmenu(
          site,
          sections,
          currentSection,
          currentSubsection,
          isPreview,
        )
      : [],
    currentSubsection,
  };
}

/**
 * A section's subsections, in their order, as the server's SiteSectionsDataService::subsectionsOf reads them
 */
export function subsectionsOf(
  section: SiteSectionStateModel | undefined,
): SiteSubsectionModel[] {
  const subsections = section?.subsections?.subsection;
  const list = Array.isArray(subsections)
    ? subsections
    : subsections
      ? [subsections]
      : [];

  return list.filter(
    (subsection) =>
      !!subsection &&
      typeof subsection.name === 'string' &&
      subsection.name !== '',
  );
}

/**
 * The subsections a section's submenu links to: the published ones with a title. Their addresses are under the
 * section's, also for the site's first section, which is at the front of the site.
 */
export function blockSubmenu(
  site: string,
  sections: SiteSectionStateModel[],
  sectionName: string,
  currentSubsection: string | null,
  isPreview = false,
): BlockSubmenuItem[] {
  const section = sections.find((item) => item.name === sectionName);
  const siteParts = site ? [site] : [];

  return subsectionsOf(section).flatMap((subsection): BlockSubmenuItem[] => {
    const title = (subsection.title ?? '').trim();

    if (title === '' || (subsection['@attributes']?.published ?? '1') !== '1') {
      return [];
    }

    return [
      {
        title,
        href: sitePath([...siteParts, sectionName, subsection.name], isPreview),
        subsection: subsection.name,
        current: subsection.name === currentSubsection,
      },
    ];
  });
}

/**
 * The "Built with Berta.me" credit at the end of the footer, as BertaCopyright on the server has it. The editor shows
 * it in English; the site in the site's language.
 */
export interface BertaCredit {
  html: string;
  /** Where the setting that hides it is, none when the site can't hide it */
  hiddenBy: string | null;
}

const BERTA_CREDIT_HTML =
  'Built with <a href="https://www.berta.me/" target="_blank" title="Create your own website with Berta.me in minutes!">Berta.me</a>';

/**
 * The credit, or null when the site hides it. Sites whose plan lets them hide it have the setting for it.
 */
export function toBertaCredit(
  settings: SettingsGroupModel[] | undefined,
  config: { [group: string]: SettingGroupConfigModel } | undefined,
): BertaCredit | null {
  const group = config?.['settings'];
  const setting = group?.['hideBertaCopyright'];

  if (
    setting &&
    settingOf(settings, 'settings', 'hideBertaCopyright') === 'yes'
  ) {
    return null;
  }

  return {
    html: BERTA_CREDIT_HTML,
    hiddenBy: setting
      ? ['Settings', group._.title, setting.title]
          .filter((title) => !!title)
          .join(' › ')
      : null,
  };
}

/** A text setting of the site, none before its settings load */
function settingOf(
  settings: SettingsGroupModel[] | undefined,
  group: string,
  slug: string,
): string | undefined {
  const value = settings
    ?.find((settingGroup) => settingGroup.slug === group)
    ?.settings.find((setting) => setting.slug === slug)?.value;

  return typeof value === 'string' ? value : undefined;
}

/**
 * The sections a menu links to: the published ones with a title, the first of them only if the navigation settings
 * show it. The site's first section is at its front. A section that is an external link links to its address, if
 * that is safe, in a new window unless it says otherwise.
 */
export function blockMenu(
  site: string,
  sections: SiteSectionStateModel[],
  currentSection: string | null,
  isPreview = false,
  isFirstSectionShown = true,
): BlockMenuItem[] {
  const siteParts = site ? [site] : [];
  const first = isFirstSectionShown ? null : firstSection(sections);

  return sections.flatMap((section, order): BlockMenuItem[] => {
    const title = (section.title ?? '').trim();
    const attributes = section['@attributes'] ?? {};

    if (!isInMenu(section) || section.name === first) {
      return [];
    }

    if (attributes.type === 'external_link') {
      const link = (section.link ?? '').trim();

      if (link === '' || !isSafeLink(link)) {
        return [];
      }

      return [
        {
          title,
          href: link,
          section: null,
          target:
            section.target === '_self' || section.target === '_blank'
              ? section.target
              : '_blank',
          current: section.name === currentSection,
        },
      ];
    }

    return [
      {
        title,
        href: sitePath(
          order === 0 ? siteParts : [...siteParts, section.name],
          isPreview,
        ),
        section: section.name,
        target: null,
        current: section.name === currentSection,
      },
    ];
  });
}

/** The name of the first section a menu can link to, as the navigation settings mean the first section */
function firstSection(sections: SiteSectionStateModel[]): string | null {
  return sections.find(isInMenu)?.name ?? null;
}

/** Whether a menu can link to the section: a published one with a title, not the shopping cart */
function isInMenu(section: SiteSectionStateModel): boolean {
  const attributes = section['@attributes'] ?? {};

  return (
    (section.title ?? '').trim() !== '' &&
    (attributes.published ?? '1') === '1' &&
    attributes.type !== 'shopping_cart'
  );
}

/** An address on the site, ending in a slash, as Helpers::sitePath makes it */
function sitePath(parts: string[], isPreview = false): string {
  return (
    '/' +
    (parts.length ? parts.join('/') + '/' : '') +
    (isPreview ? '?preview=1' : '')
  );
}
