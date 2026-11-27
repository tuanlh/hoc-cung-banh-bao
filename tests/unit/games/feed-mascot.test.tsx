import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, mkItem, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { FeedMascot, buildRounds, paramsSchema } from '../../../src/games/feed-mascot';

describe('feed-mascot', () => {
  const slowApi = () => makeApi({ reportAnswer: jest.fn(() => new Promise<void>((r) => setTimeout(r, 600))) as never });
  const mount = async (mode: 'eat' | 'give', api = makeApi()) => {
    const lesson = mkLesson('feed-mascot', ['a', 'b', 'c']);
    await render(<FeedMascot lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ choices: 3, rounds: 2, mode })} api={api} />);
    await waitFor(() => expect(api.sayPromptWithItem).toHaveBeenCalled());
    return api;
  };
  const target = (api: ReturnType<typeof makeApi>) => (api.sayPromptWithItem.mock.calls.at(-1)![1] as { id: string }).id;

  it('schema: rounds 2–4, mode eat|give', () => {
    expect(paramsSchema.safeParse({ rounds: 1 }).success).toBe(false);
    expect(paramsSchema.safeParse({ mode: 'drink' }).success).toBe(false);
    expect(paramsSchema.parse({}).mode).toBe('eat');
  });

  it('buildRounds: đích nằm trong lựa chọn', () => {
    const items = ['a', 'b', 'c'].map((i) => mkItem(i));
    for (const r of buildRounds(items, 3, 3)) expect(r.choices.map((c) => c.id)).toContain(r.target.id);
  });

  it('mode eat: câu xin eat; đúng → món vào giỏ, nhãn món', async () => {
    const api = await mount('eat', slowApi());
    expect(api.sayPromptWithItem.mock.calls[0][0]).toBe('vi/prompt-feed-mascot');
    expect(screen.getByTestId('basket-ready')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`choice-${target(api)}`));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.anything()));
    expect(screen.getByTestId('basket-filled')).toBeTruthy();
    expect(screen.getByTestId(`label-${target(api)}`)).toBeTruthy();
  });

  it('mode give: dùng câu give và món vào giỏ', async () => {
    const api = await mount('give', slowApi());
    expect(api.sayPromptWithItem.mock.calls[0][0]).toBe('vi/prompt-feed-mascot-give');
    await fireEvent.press(screen.getByTestId(`choice-${target(api)}`));
    await waitFor(() => expect(screen.getByTestId('basket-filled')).toBeTruthy());
  });

  it('món sai: reportAnswer(false, món bị chạm), giỏ vẫn trống, không thua', async () => {
    const api = await mount('eat');
    const wrong = ['a', 'b', 'c'].find((i) => i !== target(api))!;
    await fireEvent.press(screen.getByTestId(`choice-${wrong}`));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(false, expect.objectContaining({ id: wrong })));
    expect(screen.getByTestId('basket-ready')).toBeTruthy();
    expect(api.complete).not.toHaveBeenCalled();
  });

  it('đúng hết 2 vòng → hoàn thành', async () => {
    const api = await mount('eat');
    await fireEvent.press(screen.getByTestId(`choice-${target(api)}`));
    await waitFor(() => expect(api.sayPromptWithItem).toHaveBeenCalledTimes(2));
    await fireEvent.press(screen.getByTestId(`choice-${target(api)}`));
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });
});
