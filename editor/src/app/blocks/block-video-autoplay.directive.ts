import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/**
 * Plays a video of the canvas, muted, while it's set to autoplay. A video that is already shown doesn't start by
 * itself when its `autoplay` attribute is added, as when the setting is switched on.
 *
 * A video that stops playing, or gets another poster frame, loads again, so it shows its start and its poster as the
 * site shows it before playing. A video that has played keeps showing its last frame otherwise, and no poster.
 */
@Directive({ selector: 'video[bbAutoplay]', standalone: false })
export class BlockVideoAutoplayDirective {
  private video: HTMLVideoElement = inject(ElementRef).nativeElement;

  readonly bbAutoplay = input(false);
  /** The poster frame's address, none for no poster */
  readonly bbPoster = input<string | null | undefined>();

  constructor() {
    let shown = false;

    effect(() => {
      const plays = this.bbAutoplay();

      this.bbPoster();

      if (plays) {
        this.video.muted = true;
        this.video.play().catch(() => {});
      } else if (shown) {
        this.video.load();
      }
      shown = true;
    });
  }
}
