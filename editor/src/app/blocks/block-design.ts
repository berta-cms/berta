import {
  SettingGroupConfigModel,
  SettingsGroupModel,
} from '../shared/interfaces';

/** A CSS custom property on .bb-site and the value a design setting gives it */
export interface BlockDesignProperty {
  property: string;
  value: string;
}

type TemplateConfig = { [group: string]: SettingGroupConfigModel };

/**
 * The CSS custom properties of the design settings, as style.css.php writes them: each setting sets the properties
 * its `css` names to its value, or to its default when it has none. A font family and a Google font of a group set
 * the same property, to the Google font's family if there is one.
 */
export function blockDesignProperties(
  config: TemplateConfig | undefined,
  settings: SettingsGroupModel[] | undefined,
): BlockDesignProperty[] {
  const valueOf = (group: string, slug: string): string => {
    const value = settings
      ?.find((settingGroup) => settingGroup.slug === group)
      ?.settings.find((setting) => setting.slug === slug)?.value;
    const text =
      typeof value === 'string' || typeof value === 'number'
        ? String(value).trim()
        : '';

    return text !== '' ? text : String(config?.[group]?.[slug]?.default ?? '');
  };
  const fontOf = (group: string): string => {
    const googleFont = valueOf(group, 'googleFont');

    return googleFont !== ''
      ? googleFont.split(':')[0]
      : valueOf(group, 'fontFamily');
  };

  return Object.entries(config ?? {}).flatMap(([group, groupConfig]) =>
    Object.entries(groupConfig).flatMap(([slug, setting]) =>
      slug === '_'
        ? []
        : (setting.css ?? []).map(({ property }) => ({
            property,
            value:
              slug === 'fontFamily' || slug === 'googleFont'
                ? fontOf(group)
                : valueOf(group, slug),
          })),
    ),
  );
}

/** The Google fonts the design settings name, as family:variants */
export function blockGoogleFonts(
  settings: SettingsGroupModel[] | undefined,
): string[] {
  const fonts = (settings ?? []).flatMap((group) =>
    group.settings.flatMap((setting) =>
      setting.slug.endsWith('googleFont') &&
      typeof setting.value === 'string' &&
      setting.value.trim() !== ''
        ? [setting.value.trim()]
        : [],
    ),
  );

  return [...new Set(fonts)];
}
