import {
  SettingConfigGroupResponse,
  SettingGroupConfigModel,
  SettingConfigModel,
  SettingConfigResponse,
} from '../../shared/interfaces';

/**
 * Keyed by template slug, e.g. `default` or `messy-0.4.2`.
 */
export interface SiteTemplatesStateModel {
  [templateSlug: string]: TemplateSiteModel;
}

export interface TemplateSiteModel {
  templateConf: {
    [settingGroupSlug: string]: SettingGroupConfigModel;
  };
  sectionTypes: SiteTemplateSectionTypesModel;
  translations: TemplateTranslationsModel;
}

/**
 * A template's translations by group; a template may leave out any group.
 */
export interface TemplateTranslationsModel {
  [groupSlug: string]:
    | {
        [slug: string]: string;
      }
    | undefined;
}

export interface SiteTemplateSectionTypesModel {
  [sectionTypeSlug: string]: {
    title: string;
    params?: {
      [paramSlug: string]: SettingConfigModel;
    };
    [k: string]: any;
  };
}

/* Response: */
/**
 * Keyed by template slug, e.g. `default` or `messy-0.4.2`.
 */
export interface SiteTemplatesResponseModel {
  [templateSlug: string]: TemplateModelResponse;
}

export interface TemplateModelResponse {
  templateConf: TemplateConfResponse;
  sectionTypes: SiteTemplateSectionTypesResponse;
  translations: TemplateTranslationsResponse;
}

export interface TemplateConfResponse {
  [settingGroupSlug: string]: SettingConfigGroupResponse;
}

export interface SiteTemplateSectionTypesResponse {
  [sectionTypeSlug: string]: {
    title: string;
    params?: {
      [paramSlug: string]: SettingConfigResponse;
    };
    [k: string]: any;
  };
}

export interface TemplateTranslationsResponse {
  [groupSlug: string]: {
    [slug: string]: string;
  };
}
