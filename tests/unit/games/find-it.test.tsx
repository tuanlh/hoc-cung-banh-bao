import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, mkItem, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { FindIt, buildRounds, paramsSchema } from '../../../src/games/find-it';

describe('find-it', () => {
  const items = ['a', 'b', 'c', 'd'].map((i) => mkItem(i));

  it('buildRounds: đích luôn nằm trong lựa chọn, đủ số lựa chọn, không trùng', () => {
    const rounds = buildRounds(items, 4, 3);
    expect(rounds).toHaveLength(4);
    for (const r of rounds) {
      expect(r.choices).toHaveLength(3);
      expect(r.choices.map((c) => c.id)).toContain(r.target.id);
      expect(new Set(r.choices.map((c) => c.id)).size).toBe(3);
    }
    expect(new Set(rounds.map((r) => r.target.id)).size).toBe(4); // mỗi mục làm đích 1 lần
  });

  it('schema: choices chỉ 2 hoặc 3, rounds 1-6', () => {
    expect(paramsSchema.safeParse({ choices: 4 }).success).toBe(false);
    expect(paramsSchema.safeParse({ rounds: 7 }).success).toBe(false);
  });

  it('chọn đúng -> reportAnswer(true) và hoàn thành sau đủ vòng; chọn sai -> reportAnswer(false)', async () => {
    const api = makeApi();
    const lesson = mkLesson('find-it', ['a', 'b', 'c']);
    await render(<FindIt lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ choices: 3, rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    const targetRef = api.setHintTarget.mock.calls[0][0];
    expect(targetRef).toBeTruthy();
    const ids = screen.getAllByTestId(/^choice-[abc]$/).map((n) => n.props.testID.replace('choice-', ''));
    expect(ids).toHaveLength(3);
    // thử tất cả: sai trước, đúng sau cùng
    let correct: string | undefined;
    for (const id of ids) {
      await fireEvent.press(screen.getByTestId(`choice-${id}`));
      await new Promise((r) => setTimeout(r, 300));
      const last = api.reportAnswer.mock.calls.at(-1)!;
      if (last[0] === true) {
        correct = id;
        break;
      }
    }
    expect(correct).toBeDefined();
    expect(api.reportAnswer.mock.calls.filter((c) => c[0] === false).length).toBeLessThanOrEqual(2);
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });

  it('từ vựng: chưa có nhãn → chọn đúng → nhãn xuất hiện', async () => {
    const api = makeApi({ reportAnswer: jest.fn(() => new Promise<void>(() => {})) as never });
    const lesson = mkLesson('find-it', ['a', 'b']);
    await render(<FindIt lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ choices: 2, rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    expect(screen.queryByTestId(/^label-/)).toBeNull();
    for (const id of ['a', 'b']) await fireEvent.press(screen.getByTestId(`choice-${id}`));
    await waitFor(() => expect(screen.getAllByTestId(/^label-[ab]$/).length).toBe(1));
  });

  it('chữ cái: chữ hiện sẵn trên cả 2 thẻ, không cần chọn (D12)', async () => {
    const api = makeApi();
    const lesson = mkLesson('find-it', ['a', 'b'], {}, { kind: 'letter' });
    await render(<FindIt lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ choices: 2, rounds: 1 })} api={api} />);
    await waitFor(() => expect(screen.getAllByTestId(/^label-[ab]$/).length).toBe(2));
  });
});
