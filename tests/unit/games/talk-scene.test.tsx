import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { TalkScene, paramsSchema } from '../../../src/games/talk-scene';

describe('talk-scene', () => {
  it('nhân vật chào -> bé chạm -> nhân vật đáp -> lượt tiếp -> complete', async () => {
    const api = makeApi();
    const lesson = mkLesson('talk-scene', ['hello', 'bye'], {}, { kind: 'phrase' });
    const params = paramsSchema.parse({
      characters: ['teacher'],
      turns: [{ item: 'hello', reply: 'en/hi' }, { item: 'bye' }],
    });
    await render(<TalkScene lesson={lesson} step={stepOf(lesson)} params={params} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalledTimes(1));
    expect(api.say.mock.calls[0][0]).toBe('en/hello'); // nhân vật chào trước

    await fireEvent.press(screen.getByTestId('talk-picture'));
    await waitFor(() => expect(api.say).toHaveBeenCalledWith('en/hi')); // nhân vật đáp
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 300)); // qua debounce 250ms

    await fireEvent.press(screen.getByTestId('talk-picture'));
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
    expect(api.reportAnswer.mock.calls.every((c) => c[0] === true)).toBe(true); // không có sai
  });

  it('hình của lượt nằm ở tiền cảnh và bấm được; chỉ bấm được sau khi nhân vật nói xong', async () => {
    let finishSay: () => void = () => {};
    const api = makeApi({ say: jest.fn(() => new Promise<void>((r) => (finishSay = r))) });
    await render(<TalkScene lesson={mkLesson('talk-scene', ['hello'], {}, { kind: 'phrase' })} step={stepOf(mkLesson('talk-scene', ['hello'], {}, { kind: 'phrase' }))} params={paramsSchema.parse({})} api={api} />);
    expect(screen.getByTestId('talk-image')).toBeTruthy();
    expect(screen.getByTestId('talk-picture').props.accessibilityState?.disabled).toBe(true); // nhân vật đang nói
    await act(async () => finishSay());
    await waitFor(() => expect(screen.getByTestId('talk-picture').props.accessibilityState?.disabled).toBeFalsy());
    await fireEvent.press(screen.getByTestId('talk-picture'));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.objectContaining({ id: 'hello' })));
  });

  it('chỉ 1 vùng chạm cho bé', async () => {
    const api = makeApi();
    await render(<TalkScene lesson={mkLesson('talk-scene', ['hello'], {}, { kind: 'phrase' })} step={stepOf(mkLesson('talk-scene', ['hello'], {}, { kind: 'phrase' }))} params={paramsSchema.parse({})} api={api} />);
    expect(screen.getAllByTestId('talk-picture')).toHaveLength(1);
  });
});
