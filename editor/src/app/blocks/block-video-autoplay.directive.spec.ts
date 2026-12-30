import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BlockVideoAutoplayDirective } from './block-video-autoplay.directive';

@Component({
  template: `<video [bbAutoplay]="autoplay()" [bbPoster]="poster()"></video>`,
  standalone: false,
})
class HostComponent {
  readonly autoplay = signal(false);
  readonly poster = signal<string | null>(null);
}

describe('BlockVideoAutoplayDirective', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<HostComponent>>;
  let play: jasmine.Spy;
  let load: jasmine.Spy;
  let video: HTMLVideoElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [HostComponent, BlockVideoAutoplayDirective],
    });
    fixture = TestBed.createComponent(HostComponent);
    video = fixture.nativeElement.querySelector('video');
    play = spyOn(video, 'play').and.resolveTo();
    load = spyOn(video, 'load');
    fixture.detectChanges();
  });

  it('plays the video, muted, when autoplay is switched on, and loads it again when it is switched off', () => {
    expect([play.calls.count(), load.calls.count()]).toEqual([0, 0]);

    fixture.componentInstance.autoplay.set(true);
    fixture.detectChanges();
    expect([play.calls.count(), video.muted]).toEqual([1, true]);

    fixture.componentInstance.autoplay.set(false);
    fixture.detectChanges();
    expect([play.calls.count(), load.calls.count()]).toEqual([1, 1]);
  });

  it('loads a video that is not playing again when its poster changes, so the poster shows', () => {
    fixture.componentInstance.poster.set('still.jpg');
    fixture.detectChanges();
    expect(load.calls.count()).toBe(1);

    // A playing video goes on playing
    fixture.componentInstance.autoplay.set(true);
    fixture.detectChanges();
    fixture.componentInstance.poster.set('other.jpg');
    fixture.detectChanges();
    expect([play.calls.count(), load.calls.count()]).toEqual([2, 1]);
  });
});
