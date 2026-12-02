import { SettingGroupConfigModel } from '../shared/interfaces';

/**
 * Settings flattened to `settings[groupSlug][settingSlug]`, the shape the
 * render services read site, template and shop settings in.
 */
export interface SettingsMap {
  [groupSlug: string]: { [settingSlug: string]: any };
}

/**
 * Setting configs by group, as in the template and shop settings configs.
 */
export interface SettingsConfigMap {
  [groupSlug: string]: SettingGroupConfigModel;
}
