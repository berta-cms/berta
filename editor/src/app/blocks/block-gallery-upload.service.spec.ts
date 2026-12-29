import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';
import { Subject, of } from 'rxjs';

import { FileUploadService } from '../sites/shared/file-upload.service';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';
import { Block, BlockDocRef } from './blocks-state/blocks-state.model';

const WORKS: BlockDocRef = { site: '', section: 'works' };

describe('BlockGalleryUploadService', () => {
  let gallery: Block;
  let uploads: { file: File; answer: Subject<object> }[];
  let dispatch: jasmine.Spy;
  let service: BlockGalleryUploadService;

  const file = (name: string) => new File(['x'], name);

  beforeEach(() => {
    gallery = {
      id: 'g',
      type: 'core/gallery',
      attrs: { items: [{ src: 'a.jpg', width: 1, height: 1 }] },
    };
    uploads = [];
    dispatch = jasmine.createSpy('dispatch');

    TestBed.configureTestingModule({
      providers: [
        {
          provide: Store,
          useValue: {
            selectSnapshot: (selector: (state: object) => unknown) =>
              selector({
                blocks: {
                  '': {
                    'section:works': {
                      version: 1,
                      rev: 1,
                      undo: [],
                      redo: [],
                      blocks: [gallery],
                    },
                  },
                },
              }),
            dispatch,
          },
        },
        {
          provide: FileUploadService,
          useValue: {
            upload: (_url: string, data: { file: File }) => {
              const answer = new Subject<object>();

              uploads.push({ file: data.file, answer });

              return answer;
            },
          },
        },
      ],
    });
    service = TestBed.inject(BlockGalleryUploadService);
  });

  it('uploads files one after the other and adds each after the files the gallery has by then', () => {
    service.addFiles(WORKS, 'g', [file('b.jpg'), file('c.mp4')]);

    expect(uploads.map((upload) => upload.file.name)).toEqual(['b.jpg']);
    expect(service.uploading()).toEqual(['/section:works/g']);

    uploads[0].answer.next({ src: 'b.jpg', width: 2, height: 3 });
    uploads[0].answer.complete();

    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'g', {
        items: [
          { src: 'a.jpg', width: 1, height: 1 },
          { src: 'b.jpg', width: 2, height: 3 },
        ],
      }),
    );

    // Meanwhile the first file was removed in the gallery editor
    gallery = {
      ...gallery,
      attrs: { items: [{ src: 'b.jpg', width: 2, height: 3 }] },
    };
    uploads[1].answer.next({ src: 'c.mp4', type: 'video' });
    uploads[1].answer.complete();

    expect(dispatch.calls.mostRecent().args[0]).toEqual(
      new UpdateBlockAttrsAction(WORKS, 'g', {
        items: [
          { src: 'b.jpg', width: 2, height: 3 },
          { src: 'c.mp4', type: 'video' },
        ],
      }),
    );
    expect(service.uploading()).toEqual([]);
  });

  it('leaves out a refused file, says why, and still uploads the others', () => {
    service.addFiles(WORKS, 'g', [file('big.jpg'), file('b.jpg')]);

    uploads[0].answer.error(
      new HttpErrorResponse({
        status: 422,
        error: { errors: { file: ['The file is too large.'] } },
      }),
    );
    uploads[1].answer.next({ src: 'b.jpg', width: 2, height: 3 });
    uploads[1].answer.complete();

    expect(service.errors()).toEqual({
      '/section:works/g': ['big.jpg: The file is too large.'],
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(service.uploading()).toEqual([]);
  });

  it('forgets the reasons of earlier refusals when files are added again', () => {
    service.addFiles(WORKS, 'g', [file('big.jpg')]);
    uploads[0].answer.error(
      new HttpErrorResponse({
        status: 500,
        error: { message: 'Server error' },
      }),
    );

    expect(service.errors()['/section:works/g']).toEqual([
      'big.jpg: Server error',
    ]);

    service.addFiles(WORKS, 'g', [file('b.jpg')]);

    expect(service.errors()).toEqual({});
  });

  it('keeps the width and height a video file has, as the server does not read videos', () => {
    const videoSize = spyOn(service, 'videoSize').and.returnValue(
      of({ width: 1280, height: 720 }),
    );
    const video = new File(['x'], 'd.mp4', { type: 'video/mp4' });

    service.addFiles(WORKS, 'g', [video]);
    uploads[0].answer.next({ src: 'd.mp4', type: 'video' });

    expect(videoSize).toHaveBeenCalledWith(video);
    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'g', {
        items: [
          { src: 'a.jpg', width: 1, height: 1 },
          { src: 'd.mp4', type: 'video', width: 1280, height: 720 },
        ],
      }),
    );
  });

  it('reads no size from a file that is no video', (done) => {
    service.videoSize(file('b.jpg')).subscribe((size) => {
      expect(size).toBeNull();
      done();
    });
  });

  it("uploads an image as a video's poster", () => {
    gallery = {
      ...gallery,
      attrs: { items: [{ src: 'v.mp4', type: 'video' }] },
    };

    service.setPoster(WORKS, 'g', 'v.mp4', file('p.jpg'));
    uploads[0].answer.next({ src: 'p.jpg', width: 2, height: 3 });

    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(WORKS, 'g', {
        items: [{ src: 'v.mp4', type: 'video', poster: 'p.jpg' }],
      }),
    );
  });

  it('adds nothing to a gallery that is no longer there', () => {
    service.addFiles(WORKS, 'gone', [file('b.jpg')]);
    uploads[0].answer.next({ src: 'b.jpg', width: 2, height: 3 });
    uploads[0].answer.complete();

    expect(dispatch).not.toHaveBeenCalled();
  });
});
