import {
  Component,
  OnInit,
  OnDestroy,
  NgZone,
  inject,
  isDevMode,
} from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';

import { Subscription, Observable } from 'rxjs';
import {
  take,
  switchMap,
  mergeMap,
  filter,
  map,
  tap,
  distinctUntilChanged,
} from 'rxjs/operators';
import { Store, Actions, ofActionSuccessful } from '@ngxs/store';

import { AppHideOverlay, AppShowOverlay } from './app-state/app.actions';
import { AppState } from './app-state/app.state';
import { BlockGalleryEditorService } from './blocks/block-gallery-editor.service';
import {
  UserLoginAction,
  UserLogoutAction,
  SetUserNextUrlAction,
} from './user/user.actions';
import { UserState } from './user/user.state';
import { UserStateModel } from './user/user.state.model';
import { AppStateService } from './app-state/app-state.service';
import { SiteSettingsState } from './sites/settings/site-settings.state';

@Component({
  selector: 'berta-root',
  template: `
    <!--The content below is only a placeholder and can be replaced.-->
    <berta-header></berta-header>
    <main>
      <aside
        [class.fullscreen]="isSidebarFullscreen"
        [class.fullwidth]="isSidebarFullWidth"
        [style.display]="routeIsRoot ? 'none' : ''"
      >
        <!-- the sidebar -->
        <div class="scroll-wrap"><router-outlet></router-outlet></div>
        @if (!isSetupRoute) {
          <a href="#" (click)="closeSidebar($event)" class="close">
            <svg
              height="16"
              viewBox="0 0 16 16"
              width="16"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="m16 12.8754q0 .5387-.377104.9158l-1.83165 1.8317q-.377105.3771-.915825.3771-.538721 0-.915825-.3771l-3.959596-3.9596-3.959596 3.9596q-.3771043.3771-.9158249.3771-.5387205 0-.9158249-.3771l-1.83164982-1.8317q-.37710438-.3771-.37710438-.9158 0-.5387.37710438-.9158l3.95959592-3.9596-3.95959592-3.9596q-.37710438-.3771-.37710438-.9158 0-.5387.37710438-.9158l1.83164982-1.8317q.3771044-.3771.9158249-.3771.5387206 0 .9158249.3771l3.959596 3.9596 3.959596-3.9596q.377104-.3771.915825-.3771.53872 0 .915825.3771l1.83165 1.8317q.377104.3771.377104.9158 0 .5387-.377104.9158l-3.959596 3.9596 3.959596 3.9596q.377104.3771.377104.9158z"
                stroke-width=".013468"
              />
            </svg>
          </a>
        }
      </aside>
      <section>
        @if (isBlocksTemplate$ | async) {
          <div class="blocks-editor">
            <!-- A gallery's files show over the canvas, which stays under them as it was -->
            <div class="blocks-editor-canvas">
              <berta-block-canvas></berta-block-canvas>
              @if (galleryEditor.edited()) {
                <berta-block-gallery-editor></berta-block-gallery-editor>
              }
            </div>
            <berta-block-inspector></berta-block-inspector>
          </div>
        } @else {
          <berta-preview></berta-preview>
        }
      </section>
    </main>
    <div
      [style.display]="(showOverlay$ | async) ? '' : 'none'"
      class="overlay"
      (click)="hideOverlay()"
    ></div>
    <berta-popup></berta-popup>
    <berta-ai-assistant></berta-ai-assistant>
    <berta-server-requirements></berta-server-requirements>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        height: 100%;
      }

      /* The page never scrolls: the preview and the block editor's panels scroll inside it */
      main {
        flex-grow: 1;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }

      berta-header {
        display: block;
        position: relative;
        z-index: 3;
      }

      aside {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        height: 100%;
        width: 384px;
        z-index: 2;
        box-sizing: border-box;
      }

      aside.fullscreen {
        width: auto;
        height: auto;
        top: 5.05em;
        right: 1.3em;
        bottom: 1.3em;
        left: 1.3em;
        padding: 1.3em;
      }

      aside.fullwidth {
        right: 0;
        width: 100%;
        border: 0;
      }

      section {
        flex-grow: 1;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }

      /* The block canvas, and the inspector of its selected block at its right */
      .blocks-editor {
        flex-grow: 1;
        display: flex;
        min-height: 0;
      }

      .blocks-editor-canvas {
        position: relative;
        flex-grow: 1;
        display: flex;
        min-width: 0;
      }

      iframe {
        flex-grow: 1;
        width: 100%;
        height: 100%;
      }

      .overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
      }

      .scroll-wrap {
        display: block;
        overflow-x: hidden;
        height: 100%;
      }

      @media (min-width: 968px) {
        aside.fullscreen {
          left: 50%;
          right: auto;
          transform: translateX(-50%);
          width: 768px;
        }
      }
    `,
  ],
  standalone: false,
})
export class AppComponent implements OnInit, OnDestroy {
  readonly title = 'berta';
  routeIsRoot = true;
  isSidebarFullscreen = false;
  isSidebarFullWidth = false;
  isSetupRoute = false;
  readonly sidebarFullscreenRoutes = ['/themes', '/setup'];
  readonly sidebarFullWidthRoutes = ['/media', '/background-gallery'];

  user$: Observable<UserStateModel>;
  showOverlay$: Observable<boolean>;
  inputFocus$: Observable<boolean>;
  isLoggedIn$: Observable<boolean>;
  isSetup$: Observable<boolean>;
  isBlocksTemplate$: Observable<boolean>;
  readonly galleryEditor = inject(BlockGalleryEditorService);

  private loginSub!: Subscription;
  private logoutSub!: Subscription;
  private currentRouteUrl: string = '';
  private previousRouteUrl: string = '';

  constructor(
    private router: Router,
    private store: Store,
    private _ngZone: NgZone,
    private stateService: AppStateService,
    private actions$: Actions,
  ) {
    this.user$ = this.store.select((state) => state.user);
    this.showOverlay$ = this.store.select(AppState.getShowOverlay);
    this.inputFocus$ = this.store.select(AppState.getInputFocus);
    this.isLoggedIn$ = this.store.select(UserState.isLoggedIn);
    this.isSetup$ = this.store.select(AppState.isSetup);
    // A site on the blocks template is edited in the block canvas, other sites in the preview
    this.isBlocksTemplate$ = this.store
      .select(SiteSettingsState.getCurrentSiteTemplate)
      .pipe(
        map((template) => !!template?.startsWith('blocks-')),
        distinctUntilChanged(),
      );
  }

  ngOnInit() {
    this.currentRouteUrl = this.router.url;
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        map((event: NavigationEnd) => event.url.split('?')[0]),
        tap((url) => {
          this.previousRouteUrl = this.currentRouteUrl;
          this.currentRouteUrl = url;
          this.isSidebarFullscreen =
            this.sidebarFullscreenRoutes.indexOf(url) > -1;
          this.isSetupRoute = url === '/setup';
          this.isSidebarFullWidth = this.sidebarFullWidthRoutes.some(
            (route) => url.indexOf(route) === 0,
          );
          return (this.routeIsRoot = url === '/');
        }),
        mergeMap((url) =>
          this.store
            .select((state) => state.app)
            .pipe(
              map((state) => [url, state]),
              take(1),
            ),
        ),
        filter(([, state]) => {
          return this.routeIsRoot === state.showOverlay;
        }),
      )
      .subscribe(([url]) => {
        if (url !== '/') {
          this.showOverlay();
        } else {
          this.store.dispatch(new AppHideOverlay());
        }
      });

    // After login, navigate to users last location or the root
    this.loginSub = this.actions$
      .pipe(
        ofActionSuccessful(UserLoginAction),
        switchMap(() => this.store.select((state) => state.user).pipe(take(1))),
      )
      .subscribe((user: UserStateModel) => {
        if (user.nextUrl) {
          this.router.navigateByUrl(user.nextUrl);
          this.store.dispatch(new SetUserNextUrlAction(''));
        } else {
          this.router.navigate(['/']);
        }
      });

    // After logout navigate to login url
    this.logoutSub = this.actions$
      .pipe(ofActionSuccessful(UserLogoutAction))
      .subscribe(() => {
        this.router.navigate(['/login']);
      });

    this.isLoggedIn$.subscribe((isLoggedIn) => {
      let url = location.origin;

      if (isLoggedIn) {
        url += '/engine/editor/';
      }
    });

    // Navigate to the setup wizard if setup mode
    this.isSetup$.pipe(filter((isSetup) => isSetup)).subscribe(() => {
      this.router.navigate(['/setup'], { queryParamsHandling: 'preserve' });
    });

    // Navigate away from the setup wizard once setup mode ends (e.g. after a
    // reload following "Done!" — the URL still reads `/setup` at boot, since
    // that's what the browser last navigated to, until this corrects it)
    this.isSetup$.pipe(filter((isSetup) => !isSetup)).subscribe(() => {
      if (this.router.url.split('?')[0] === '/setup') {
        this.router.navigate(['/'], { queryParamsHandling: 'preserve' });
      }
    });

    this.user$.subscribe((user) => {
      if (user.helpcrunch) {
        window['helpcrunchSettings'] = {
          organization: user.helpcrunch.organization,
          appId: user.helpcrunch.appId,
          user: {
            user_id: user.helpcrunch.user_id,
            security_hash: user.helpcrunch.security_hash,
            email: user.helpcrunch.email,
            custom_data: {
              app: 'berta',
              user_id: user.helpcrunch.user_id,
            },
          },
        };

        if (window['HelpCrunch'] === undefined) {
          let helpcrunchScript = document.createElement('script');
          helpcrunchScript.type = 'text/javascript';
          helpcrunchScript.src = '/engine/js/helpcrunch.js';
          document.body.appendChild(helpcrunchScript);
        }
      }
    });

    if (isDevMode()) {
      /* add debugging helpers on `window.bt` while in dev mode */
      this.setDevUpHelper();
    }
  }

  hideOverlay() {
    if (this.isSetupRoute) {
      return;
    }

    this.inputFocus$
      .pipe(
        take(1),
        filter((isInputFocused) => !isInputFocused),
      )
      .subscribe(() => {
        this.store.dispatch(new AppHideOverlay());
        this.router.navigate(['/'], { queryParamsHandling: 'preserve' });
      });
  }

  closeSidebar(event: Event) {
    event.preventDefault();
    const routeUrl = this.previousRouteUrl || '/';
    this.router.navigate([routeUrl], { queryParamsHandling: 'preserve' });
  }

  showOverlay() {
    this.store.dispatch(new AppShowOverlay());
  }

  ngOnDestroy() {
    this.loginSub.unsubscribe();
    this.logoutSub.unsubscribe();
  }

  setDevUpHelper() {
    window['bt'] = {
      sync: (url: string, data: unknown, method: string) => {
        return new Observable((observer) => {
          this._ngZone.run(() => {
            this.stateService.sync(url, data, method).subscribe((res) => {
              observer.next(res);
              observer.complete();
            });
          });
        });
      },
    };
  }
}
