import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, mkItem, stepOf } from './helpers';
import { DEBOUNCE_MS } from '../../../src/core/ui-kit/BigTouchable';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));
jest.mock('../../../src/core/random', () => ({ random: () => 0 }));

import { MemoryMatch, buildRound, paramsSchema, MISMATCH_MS } from '../../../src/games/memory-match';

const ids = (cards: { item: { id: string } }[]) => cards.map((c) => c.item.id);

describe('memory-match', () => {
  const items = ['a', 'b', 'c', 'd'].map((i) => mkItem(i));
  const mount = async (rounds: number, api = makeApi()) => {
    const lesson = mkLesson('memory-match', ['a', 'b', 'c', 'd']);
    await render(<MemoryMatch lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ rounds })} api={api} />);
    return api;
  };

  it('buildRound: 4 thẻ = 2 cặp, vòng sau dùng mục khác', () => {
    expect(ids(buildRound(items, 0, () => 0.5)).sort()).toEqual(['a', 'a', 'b', 'b']);
    expect(ids(buildRound(items, 1, () => 0.5)).sort()).toEqual(['c', 'c', 'd', 'd']);
  });

  it('schema: pairs luôn 2, rounds 1–3', () => {
    expect(paramsSchema.safeParse({ pairs: 3 }).success).toBe(false);
    expect(paramsSchema.safeParse({ rounds: 4 }).success).toBe(false);
  });

  it('≤ 4 thẻ chạm được, chưa lật thì chưa có nhãn', async () => {
    await mount(1);
    expect(screen.getAllByTestId(/^card-\d$/)).toHaveLength(4);
    expect(screen.queryByTestId(/^label-/)).toBeNull();
  });

  it('lật 2 thẻ giống nhau → khen (reportAnswer true) + nhãn; ghép hết → hoàn thành', async () => {
    const api = await mount(1);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    // random=0 → thứ tự thẻ: a, b, b, a
    await fireEvent.press(screen.getByTestId('card-0'));
    await fireEvent.press(screen.getByTestId('card-3'));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.anything()));
    expect(screen.getAllByTestId(/^label-a$/)).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('card-1'));
    await fireEvent.press(screen.getByTestId('card-2'));
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
    expect(screen.getAllByTestId(/^label-/).length).toBeLessThanOrEqual(4);
  });

  it('nhãn rộng đúng bằng ô thẻ và cột không giãn theo nhãn (không đẩy thẻ ra rìa)', async () => {
    const api = await mount(1);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    await fireEvent.press(screen.getByTestId('card-0'));
    await fireEvent.press(screen.getByTestId('card-3'));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.anything()));
    const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);
    const size = flat('card-col-0').width as number;
    expect(size).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) expect(flat(`card-col-${i}`).width).toBe(size);
    expect(screen.getAllByTestId(/^label-a$/)).toHaveLength(1);
    expect(flat('label-a').width).toBe(size);
    const t = screen.getByTestId('label-a-text');
    expect(t.props.numberOfLines).toBe(1);
    expect(t.props.adjustsFontSizeToFit).toBe(true);
    expect(StyleSheet.flatten(t.props.style).fontSize as number).toBeLessThan(160);
  });

  it('lật 2 thẻ khác nhau → không phạt (không reportAnswer), úp lại sau ~1,2 s', async () => {
    const api = await mount(1);
    await fireEvent.press(screen.getByTestId('card-0'));
    await fireEvent.press(screen.getByTestId('card-1'));
    expect(api.reportAnswer).not.toHaveBeenCalled();
    expect(api.sayItem).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByTestId(/^label-/)).toBeNull(), { timeout: MISMATCH_MS + 800 });
    // sau khi úp lại vẫn chơi tiếp được
    await fireEvent.press(screen.getByTestId('card-0'));
    await fireEvent.press(screen.getByTestId('card-3'));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.anything()));
  });

  const said = (api: ReturnType<typeof makeApi>) => api.sayItem.mock.calls.map((c) => c[0].id);

  it('chạm lại thẻ đang mở → đọc lại đúng từ đó, không lật thêm, không chấm', async () => {
    const api = await mount(1);
    await fireEvent.press(screen.getByTestId('card-0'));
    await new Promise((r) => setTimeout(r, DEBOUNCE_MS + 20));
    await fireEvent.press(screen.getByTestId('card-0'));
    expect(said(api)).toEqual(['a', 'a']);
    expect(api.reportAnswer).not.toHaveBeenCalled();
    // thẻ thứ hai vẫn lật và ghép bình thường
    await fireEvent.press(screen.getByTestId('card-3'));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.anything()));
  });

  it('chạm lại thẻ đã ghép → vẫn đọc; chạm sau khi hết game thì im', async () => {
    const api = await mount(1);
    await fireEvent.press(screen.getByTestId('card-0'));
    await fireEvent.press(screen.getByTestId('card-3'));
    await waitFor(() => expect(said(api)).toHaveLength(3));
    await new Promise((r) => setTimeout(r, DEBOUNCE_MS + 20));
    await fireEvent.press(screen.getByTestId('card-0'));
    expect(said(api)).toEqual(['a', 'a', 'a', 'a']);
    await fireEvent.press(screen.getByTestId('card-1'));
    await fireEvent.press(screen.getByTestId('card-2'));
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
    const n = said(api).length;
    await new Promise((r) => setTimeout(r, DEBOUNCE_MS + 20));
    await fireEvent.press(screen.getByTestId('card-1'));
    expect(said(api)).toHaveLength(n);
  });

  it('đọc lại trong lúc vừa ghép xong cặp cuối → chờ đọc xong mới sang vòng, không cắt tiếng', async () => {
    const pending: (() => void)[] = [];
    // sayItem như bản thật: lần đọc mới ngắt lần đang đọc
    const sayItem = jest.fn(() => {
      pending.splice(0).forEach((done) => done());
      return new Promise<void>((r) => pending.push(r));
    });
    const api = await mount(1, makeApi({ sayItem }));
    const press = (i: number) => fireEvent.press(screen.getByTestId(`card-${i}`));
    const finish = async () => {
      pending.splice(0).forEach((done) => done());
      await new Promise((r) => setTimeout(r, 0));
    };
    await press(0);
    await press(3);
    await waitFor(() => expect(sayItem).toHaveBeenCalledTimes(3));
    await finish();
    await press(1);
    await press(2);
    await waitFor(() => expect(sayItem).toHaveBeenCalledTimes(6));
    await new Promise((r) => setTimeout(r, DEBOUNCE_MS + 20));
    await press(1);
    await new Promise((r) => setTimeout(r, 20));
    expect(sayItem).toHaveBeenCalledTimes(7);
    expect(api.complete).not.toHaveBeenCalled();
    await finish();
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });
});
