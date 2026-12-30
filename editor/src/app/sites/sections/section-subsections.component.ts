import {
  afterNextRender,
  Component,
  inject,
  EventEmitter,
  Input,
  Output,
  QueryList,
  ViewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { Store } from '@ngxs/store';
import { AppState } from '../../app-state/app.state';
import { SiteSectionsState } from './sections-state/site-sections.state';
import { InlineTextInputComponent } from '../../inputs/inline-text-input.component';
import { PopupService } from '../../popup/popup.service';
import { subsectionsOf } from '../../blocks/block-site';
import {
  SiteSectionStateModel,
  SiteSubsectionModel,
} from './sections-state/site-sections-state.model';
import {
  CreateSubsectionAction,
  DeleteSubsectionAction,
  OrderSubsectionsAction,
  SubsectionField,
  UpdateSubsectionAction,
} from './sections-state/site-sections.actions';
import {
  SubsectionKey,
  SubsectionsSidebarService,
} from './subsections-sidebar.service';

/**
 * The subsections of a section of the blocks template, listed under the section's row while unfolded, with a button
 * to add one: each is shown
 * at `/<section>/<subsection>/` and in the section's submenu. Clicking one's title shows it in the canvas; they are
 * added, renamed, published, dragged into order and deleted here, and their SEO fields are in their settings. A row
 * shows its buttons only while it is shown in the canvas, hovered, focused or open.
 */
@Component({
  selector: 'berta-section-subsections',
  template: `
    @if (unfolded) {
      <div class="subsections">
        @if (subsections.length > 0) {
          <div
            class="subsection-list"
            cdkDropList
            (cdkDropListDropped)="onDrop($event)"
          >
            @for (subsection of subsections; track subsection.name) {
              <div
                class="subsection"
                cdkDrag
                cdkDragPreviewContainer="parent"
                [class.is-open]="isOpen(subsection)"
                [class.is-expanded]="expanded === subsection.name"
                [class.is-unpublished]="!isPublished(subsection)"
              >
                <div class="subsection-head">
                  <berta-inline-text-input
                    class="clickable-text"
                    [value]="subsection.title ?? ''"
                    placeholder="Subsection title"
                    (inputFocus)="inputFocus.emit($event)"
                    (update)="update(subsection, 'title', $event)"
                    (textClick)="open(subsection.name)"
                  ></berta-inline-text-input>
                  <div class="subsection-buttons">
                    <button
                      type="button"
                      [attr.title]="
                        isPublished(subsection) ? 'Unpublish' : 'Publish'
                      "
                      (click)="
                        update(
                          subsection,
                          'published',
                          !isPublished(subsection)
                        )
                      "
                    >
                      <berta-icon-publish
                        [published]="isPublished(subsection)"
                      ></berta-icon-publish>
                    </button>
                    <button
                      type="button"
                      title="delete"
                      class="delete"
                      (click)="delete(subsection)"
                    >
                      <bt-icon-delete></bt-icon-delete>
                    </button>
                    <button
                      type="button"
                      title="settings"
                      [class.active]="expanded === subsection.name"
                      [attr.aria-expanded]="expanded === subsection.name"
                      (click)="toggleSettings(subsection)"
                    >
                      <bt-icon-settings></bt-icon-settings>
                    </button>
                  </div>
                </div>
                @if (expanded === subsection.name) {
                  <div class="subsection-settings">
                    <berta-long-text-input
                      label="SEO title"
                      [value]="subsection.seoTitle"
                      (inputFocus)="inputFocus.emit($event)"
                      (update)="update(subsection, 'seoTitle', $event)"
                    ></berta-long-text-input>
                    <berta-long-text-input
                      label="SEO description"
                      [value]="subsection.seoDescription"
                      (inputFocus)="inputFocus.emit($event)"
                      (update)="update(subsection, 'seoDescription', $event)"
                    ></berta-long-text-input>
                  </div>
                }
              </div>
            }
          </div>
        }
        <button type="button" class="add-subsection" (click)="add()">
          <span aria-hidden="true">+</span> Add subsection
        </button>
      </div>
    }
  `,
  standalone: false,
})
export class SectionSubsectionsComponent {
  @Input({ required: true }) section!: SiteSectionStateModel;
  /** Whether the subsections are listed, or folded away under the section's row */
  @Input() unfolded = false;
  @Output() inputFocus = new EventEmitter<boolean>();

  @ViewChildren(InlineTextInputComponent)
  titleInputs!: QueryList<InlineTextInputComponent>;

  private readonly store = inject(Store);
  private readonly sidebar = inject(SubsectionsSidebarService);
  private readonly shownSection = toSignal(
    this.store.select(AppState.getSection),
  );
  private readonly shownSubsection = toSignal(
    this.store.select(AppState.getSubsection),
  );

  constructor(
    private router: Router,
    private popupService: PopupService,
  ) {
    afterNextRender(() => this.focusPendingTitle());
  }

  /** The subsection whose settings are open, of this section */
  get expanded(): string | null {
    const key = this.sidebar.expanded();

    return key && this.isOfThisSection(key) ? key.subsection : null;
  }

  get subsections(): SiteSubsectionModel[] {
    return subsectionsOf(this.section);
  }

  /** The section's subsections as the state has them now, before the section given to this component follows */
  private savedSubsections(): SiteSubsectionModel[] {
    return subsectionsOf(
      this.store
        .selectSnapshot(SiteSectionsState.getCurrentSiteSections)
        .find((section) => section.name === this.section.name),
    );
  }

  isPublished(subsection: SiteSubsectionModel): boolean {
    return (subsection['@attributes']?.published ?? '1') === '1';
  }

  /** Whether the canvas shows the subsection */
  isOpen(subsection: SiteSubsectionModel): boolean {
    return (
      this.shownSection() === this.section.name &&
      this.shownSubsection() === subsection.name
    );
  }

  /** Shows the subsection in the canvas, or the section itself for null */
  open(subsection: string | null, replaceUrl = false) {
    this.router.navigate([], {
      queryParams: {
        site: this.section.site_name || null,
        section: this.section.name,
        subsection,
      },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  /** Opens or closes the subsection's settings; opening them closes any other settings in the sidebar */
  toggleSettings(subsection: SiteSubsectionModel) {
    if (this.expanded === subsection.name) {
      this.sidebar.expanded.set(null);

      return;
    }

    this.sidebar.expanded.set(this.keyOf(subsection.name));
    this.router.navigate(['/sections'], { queryParamsHandling: 'preserve' });
  }

  /** Adds an untitled subsection, lists it, shows it in the canvas and puts the cursor in its title */
  add() {
    const names = this.subsections.map((subsection) => subsection.name);

    this.store
      .dispatch(
        new CreateSubsectionAction(this.section.site_name, this.section.name),
      )
      .subscribe({
        next: () => {
          const subsections = this.savedSubsections();
          const index = subsections.findIndex(
            (subsection) => !names.includes(subsection.name),
          );

          if (index < 0) {
            return;
          }

          this.sidebar.pendingTitleFocus = this.keyOf(subsections[index].name);
          this.sidebar.setUnfolded(
            this.section.site_name,
            this.section.name,
            true,
          );
          this.open(subsections[index].name);
        },
        error: (error) => console.error(error),
      });
  }

  /** Puts the cursor in the title of a subsection just added, once its row shows */
  private focusPendingTitle() {
    const key = this.sidebar.pendingTitleFocus;
    const index =
      key && this.isOfThisSection(key)
        ? this.subsections.findIndex((item) => item.name === key.subsection)
        : -1;

    if (index >= 0) {
      this.sidebar.pendingTitleFocus = null;
      this.titleInputs.get(index)?.startEditing();
    }
  }

  private keyOf(subsection: string): SubsectionKey {
    return {
      site: this.section.site_name,
      section: this.section.name,
      subsection,
    };
  }

  private isOfThisSection(key: SubsectionKey): boolean {
    return (
      key.site === this.section.site_name && key.section === this.section.name
    );
  }

  /**
   * Changes a field of the subsection. A new title renames the subsection; the canvas goes on showing it under its
   * new name, and its settings stay open.
   */
  update(
    subsection: SiteSubsectionModel,
    field: SubsectionField,
    value: string | boolean,
  ) {
    const index = this.subsections.indexOf(subsection);
    const wasOpen = this.isOpen(subsection);

    this.store
      .dispatch(
        new UpdateSubsectionAction(
          this.section.site_name,
          this.section.name,
          subsection.name,
          field,
          value,
        ),
      )
      .subscribe({
        next: () => {
          const newName = this.savedSubsections()[index]?.name;

          if (!newName || newName === subsection.name) {
            return;
          }

          if (this.expanded === subsection.name) {
            this.sidebar.expanded.set(this.keyOf(newName));
          }

          if (wasOpen) {
            this.open(newName, true);
          }
        },
        error: (error) => console.error(error),
      });
  }

  delete(subsection: SiteSubsectionModel) {
    this.popupService.showPopup({
      type: 'warn',
      content:
        'Are you sure you want to delete this subsection? Its blocks are deleted too.',
      showOverlay: true,
      actions: [
        {
          type: 'primary',
          label: 'OK',
          callback: (popupService) => {
            const wasOpen = this.isOpen(subsection);

            this.store
              .dispatch(
                new DeleteSubsectionAction(
                  this.section.site_name,
                  this.section.name,
                  subsection.name,
                ),
              )
              .subscribe({
                next: () => {
                  if (wasOpen) {
                    this.open(null, true);
                  }
                },
                error: (error) => console.error(error),
              });

            popupService.closePopup();
          },
        },
        {
          label: 'Cancel',
        },
      ],
    });
  }

  onDrop(event: CdkDragDrop<unknown>) {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const names = this.subsections.map((subsection) => subsection.name);

    moveItemInArray(names, event.previousIndex, event.currentIndex);
    this.store.dispatch(
      new OrderSubsectionsAction(
        this.section.site_name,
        this.section.name,
        names,
      ),
    );
  }
}
