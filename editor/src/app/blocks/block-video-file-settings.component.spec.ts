import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';
import { Subject } from 'rxjs';

import { BlockMediaUploadService } from './block-media-upload.service';
import { BlockVideoFileSettingsComponent } from './block-video-file-settings.component';
import { BlockVideoUploadService } from './block-video-upload.service';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';
import { BlockDocRef } from './blocks-state/blocks-state.model';

const WORKS: BlockDocRef = { site: 'second-site', section: 'works' };

describe('BlockVideoFileSettingsComponent', () => {
  let dispatch: jasmine.Spy;
  let uploads: { site: string; file: File; answer: Subject<object> }[];
  let settings: BlockVideoFileSettingsComponent;

  beforeEach(() => {
    dispatch = jasmine.createSpy('dispatch');
    uploads = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: Store, useValue: { dispatch } },
        {
          provide: BlockMediaUploadService,
          useValue: {
            upload: (site: string, file: File) => {
              const answer = new Subject<object>();

              uploads.push({ site, file, answer });

              return answer;
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(BlockVideoFileSettingsComponent);

    fixture.componentRef.setInput('block', { doc: WORKS, blockId: 'v' });
    fixture.componentRef.setInput('src', 'film.mp4');
    fixture.componentRef.setInput('poster', '');
    settings = fixture.componentInstance;
  });

  it("uploads a chosen image as the poster, to the block's site", () => {
    const image = new File(['x'], 'still.jpg', { type: 'image/jpeg' });

    settings.updatePoster({ field: 'poster', value: image });
    uploads[0].answer.next({ src: 'still.jpg', width: 2, height: 1 });

    expect([uploads[0].site, uploads[0].file]).toEqual(['second-site', image]);
    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'v', { poster: 'still.jpg' }),
    );
  });

  it('says why a poster was refused, until the next one is chosen', () => {
    const image = new File(['x'], 'big.jpg', { type: 'image/jpeg' });

    settings.updatePoster({ field: 'poster', value: image });
    uploads[0].answer.error(
      new HttpErrorResponse({
        status: 422,
        error: { errors: { file: ['Too big.'] } },
      }),
    );

    expect(settings.posterError()).toBe('Too big.');
    expect(dispatch).not.toHaveBeenCalled();

    settings.updatePoster({ field: 'poster', value: image });

    expect(settings.posterError()).toBe('');
  });

  it('leaves the video without a poster when the poster is removed', () => {
    settings.updatePoster({ field: 'poster', value: '' });

    expect(uploads).toEqual([]);
    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'v', { poster: null }),
    );
  });

  it('uploads a chosen video to the block, replacing its file', () => {
    const video = new File(['x'], 'sea.mp4', { type: 'video/mp4' });

    settings.updateFile(video);
    expect(settings.uploading()).toBeTrue();
    uploads[0].answer.next({ src: 'sea.mp4', width: 4, height: 3 });
    uploads[0].answer.complete();

    expect([uploads[0].site, uploads[0].file]).toEqual(['second-site', video]);
    expect(settings.uploading()).toBeFalse();
    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'v', {
        src: 'sea.mp4',
        width: 4,
        height: 3,
      }),
    );
  });

  it('removes the file with its size, poster and the options only a file has, and why a file was refused', () => {
    settings.updateFile(new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
    expect(TestBed.inject(BlockVideoUploadService).error(WORKS, 'v')).not.toBe(
      '',
    );

    settings.updateFile('');

    expect(TestBed.inject(BlockVideoUploadService).error(WORKS, 'v')).toBe('');

    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'v', {
        src: null,
        width: null,
        height: null,
        poster: null,
        autoplay: null,
        loop: null,
      }),
    );
  });
});
