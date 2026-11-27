import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, waitFor } from '@testing-library/react-native';
import { FeedbackMark, FEEDBACK_SIZE } from '../../src/core/ui-kit';

describe('FeedbackMark', () => {
  it('đúng: dấu tích xanh, tâm tại điểm chạm, không chặn chạm', async () => {
    await render(<FeedbackMark kind="correct" x={300} y={200} />);
    const el = screen.getByTestId('feedback-correct');
    expect(screen.getByTestId('icon-check')).toBeTruthy();
    expect(screen.queryByTestId('icon-cross')).toBeNull();
    expect(el.props.pointerEvents).toBe('none');
    const style = StyleSheet.flatten(el.props.style);
    expect(style.left).toBe(300 - FEEDBACK_SIZE / 2);
    expect(style.top).toBe(200 - FEEDBACK_SIZE / 2);
  });
  it('sai: dấu X đỏ', async () => {
    await render(<FeedbackMark kind="wrong" x={10} y={10} />);
    expect(screen.getByTestId('feedback-wrong')).toBeTruthy();
    expect(screen.getByTestId('icon-cross')).toBeTruthy();
  });
  it('tự báo xong sau ~700ms', async () => {
    const onDone = jest.fn();
    await render(<FeedbackMark kind="correct" x={0} y={0} onDone={onDone} />);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 2500 });
  });
});
