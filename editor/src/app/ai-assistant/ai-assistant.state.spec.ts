import { StateContext, Store } from '@ngxs/store';
import { of, throwError } from 'rxjs';

import { AppState } from '../app-state/app.state';
import {
  AiReplyReceivedAction,
  SendAiMessageAction,
  UndoAiMessageAction,
  ResolveAiApprovalAction,
} from './ai-assistant.actions';
import { AiAssistantService, AiChange } from './ai-assistant.service';
import { AiAssistantState, AiAssistantStateModel } from './ai-assistant.state';
import { SiteSectionStateModel } from '../sites/sections/sections-state/site-sections-state.model';
import { AiChangesMirrorService } from './ai-changes-mirror.service';

describe('AiAssistantState', () => {
  const CHANGE: AiChange = {
    change_id: '7',
    tool: 'create-section',
    subsite: '',
    kind: 'section',
    action: 'create',
    items: [],
  };
  const REFRESH = {
    site_data: { '': { sections: [] as SiteSectionStateModel[] } },
  };

  let model: AiAssistantStateModel;
  let context: StateContext<AiAssistantStateModel>;
  let service: jasmine.SpyObj<AiAssistantService>;
  let mirror: jasmine.Spy;
  let state: AiAssistantState;

  beforeEach(() => {
    localStorage.clear();
    model = {
      isOpen: true,
      messages: [],
      isLoading: false,
      undoingIndex: null,
      resolvingApprovalId: null,
      loadedSite: '',
      dailyLimitMessage: null,
      dailyUsage: null,
      pendingInput: null,
    };
    service = jasmine.createSpyObj('AiAssistantService', [
      'chat',
      'undo',
      'approve',
    ]);
    mirror = jasmine.createSpy('mirror').and.returnValue(of(null));
    state = new AiAssistantState(
      {
        selectSnapshot: (selector: unknown) =>
          selector === AppState.getSite ? '' : undefined,
      } as unknown as Store,
      service,
      { mirror } as unknown as AiChangesMirrorService,
    );
    context = {
      getState: () => model,
      patchState: (patch: Partial<AiAssistantStateModel>) => {
        model = { ...model, ...patch };
        return model;
      },
      dispatch: (action: unknown) => {
        if (action instanceof AiReplyReceivedAction) {
          state.replyReceived(context, action);
        }
        return of(null);
      },
    } as unknown as StateContext<AiAssistantStateModel>;
  });

  it('sends the message with the conversation, and adds the reply with the changes it made', () => {
    model.messages = [{ role: 'assistant', content: 'Hi', changes: [CHANGE] }];
    service.chat.and.returnValue(
      of({ reply: 'Added.', changes: [CHANGE], refresh: REFRESH }),
    );

    state
      .sendMessage(context, new SendAiMessageAction('Add a section'))
      .subscribe();

    expect(service.chat).toHaveBeenCalledWith(
      'Add a section',
      [{ role: 'assistant', content: 'Hi' }],
      '',
    );
    expect(mirror).toHaveBeenCalledWith([CHANGE], REFRESH);
    expect(model.messages[2]).toEqual({
      role: 'assistant',
      content: 'Added.',
      changes: [CHANGE],
    });
    expect(model.isLoading).toBeFalse();
    expect(
      JSON.parse(localStorage.getItem('berta_ai_chat_')!).messages.length,
    ).toBe(3);
  });

  it('adds a reply without changes as plain text', () => {
    service.chat.and.returnValue(
      of({
        reply: 'You have one section.',
        changes: [],
        refresh: { site_data: {} },
      }),
    );

    state
      .sendMessage(context, new SendAiMessageAction('What sections?'))
      .subscribe();

    expect(model.messages[1]).toEqual({
      role: 'assistant',
      content: 'You have one section.',
    });
  });

  it('puts the message back when the daily limit is reached', () => {
    service.chat.and.returnValue(
      throwError(() => ({ status: 429, error: { message: 'Limit reached.' } })),
    );

    state.sendMessage(context, new SendAiMessageAction('Hello')).subscribe();

    expect(model.messages).toEqual([]);
    expect(model.pendingInput).toBe('Hello');
    expect(model.dailyLimitMessage).toBe('Limit reached.');
  });

  it("undoes a reply's changes and shows them in the editor", () => {
    model.messages = [
      { role: 'assistant', content: 'Added.', changes: [CHANGE] },
    ];
    const undoChange = { ...CHANGE, change_id: '8', action: 'remove' };
    service.undo.and.returnValue(
      of({
        undone: ['7'],
        refusal: null,
        changes: [undoChange],
        refresh: REFRESH,
      }),
    );

    state.undoMessage(context, new UndoAiMessageAction(0)).subscribe();

    expect(service.undo).toHaveBeenCalledWith(['7']);
    expect(mirror).toHaveBeenCalledWith([undoChange], REFRESH);
    expect(model.messages[0]).toEqual(
      jasmine.objectContaining({ undone: true, changes: [] }),
    );
    expect(model.undoingIndex).toBeNull();
  });

  it('says why changes could not be undone, and keeps them to try again', () => {
    model.messages = [
      { role: 'assistant', content: 'Added.', changes: [CHANGE] },
    ];
    service.undo.and.returnValue(
      of({
        undone: [],
        refusal: 'It was changed since.',
        changes: [],
        refresh: { site_data: {} },
      }),
    );

    state.undoMessage(context, new UndoAiMessageAction(0)).subscribe();

    expect(model.messages[0]).toEqual(
      jasmine.objectContaining({
        undone: false,
        undoRefusal: 'It was changed since.',
        changes: [CHANGE],
      }),
    );
  });

  describe('deletes waiting for approval', () => {
    const APPROVAL = {
      id: 'A1',
      tool: 'delete-section',
      summary: 'Delete section "works"',
    };
    const DELETE: AiChange = {
      ...CHANGE,
      change_id: '9',
      tool: 'delete-section',
      action: 'delete',
    };

    beforeEach(() => {
      model.messages = [
        {
          role: 'assistant',
          content: 'Approve below.',
          approvals: [{ ...APPROVAL, status: 'pending' }],
        },
      ];
    });

    it('keeps the approvals of a reply as pending', () => {
      model.messages = [];
      service.chat.and.returnValue(
        of({
          reply: 'Approve below.',
          changes: [],
          approvals: [APPROVAL],
          refresh: { site_data: {} },
        }),
      );

      state
        .sendMessage(context, new SendAiMessageAction('Delete works'))
        .subscribe();

      expect(model.messages[1].approvals).toEqual([
        { ...APPROVAL, status: 'pending' },
      ]);
    });

    it('deletes on approval, shows it in the editor, and lets the reply undo it', () => {
      service.approve.and.returnValue(
        of({
          approved: true,
          error: null,
          changes: [DELETE],
          refresh: REFRESH,
        }),
      );

      state
        .resolveApproval(context, new ResolveAiApprovalAction(0, 'A1', true))
        .subscribe();

      expect(service.approve).toHaveBeenCalledWith('A1', true);
      expect(mirror).toHaveBeenCalledWith([DELETE], REFRESH);
      expect(model.messages[0].approvals![0].status).toBe('approved');
      expect(model.messages[0].changes).toEqual([DELETE]);
      expect(model.resolvingApprovalId).toBeNull();
    });

    it('keeps everything on rejection', () => {
      service.approve.and.returnValue(of({ approved: false }));

      state
        .resolveApproval(context, new ResolveAiApprovalAction(0, 'A1', false))
        .subscribe();

      expect(mirror).not.toHaveBeenCalled();
      expect(model.messages[0].approvals![0].status).toBe('rejected');
      expect(model.messages[0].changes).toBeUndefined();
    });

    it('tells when the approval expired', () => {
      service.approve.and.returnValue(throwError(() => ({ status: 404 })));

      state
        .resolveApproval(context, new ResolveAiApprovalAction(0, 'A1', true))
        .subscribe();

      expect(model.messages[0].approvals![0].status).toBe('expired');
    });

    it('shows why an approved delete failed', () => {
      service.approve.and.returnValue(
        of({
          approved: true,
          error: 'Section "works" not found.',
          changes: [],
          refresh: { site_data: {} },
        }),
      );

      state
        .resolveApproval(context, new ResolveAiApprovalAction(0, 'A1', true))
        .subscribe();

      expect(model.messages[0].approvals![0]).toEqual(
        jasmine.objectContaining({
          status: 'failed',
          error: 'Section "works" not found.',
        }),
      );
    });
  });
});
