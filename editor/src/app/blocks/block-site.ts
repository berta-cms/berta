import { SiteSectionStateModel } from '../sites/sections/sections-state/site-sections-state.model';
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
  /** The section a link to the site's own page opens, none for an external link */
  section: string | null;
  target: string | null;
  current: boolean;
}

/**
 * What blocks show of their site, as BlockSite on the server has it: the address of its block media, its title, the
 * address of its front page and the sections of its menu. The site's navigation settings can leave the first
 * section out of the menu, and hide the menu or the site title on the first section's page.
 */
export interface BlockSite {
  mediaUrl: string;
  title: string;
  homeLink: string;
  menu: BlockMenuItem[];
  /** Whether the navigation settings hide the site title on this page */
  titleHidden: boolean;
  /** Whether the navigation settings hide the menu on this page */
  menuHidden: boolean;
}

/**
 * The site as a page of a section shows it
 */
export function toBlockSite(
  mediaUrl: string,
  site: string,
  settings: SettingsGroupModel[] | undefined,
  sections: SiteSectionStateModel[],
  currentSection: string | null,
  isPreview = false,
): BlockSite {
  const isFirstSectionPage =
    currentSection !== null && firstSection(sections) === currentSection;

  return {
    mediaUrl,
    title: (settingOf(settings, 'siteTexts', 'siteHeading') ?? '').trim(),
    homeLink: sitePath(site ? [site] : [], isPreview),
    menu: blockMenu(
      site,
      sections,
      currentSection,
      isPreview,
      settingOf(settings, 'navigation', 'landingSectionVisible') !== 'no',
    ),
    titleHidden:
      isFirstSectionPage &&
      settingOf(settings, 'navigation', 'landingSectionPageHeadingVisible') ===
        'no',
    menuHidden:
      isFirstSectionPage &&
      settingOf(settings, 'navigation', 'landingSectionMenuVisible') === 'no',
  };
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
 * show it. The site's first section is its front page. A section that is an external link links to its address, if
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

/** A page's address on the site, ending in a slash, as Helpers::sitePath makes it */
function sitePath(parts: string[], isPreview = false): string {
  return (
    '/' +
    (parts.length ? parts.join('/') + '/' : '') +
    (isPreview ? '?preview=1' : '')
  );
}
