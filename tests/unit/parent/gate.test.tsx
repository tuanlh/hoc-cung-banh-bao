import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { ParentGate, generateGate, checkGateAnswer, gateLayout } from '../../../src/features/parent-zone/gate/ParentGate';
import { computeMetrics } from '../../../src/core/ui-kit/layout';

describe('generateGate', () => {
  it('tổng luôn trong 10-18 và hai số 1-9', () => {
    for (let i = 0; i < 500; i++) {
      const q = generateGate();
      expect(q.answer).toBeGreaterThanOrEqual(10);
      expect(q.answer).toBeLessThanOrEqual(18);
      expect(q.a + q.b).toBe(q.answer);
      expect(q.a).toBeGreaterThanOrEqual(1);
      expect(q.a).toBeLessThanOrEqual(9);
      expect(q.b).toBeGreaterThanOrEqual(1);
      expect(q.b).toBeLessThanOrEqual(9);
    }
  });
  it('checkGateAnswer', () => {
    expect(checkGateAnswer({ a: 9, b: 8, answer: 17 }, '17')).toBe(true);
    expect(checkGateAnswer({ a: 9, b: 8, answer: 17 }, '')).toBe(false);
    expect(checkGateAnswer({ a: 9, b: 8, answer: 17 }, '16')).toBe(false);
  });
});

describe('gateLayout (hình học, không lẹm màn)', () => {
  // 800x360: margin top 28, bottom 16, ngang 24; 753x339 (máy thật, density 340).
  const cases: Array<[string, number, number]> = [
    ['800x360', 800, 360],
    ['753x339', 753, 339],
  ];
  it.each(cases)('%s: vừa chiều cao/rộng vùng an toàn, phím >= 72dp', (_n, w, h) => {
    const m = computeMetrics(w, h);
    const L = gateLayout(m.contentWidth, m.contentHeight);
    expect(L.totalH).toBeLessThanOrEqual(m.contentHeight);
    expect(L.totalW).toBeLessThanOrEqual(m.contentWidth);
    expect(L.keyW).toBeGreaterThanOrEqual(72);
    expect(L.keyH).toBeGreaterThanOrEqual(72);
    expect(L.leftW).toBeGreaterThanOrEqual(200);
    expect(L.padW).toBe(5 * L.keyW + 4 * L.gap);
    expect(L.padH).toBe(2 * L.keyH + L.gap);
  });
  it('số liệu cụ thể', () => {
    const a = gateLayout(computeMetrics(800, 360).contentWidth, computeMetrics(800, 360).contentHeight);
    expect(a.keyW).toBe(96);
    const b = gateLayout(computeMetrics(753, 339).contentWidth, computeMetrics(753, 339).contentHeight);
    expect(b.keyW).toBe(87);
    expect(b.keyH).toBe(96);
  });
});

describe('ParentGate', () => {
  const rnd = () => 0.99; // tổng 18 (9 + 9)
  it('tiêu đề một dòng, tự thu nhỏ, không ngắt dòng', async () => {
    await render(<ParentGate onPass={jest.fn()} onFail={jest.fn()} rnd={rnd} />);
    const title = screen.getByTestId('gate-title');
    expect(title.props.numberOfLines).toBe(1);
    expect(title.props.adjustsFontSizeToFit).toBe(true);
    expect(title.props.minimumFontScale).toBeLessThanOrEqual(0.5);
    expect(title.props.children).toBe('Dành cho phụ huynh');
  });
  it('trả lời đúng -> onPass', async () => {
    const onPass = jest.fn();
    const onFail = jest.fn();
    await render(<ParentGate onPass={onPass} onFail={onFail} rnd={rnd} />);
    await fireEvent.press(screen.getByTestId('key-1'));
    await fireEvent.press(screen.getByTestId('key-8'));
    expect(onPass).toHaveBeenCalledTimes(1);
    expect(onFail).not.toHaveBeenCalled();
  });
  it('trả lời sai -> onFail (quay lại)', async () => {
    const onPass = jest.fn();
    const onFail = jest.fn();
    await render(<ParentGate onPass={onPass} onFail={onFail} rnd={rnd} />);
    await fireEvent.press(screen.getByTestId('key-1'));
    await fireEvent.press(screen.getByTestId('key-7'));
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(onPass).not.toHaveBeenCalled();
  });
  it('quá 15 giây -> onFail', async () => {
    jest.useFakeTimers();
    const onFail = jest.fn();
    await render(<ParentGate onPass={jest.fn()} onFail={onFail} rnd={rnd} />);
    await act(async () => {
      jest.advanceTimersByTime(14_999);
    });
    expect(onFail).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onFail).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});
