export interface PlanModel {
  id: string;
  name: string;
  features: string[];
}

export interface AppStateModel {
  setup: boolean;
  showOverlay: boolean;
  isLoading: boolean;
  inputFocused: boolean;
  site: string | null;
  section: string | null;
  tag: string | null;
  /** The subsection of the section the blocks template shows */
  subsection: string | null;
  urls: { [name: string]: string };
  forgotPasswordUrl: string;
  googleLoginUrl: string;
  facebookLoginUrl: string;
  /** null until the metadata is loaded */
  isBertaHosting: boolean | null;
  plans: PlanModel[];
  loginUrl: string;
  authenticateUrl: string;
  version: string;
  lastRoute: string;
  themes: string[];
  socialMediaIcons: { [key: string]: string };
  rowGalleryImageLimit: { [key: string]: number };
  gridImagePrefix: string;
}
