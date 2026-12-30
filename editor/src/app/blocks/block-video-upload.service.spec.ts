import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';
import { Subject } from 'rxjs';

import { BlockMediaUploadService } from './block-media-upload.service';
import { BlockVideoUploadService } from './block-video-upload.service';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';
import { BlockDocRef } from './blocks-state/blocks-state.model';

const WORKS: BlockDocRef = { site: '', section: 'works' };
const ABOUT: BlockDocRef = { site: '', section: 'about' };

describe('BlockVideoUploadService', () => {
  let dispatch: jasmine.Spy;
  let answers: Subject<object>[];
  let videoUploads: BlockVideoUploadService;

  beforeEach(() => {
    dispatch = jasmine.createSpy('dispatch');
    answers = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: Store, useValue: { dispatch } },
        {
          provide: BlockMediaUploadService,
          useValue: {
            upload: () => {
              const answer = new Subject<object>();

              answers.push(answer);

              return answer;
            },
          },
        },
      ],
    });
    videoUploads = TestBed.inject(BlockVideoUploadService);
  });

  it('gives an uploaded video to its block, with a size only when the file has one', () => {
    videoUploads.upload(
      WORKS,
      'v',
      new File(['x'], 'a.mp4', { type: 'video/mp4' }),
    );

    expect(videoUploads.isUploading(WORKS, 'v')).toBeTrue();
    // The same block id in another section is another block
    expect(videoUploads.isUploading(ABOUT, 'v')).toBeFalse();

    answers[0].next({ src: 'a.mp4' });
    answers[0].complete();

    expect(videoUploads.isUploading(WORKS, 'v')).toBeFalse();
    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'v', {
        src: 'a.mp4',
        width: null,
        height: null,
      }),
    );
  });

  it('refuses a file that is not an MP4 video without uploading it', () => {
    videoUploads.upload(
      WORKS,
      'v',
      new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
    );

    expect(answers).toEqual([]);
    expect(videoUploads.error(WORKS, 'v')).toBe(
      'A video block plays MP4 videos.',
    );
  });

  it("says why the server refused a video, until the block's next upload", () => {
    const video = new File(['x'], 'a.mp4', { type: 'video/mp4' });

    videoUploads.upload(WORKS, 'v', video);
    answers[0].error(
      new HttpErrorResponse({
        status: 422,
        error: { errors: { file: ['Too big.'] } },
      }),
    );

    expect(videoUploads.error(WORKS, 'v')).toBe('Too big.');
    expect(videoUploads.isUploading(WORKS, 'v')).toBeFalse();
    expect(dispatch).not.toHaveBeenCalled();

    videoUploads.upload(WORKS, 'v', video);

    expect(videoUploads.error(WORKS, 'v')).toBe('');
  });
});
