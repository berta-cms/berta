import { Injectable, signal } from '@angular/core';

/** A subsection of a section of a site */
export interface SubsectionKey {
  site: string;
  section: string;
  subsection: string;
}

/**
 * What the sections sidebar shows of subsections: which sections the user folded or unfolded, whose settings are
 * open and which title gets the cursor. Every change to the sections replaces the sections' components, so this is
 * kept here, not in them.
 */
@Injectable({ providedIn: 'root' })
export class SubsectionsSidebarService {
  /** The subsection whose settings are open; at most one, and none while a section's settings are open */
  readonly expanded = signal<SubsectionKey | null>(null);

  /** A subsection just added, whose title gets the cursor once its row shows */
  pendingTitleFocus: SubsectionKey | null = null;

  /** Sections the user folded (false) or unfolded (true), by site and section */
  private readonly folding = signal<{ [key: string]: boolean }>({});

  /**
   * Whether the section's subsections are listed: as the user last chose, else only while the canvas shows the
   * section
   */
  isUnfolded(site: string, section: string, isShown: boolean): boolean {
    return this.folding()[this.sectionKey(site, section)] ?? isShown;
  }

  setUnfolded(site: string, section: string, unfolded: boolean) {
    this.folding.update((folding) => ({
      ...folding,
      [this.sectionKey(site, section)]: unfolded,
    }));
  }

  private sectionKey(site: string, section: string): string {
    return `${site}/${section}`;
  }
}
