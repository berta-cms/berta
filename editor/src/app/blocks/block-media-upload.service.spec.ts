import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';

import { FileUploadService } from '../sites/shared/file-upload.service';
import {
  BlockMediaUploadService,
  uploadErrorReason,
} from './block-media-upload.service';

describe('BlockMediaUploadService', () => {
  let uploads: { url: string; data: object; answer: Subject<object> }[];
  let service: BlockMediaUploadService;

  beforeEach(() => {
    uploads = [];

    TestBed.configureTestingModule({
      providers: [
        {
          provide: FileUploadService,
          useValue: {
            upload: (url: string, data: object) => {
              const answer = new Subject<object>();

              uploads.push({ url, data, answer });

              return answer;
            },
          },
        },
      ],
    });
    service = TestBed.inject(BlockMediaUploadService);
  });

  it("uploads a file to the site's block media", () => {
    const image = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    const answers: object[] = [];

    service
      .upload('second-site', image)
      .subscribe((uploaded) => answers.push(uploaded));
    uploads[0].answer.next({ src: 'a.jpg', width: 2, height: 1 });

    expect(uploads[0].url).toBe('blockMediaUpload');
    expect(uploads[0].data).toEqual({ site: 'second-site', file: image });
    expect(answers).toEqual([{ src: 'a.jpg', width: 2, height: 1 }]);
  });

  it('gives a video the width and height read from its file, as the server does not read videos', () => {
    spyOn(service, 'videoSize').and.returnValue(
      of({ width: 1280, height: 720 }),
    );
    const answers: object[] = [];

    service
      .upload('', new File(['x'], 'd.mp4', { type: 'video/mp4' }))
      .subscribe((uploaded) => answers.push(uploaded));
    uploads[0].answer.next({ src: 'd.mp4', type: 'video' });

    expect(answers).toEqual([
      { src: 'd.mp4', type: 'video', width: 1280, height: 720 },
    ]);
  });

  it('uploads a video without a size when its size cannot be read', () => {
    spyOn(service, 'videoSize').and.returnValue(of(null));
    const answers: object[] = [];

    service
      .upload('', new File(['x'], 'd.mp4', { type: 'video/mp4' }))
      .subscribe((uploaded) => answers.push(uploaded));
    uploads[0].answer.next({ src: 'd.mp4', type: 'video' });

    expect(answers).toEqual([{ src: 'd.mp4', type: 'video' }]);
  });

  it('reads no size from a file that is no video', (done) => {
    service.videoSize(new File(['x'], 'b.jpg')).subscribe((size) => {
      expect(size).toBeNull();
      done();
    });
  });

  it("gives the API's reason for refusing a file, or the fallback", () => {
    const refused = (error: object) =>
      new HttpErrorResponse({ status: 422, error });

    expect(
      uploadErrorReason(
        refused({ errors: { file: ['Too big.'] }, message: 'Invalid.' }),
        'Failed.',
      ),
    ).toBe('Too big.');
    expect(uploadErrorReason(refused({ message: 'Invalid.' }), 'Failed.')).toBe(
      'Invalid.',
    );
    expect(uploadErrorReason(refused({}), 'Failed.')).toBe('Failed.');
  });
});
