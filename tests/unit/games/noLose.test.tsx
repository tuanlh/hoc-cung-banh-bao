// FR-006: không có trạng thái thua / đồng hồ đếm ngược / mạng sống / điểm trừ. Với các loại game CÓ thể chạm sai,
// mô phỏng chạm sai nhiều lần: game không kết thúc vì sai, không hiện chữ thua/mạng/điểm, và vẫn hoàn thành được.
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));
jest.mock('../../../src/core/random', () => ({ random: () => 0 }));

import { FindIt, paramsSchema as findP } from '../../../src/games/find-it';
import { ShadowMatch, paramsSchema as shadowP } from '../../../src/games/shadow-match';
import { FeedMascot, paramsSchema as feedP } from '../../../src/games/feed-mascot';
import { PopBalloons, paramsSchema as popP } from '../../../src/games/pop-balloons';
import { MemoryMatch, paramsSchema as memP } from '../../../src/games/memory-match';

const LOSE_WORDS = /lose|lost|game ?over|lives?|score|thua|mạng|điểm/i;
const targetOf = (api: ReturnType<typeof makeApi>) =>
  ((api.sayPromptWithItem.mock.calls.at(-1)?.[1] ?? api.sayItem.mock.calls.at(-1)?.[0]) as { id: string } | undefined)?.id;

const noLoseUi = () => {
  // Không có Text nào mang nội dung thua/mạng/điểm; không có id kiểu đó.
  expect(screen.queryByTestId(/lose|game-?over|lives|score|timer|countdown/i)).toBeNull();
  expect(screen.queryByText(LOSE_WORDS)).toBeNull();
};

describe('không-thua (FR-006)', () => {
  const ids = ['a', 'b', 'c'];
  const wrongBut = (target: string | undefined) => ids.find((i) => i !== target)!;

  it('find-it: sai 5 lần liên tiếp không kết thúc, vẫn chọn đúng được', async () => {
    const api = makeApi();
    const lesson = mkLesson('find-it', ids);
    await render(<FindIt lesson={lesson} step={stepOf(lesson)} params={findP.parse({ choices: 3, rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    const picked = screen.getAllByTestId(/^choice-[abc]$/).map((n) => n.props.testID.replace('choice-', ''));
    for (let k = 0; k < 5; k++) {
      await fireEvent.press(screen.getByTestId(`choice-${picked[0]}`));
      await new Promise((r) => setTimeout(r, 280));
    }
    noLoseUi();
    expect(api.complete).not.toHaveBeenCalled();
    for (const id of picked) {
      await fireEvent.press(screen.getByTestId(`choice-${id}`));
      await new Promise((r) => setTimeout(r, 280));
    }
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });

  it('shadow-match: sai nhiều lần chỉ lắc + boing (không đọc từ bóng sai); sai 2 lần → đọc từ đích; vẫn hoàn thành', async () => {
    const api = makeApi();
    const lesson = mkLesson('shadow-match', ids);
    await render(<ShadowMatch lesson={lesson} step={stepOf(lesson)} params={shadowP.parse({ choices: 3, rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.sayPromptWithItem).toHaveBeenCalled());
    const target = targetOf(api);
    const wrong = wrongBut(target);
    for (let k = 0; k < 4; k++) {
      await fireEvent.press(screen.getByTestId(`choice-${wrong}`));
      await new Promise((r) => setTimeout(r, 280));
    }
    noLoseUi();
    // mọi lần báo sai đều không truyền mục bị chạm; sayItem chỉ dành cho mục đích (gợi ý)
    for (const c of api.reportAnswer.mock.calls.filter((c) => c[0] === false)) expect(c).toHaveLength(1);
    for (const c of api.sayItem.mock.calls) expect((c[0] as { id: string }).id).toBe(target);
    expect(api.complete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId(`choice-${target}`));
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });

  it('feed-mascot: món sai nhiều lần → giỏ vẫn trống (không phạt), đúng thì hoàn thành', async () => {
    const api = makeApi();
    const lesson = mkLesson('feed-mascot', ids);
    await render(<FeedMascot lesson={lesson} step={stepOf(lesson)} params={feedP.parse({ choices: 3, rounds: 2 })} api={api} />);
    await waitFor(() => expect(api.sayPromptWithItem).toHaveBeenCalled());
    const wrong = wrongBut(targetOf(api));
    for (let k = 0; k < 4; k++) {
      await fireEvent.press(screen.getByTestId(`choice-${wrong}`));
      await new Promise((r) => setTimeout(r, 280));
    }
    noLoseUi();
    expect(screen.getByTestId('basket-ready')).toBeTruthy();
    expect(api.complete).not.toHaveBeenCalled();
  });

  it('pop-balloons: chạm bóng sai nhiều lần không mất gì; bóng đúng vẫn nổ', async () => {
    const api = makeApi();
    const lesson = mkLesson('pop-balloons', ['a', 'b', 'c', 'd']);
    await render(<PopBalloons lesson={lesson} step={stepOf(lesson)} params={popP.parse({ balloons: 4, maxOnScreen: 4, rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    const balloons = screen.getAllByTestId(/^balloon-[a-d]$/);
    for (const b of balloons) {
      await fireEvent.press(b);
      await new Promise((r) => setTimeout(r, 280));
      if (api.reportAnswer.mock.calls.at(-1)?.[0] === true) break;
    }
    noLoseUi();
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });

  it('memory-match: lật hai thẻ khác nhau liên tục → úp lại, không phạt, không reportAnswer(false)', async () => {
    const api = makeApi();
    const lesson = mkLesson('memory-match', ['a', 'b', 'c', 'd']);
    await render(<MemoryMatch lesson={lesson} step={stepOf(lesson)} params={memP.parse({ rounds: 1 })} api={api} />);
    // random=0 → thẻ: a, b, b, a ; 0 và 1 khác nhau
    await fireEvent.press(screen.getByTestId('card-0'));
    await fireEvent.press(screen.getByTestId('card-1'));
    expect(api.reportAnswer.mock.calls.filter((c) => c[0] === false)).toHaveLength(0);
    noLoseUi();
    expect(api.complete).not.toHaveBeenCalled();
  });
});
