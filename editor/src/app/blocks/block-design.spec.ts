import {
  SettingConfigModel,
  SettingGroupConfigModel,
} from '../shared/interfaces';
import { blockDesignProperties, blockGoogleFonts } from './block-design';

describe('blockDesignProperties', () => {
  const css = (...properties: string[]) =>
    properties.map((property) => ({ selector: '.bb-site', property }));
  const config: { [group: string]: SettingGroupConfigModel } = {
    colors: {
      _: { title: 'Colors' },
      text: {
        format: 'color',
        default: '#222222',
        css: css('--bb-palette-text', '--bb-color-text'),
      } as SettingConfigModel,
      accent: {
        format: 'color',
        default: '#1f5eff',
        css: css('--bb-palette-accent'),
      } as SettingConfigModel,
    },
    generalFontSettings: {
      _: { title: 'General font settings' },
      fontFamily: {
        format: 'fontselect',
        default: 'Helvetica, Arial, sans-serif',
        css: css('--bb-font-body'),
      } as SettingConfigModel,
      googleFont: {
        format: 'text',
        default: '',
        css: css('--bb-font-body'),
      } as SettingConfigModel,
    },
    headingFontSettings: {
      _: { title: 'Heading font settings' },
      fontFamily: {
        format: 'fontselect',
        default: 'Georgia, serif',
        css: css('--bb-font-heading'),
      } as SettingConfigModel,
      googleFont: {
        format: 'text',
        default: '',
        css: css('--bb-font-heading'),
      } as SettingConfigModel,
    },
    css: {
      _: { title: 'Custom CSS' },
      customCSS: { format: 'longtext', default: '' } as SettingConfigModel,
    },
  };

  it('gives the properties each setting names its value, or its default when it has none, as style.css.php', () => {
    const properties = blockDesignProperties(config, [
      {
        slug: 'colors',
        settings: [
          { slug: 'text', value: '#000000' },
          { slug: 'accent', value: ' ' },
        ],
      },
      {
        slug: 'generalFontSettings',
        settings: [{ slug: 'googleFont', value: 'Open Sans:400,700' }],
      },
    ]);

    expect(properties).toEqual([
      { property: '--bb-palette-text', value: '#000000' },
      { property: '--bb-color-text', value: '#000000' },
      { property: '--bb-palette-accent', value: '#1f5eff' },
      { property: '--bb-font-body', value: 'Open Sans' },
      { property: '--bb-font-body', value: 'Open Sans' },
      { property: '--bb-font-heading', value: 'Georgia, serif' },
      { property: '--bb-font-heading', value: 'Georgia, serif' },
    ]);
  });

  it('gives nothing before the template config loads', () => {
    expect(blockDesignProperties(undefined, [])).toEqual([]);
  });
});

describe('blockGoogleFonts', () => {
  it('lists each Google font the settings name once', () => {
    expect(
      blockGoogleFonts([
        {
          slug: 'generalFontSettings',
          settings: [{ slug: 'googleFont', value: 'Open Sans:400,700' }],
        },
        {
          slug: 'headingFontSettings',
          settings: [
            { slug: 'googleFont', value: 'Open Sans:400,700' },
            { slug: 'fontFamily', value: 'Georgia' },
          ],
        },
        { slug: 'links', settings: [{ slug: 'googleFont', value: '' }] },
      ]),
    ).toEqual(['Open Sans:400,700']);
  });
});
