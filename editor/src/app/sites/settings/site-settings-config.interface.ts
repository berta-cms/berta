import {
  SettingConfigGroupResponse,
  SettingGroupConfigModel,
} from '../../shared/interfaces';

export interface SiteSettingsConfigStateModel {
  [settingGroupName: string]: SettingGroupConfigModel;
}

/* Responses */
export interface SiteSettingsConfigResponse {
  [settingGroupName: string]: SettingConfigGroupResponse;
}
