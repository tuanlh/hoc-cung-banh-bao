import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

const mockGetCall = jest.fn();
jest.mock('../../../src/core/teacher-call/manifest', () => ({ getCall: (id: string) => mockGetCall(id) }));
jest.mock('../../../src/core/session-timer', () => ({ useSession: () => ({ state: 'active', remainingMs: 1_000_000 }) }));

import { CallTile, callTileEnabled, hasCallTile } from '../../../src/features/child-zone/topic/CallTile';

const CALL = { durationMs: 180_000, goodbyeAtMs: 170_000, poster: 1, source: 2 };
beforeEach(() => mockGetCall.mockReset());

describe('callTileEnabled', () => {
  it('đủ giờ là dùng được, không cần học xong bài nào (kể cả phiên idle)', () => {
    mockGetCall.mockReturnValue(CALL);
    expect(callTileEnabled('hello', 'active', 1_000_000)).toBe(true);
    expect(callTileEnabled('hello', 'idle', 1_000_000)).toBe(true);
  });
  it('không có cuộc gọi hợp lệ → không dùng được', () => {
    mockGetCall.mockReturnValue(null);
    expect(callTileEnabled('hello', 'active', 1_000_000)).toBe(false);
    expect(hasCallTile('hello')).toBe(false);
  });
  it('không đủ giờ (biên duration + 60 s) hoặc phiên khoá → không dùng được', () => {
    mockGetCall.mockReturnValue(CALL);
    expect(callTileEnabled('hello', 'active', 240_000)).toBe(true);
    expect(callTileEnabled('hello', 'active', 239_999)).toBe(false);
    expect(callTileEnabled('hello', 'locked', 1_000_000)).toBe(false);
  });
});

describe('CallTile', () => {
  it('chạm gọi onCall(topicId); không có chữ', async () => {
    mockGetCall.mockReturnValue(CALL);
    const onCall = jest.fn();
    await render(<CallTile topicId="hello" size={200} onCall={onCall} />);
    await fireEvent.press(await screen.findByTestId('call-tile'));
    expect(onCall).toHaveBeenCalledWith('hello');
  });
  it('chưa đủ điều kiện → mờ + khoá, chạm không gọi', async () => {
    mockGetCall.mockReturnValue(CALL);
    const onCall = jest.fn();
    await render(<CallTile topicId="hello" size={200} enabled={false} onCall={onCall} />);
    expect(await screen.findByTestId('call-tile-lock')).toBeTruthy();
    await fireEvent.press(await screen.findByTestId('call-tile'));
    expect(onCall).not.toHaveBeenCalled();
  });
  it('không có cuộc gọi → không render', async () => {
    mockGetCall.mockReturnValue(null);
    await render(<CallTile topicId="x" size={200} onCall={jest.fn()} />);
    expect(screen.queryByTestId('call-tile')).toBeNull();
  });
});
