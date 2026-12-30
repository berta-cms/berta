import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';
import { Store } from '@ngxs/store';
import { of } from 'rxjs';

import { ProfileDropdownComponent } from './profile-dropdown.component';

describe('ProfileDropdownComponent', () => {
  function renderLinks(
    isBertaHosting: boolean | null,
    accountUrl: string | false,
  ): HTMLAnchorElement[] {
    const state = {
      app: { isBertaHosting },
      user: { name: 'owner', accountUrl },
    };
    TestBed.configureTestingModule({
      imports: [RouterModule],
      declarations: [ProfileDropdownComponent],
      providers: [
        provideRouter([]),
        {
          provide: Store,
          useValue: {
            select: (selector: (s: typeof state) => unknown) =>
              of(selector(state)),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ProfileDropdownComponent);
    fixture.detectChanges();

    return Array.from(fixture.nativeElement.querySelectorAll('a'));
  }

  it('links to the hosting account page on Berta hosting', () => {
    const links = renderLinks(true, 'https://hosting.test/settings/profile');

    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe(
      'https://hosting.test/settings/profile',
    );
  });

  it('has no account link on Berta hosting without an account url', () => {
    expect(renderLinks(true, false).length).toBe(0);
  });

  it("links to the editor's own account page when self-hosted", () => {
    const links = renderLinks(false, false);

    expect(links.length).toBe(1);
    expect(links[0].getAttribute('href')).toBe('/account');
  });

  it('has no account link until it is known whether the site is hosted', () => {
    expect(renderLinks(null, false).length).toBe(0);
  });
});
