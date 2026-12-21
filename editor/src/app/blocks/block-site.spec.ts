import { SiteSectionStateModel } from '../sites/sections/sections-state/site-sections-state.model';
import { SettingsGroupModel } from '../shared/interfaces';
import {
  BlockMenuItem,
  BlockSubmenuItem,
  toBertaCredit,
  toBlockSite,
} from './block-site';
import fixtures from './block-menu.fixtures.json';

interface MenuCase {
  name: string;
  site: string;
  current: string;
  preview: boolean;
  navigation?: { [slug: string]: string };
  subsection?: string;
  sections: SiteSectionStateModel[];
  menu: BlockMenuItem[];
  submenu?: BlockSubmenuItem[];
  titleHidden?: boolean;
  menuHidden?: boolean;
}

/** The site's settings, as the editor's state has them */
function settings(
  siteHeading: string | null,
  navigation: { [slug: string]: string } = {},
): SettingsGroupModel[] {
  return [
    {
      slug: 'siteTexts',
      settings:
        siteHeading === null
          ? []
          : [{ slug: 'siteHeading', value: siteHeading }],
    },
    {
      slug: 'navigation',
      settings: Object.entries(navigation).map(([slug, value]) => ({
        slug,
        value,
      })),
    },
  ];
}

describe('toBlockSite', () => {
  // The cases the server's tests check too (BlockRenderServiceTest), so the canvas shows the same menu as the site
  for (const menuCase of fixtures.cases as unknown as MenuCase[]) {
    it(menuCase.name, () => {
      const site = toBlockSite(
        '/storage/media',
        menuCase.site,
        settings('Studio', menuCase.navigation),
        menuCase.sections,
        menuCase.current,
        menuCase.preview,
        menuCase.subsection ?? null,
      );

      expect(site.menu).toEqual(menuCase.menu);
      expect(site.submenu).toEqual(menuCase.submenu ?? []);
      expect(site.titleHidden).toBe(menuCase.titleHidden ?? false);
      expect(site.menuHidden).toBe(menuCase.menuHidden ?? false);
    });
  }

  it("has the site's heading as its title, and the address of its front", () => {
    const site = toBlockSite(
      '/storage/-sites/portfolio/media',
      'portfolio',
      settings(' Studio '),
      [],
      null,
    );

    expect(site.title).toBe('Studio');
    expect(site.homeLink).toBe('/portfolio/');
    expect(site.menu).toEqual([]);
  });

  it('has no title for a site without a heading, or before its settings load', () => {
    expect(
      toBlockSite('/storage/media', '', settings(null), [], null).title,
    ).toBe('');
    expect(toBlockSite('/storage/media', '', undefined, [], null).title).toBe(
      '',
    );
  });
});

describe('toBertaCredit', () => {
  const hideSetting = (value: string): SettingsGroupModel[] => [
    { slug: 'settings', settings: [{ slug: 'hideBertaCopyright', value }] },
  ];
  /** The settings config of a site whose plan lets it hide the credit */
  const config = {
    settings: {
      _: { title: 'Other settings' },
      hideBertaCopyright: {
        title: 'Hide copyrights',
        format: 'select' as const,
      },
    },
  };

  it('shows the credit with where the setting that hides it is', () => {
    expect(toBertaCredit(hideSetting('no'), config)).toEqual({
      html: jasmine.stringContaining(
        'Built with <a href="https://www.berta.me/"',
      ),
      hiddenBy: 'Settings › Other settings › Hide copyrights',
    });
  });

  it('hides the credit when the setting says so', () => {
    expect(toBertaCredit(hideSetting('yes'), config)).toBeNull();
  });

  it("shows the credit of a site that can't hide it, whatever its settings say", () => {
    expect(toBertaCredit(hideSetting('yes'), { settings: { _: {} } })).toEqual({
      html: jasmine.stringContaining('Berta.me'),
      hiddenBy: null,
    });
  });
});
