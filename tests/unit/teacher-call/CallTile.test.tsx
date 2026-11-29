import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

const mockGetCall = jest.fn();
jest.mock('../../../src/core/teacher-call/manifest', () => ({ getCall: (id: string) => mockGetCall(id) }));

import { CallTile, hasCallTile } from '../../../src/features/child-zone/topic/CallTile';

const CALL = { durationMs: 180_000, goodbyeAtMs: 170_000, poster: 1, source: 2 };
beforeEach(() => mockGetCall.mockReset());

describe('hasCallTile', () => {
  it('chỉ có ô khi chủ đề có cuộc gọi hợp lệ', () => {
    mockGetCall.mockReturnValue(CALL);
    expect(hasCallTile('hello')).toBe(true);
    mockGetCall.mockReturnValue(null);
    expect(hasCallTile('hello')).toBe(false);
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
  it('không có cuộc gọi → không render', async () => {
    mockGetCall.mockReturnValue(null);
    await render(<CallTile topicId="x" size={200} onCall={jest.fn()} />);
    expect(screen.queryByTestId('call-tile')).toBeNull();
  });
});
