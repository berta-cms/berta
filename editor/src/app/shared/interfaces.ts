export interface SettingsGroupModel {
  slug: string;
  settings: SettingModel[];
}

export interface SettingModel {
  slug: string;
  /**
   * Settings with children hold their rows, each row a list of child settings.
   */
  value: string | number | boolean | SettingModel[][];
}

export interface SettingChildModel {
  config: SettingConfigModel;
  setting: SettingModel;
}

export interface SettingGroupConfigModel {
  // The group's own config: its title, and whether it's shown
  _: {
    title?: string;
    invisible?: boolean;
    [k: string]: any;
  };
  [settingSlug: string]: SettingConfigModel;
}

export interface SettingConfigModel {
  default?: null | string | number | boolean;
  description?: string;
  tip?: string;
  title?: string;
  placeholder?: string;
  enabledOnUpdate?: boolean;
  format?:
    | 'text'
    | 'url'
    | 'longtext'
    | 'richtext'
    | 'select'
    | 'fontselect'
    | 'toggle'
    | 'icon'
    | 'icon-readonly'
    | 'image'
    | 'color'
    | 'route'
    | 'action'
    | boolean;
  values?: Array<{
    title: string;
    value: string | number;
  }>;
  css?: Array<{
    selector: string;
    property: string;
    breakpoint?: string;
    important?: boolean;
    template?: string;
    value?: string;
  }>;
  html_entities?: boolean;
  css_units?: boolean;
  min_width?: number | string;
  min_height?: number | string;
  max_width?: number | string;
  max_height?: number | string;
  allow_blank?: boolean;
  validation?: string;
  link?: boolean;
  validator?: 'GoogleAnalytics' | string;
  children?: { [k: string]: SettingConfigModel };
  requires_feature?: string;
  [k: string]: any;
}

/* responses */
export interface SettingGroupResponse {
  [setting: string]: string | number | null | boolean;
}

export interface SettingConfigGroupResponse {
  // The group's own config: its title, and whether it's shown
  _: {
    title?: string;
    invisible?: boolean;
    [k: string]: any;
  };
  [settingSlug: string]: SettingConfigResponse;
}

export interface SettingConfigResponse {
  default?: null | string | number | boolean;
  description?: string;
  tip?: string;
  title?: string;
  format?:
    | 'text'
    | 'longtext'
    | 'select'
    | 'fontselect'
    | 'toggle'
    | 'icon'
    | 'image'
    | 'color'
    | boolean;
  values?:
    | (string | number)[]
    | {
        [k: string]: string | number;
      };
  html_entities?: boolean;
  css_units?: boolean;
  min_width?: number | string;
  min_height?: number | string;
  max_width?: number | string;
  max_height?: number | string;
  allow_blank?: boolean;
  validation?: string;
  link?: boolean;
  validator?: 'GoogleAnalytics' | string;
  children?: { [k: string]: SettingConfigModel };
  [k: string]: any;
}
