import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import {
  ContentLabel, LabelBudgetProvider, contrastRatio, labelText, theme, LETTER_MIN_SP, LABEL_MIN_SP,
  createLabelBudget, MAX_LABELS_COUNT_GAME,
} from '../../../src/core/ui-kit';
import { LABEL_PILL_BG } from '../../../src/core/ui-kit/ContentLabel';

const mk = (o: Record<string, unknown>) => ({ id: 'x', en: 'cat', kind: 'word', ...o }) as never;
const fs = (id: string) => StyleSheet.flatten(screen.getByTestId(`label-${id}-text`).props.style).fontSize as number;

describe('ContentLabel', () => {
  it('en viết thường, ≥48sp, testID label-<id>', async () => {
    await render(<ContentLabel item={mk({ id: 'cat', en: 'Cat' })} field="en" />);
    expect(screen.getByText('cat')).toBeTruthy();
    expect(fs('cat')).toBeGreaterThanOrEqual(LABEL_MIN_SP);
  });
  it('chữ cái "A a", số là chữ số, đều ≥160sp (màn 800x360)', async () => {
    await render(
      <>
        <ContentLabel item={mk({ id: 'a', en: 'a', kind: 'letter', letter: 'a' })} field="letter" />
        <ContentLabel item={mk({ id: 'n3', en: 'three', kind: 'number', value: 3 })} field="value" />
      </>,
    );
    expect(screen.getByText('A a')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(fs('a')).toBeGreaterThanOrEqual(LETTER_MIN_SP);
    expect(fs('n3')).toBeGreaterThanOrEqual(LETTER_MIN_SP);
  });
  it('phrase giữ nguyên hoa thường', () => {
    expect(labelText(mk({ en: 'Hello, friend!', kind: 'phrase' }), 'phrase')).toBe('Hello, friend!');
  });
  it('từ chối ký tự có dấu: render null', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await render(<ContentLabel item={mk({ id: 'meo', en: 'mèo' })} field="en" />);
    expect(screen.queryByTestId('label-meo')).toBeNull();
    warn.mockRestore();
  });
  it('tương phản ≥ 4.5:1', () => {
    expect(contrastRatio(theme.colors.ink, LABEL_PILL_BG)).toBeGreaterThanOrEqual(4.5);
  });
  it('ngân sách: tối đa 4 nhãn/màn và 1 nhãn/mục (lỗi ở dev/test)', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      render(
        <LabelBudgetProvider>
          {['a', 'b', 'c', 'd', 'e'].map((i) => <ContentLabel key={i} item={mk({ id: i, en: i })} field="en" />)}
        </LabelBudgetProvider>,
      ),
    ).rejects.toThrow(/ngân sách/);
    await expect(
      render(
        <LabelBudgetProvider>
          <ContentLabel item={mk({ id: 'z', en: 'z' })} field="en" />
          <ContentLabel item={mk({ id: 'z', en: 'z' })} field="en" />
        </LabelBudgetProvider>,
      ),
    ).rejects.toThrow(/ngân sách/);
    err.mockRestore();
  });
  it('4 nhãn khác mục là hợp lệ', async () => {
    await render(
      <LabelBudgetProvider>
        {['a', 'b', 'c', 'd'].map((i) => <ContentLabel key={i} item={mk({ id: i, en: i })} field="en" />)}
      </LabelBudgetProvider>,
    );
    expect(screen.getByTestId('label-d')).toBeTruthy();
  });
  it('Provider max=10: 10 nhãn ok, nhãn thứ 11 bị chặn', async () => {
    const ids = Array.from({ length: 10 }, (_, i) => `n${i}`);
    await render(
      <LabelBudgetProvider max={10}>
        {ids.map((i) => <ContentLabel key={i} item={mk({ id: i, en: i })} field="en" />)}
      </LabelBudgetProvider>,
    );
    expect(screen.getByTestId('label-n9')).toBeTruthy();
    const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      render(
        <LabelBudgetProvider max={10}>
          {[...ids, 'n10'].map((i) => <ContentLabel key={i} item={mk({ id: i, en: i })} field="en" />)}
        </LabelBudgetProvider>,
      ),
    ).rejects.toThrow(/ngân sách/);
    err.mockRestore();
  });
  it('createLabelBudget: mặc định 4, max=10 cho phép 10', () => {
    const d = createLabelBudget();
    expect(['a', 'b', 'c', 'd', 'e'].map((i) => d.acquire(i))).toEqual(['ok', 'ok', 'ok', 'ok', 'full']);
    const b = createLabelBudget(MAX_LABELS_COUNT_GAME);
    const r = Array.from({ length: 11 }, (_, i) => b.acquire(`k${i}`));
    expect(r.slice(0, 10).every((x) => x === 'ok')).toBe(true);
    expect(r[10]).toBe('full');
  });
  describe('fitWidth (memory-match, quyết định người dùng 2026-11-20)', () => {
    const pill = (id: string) => StyleSheet.flatten(screen.getByTestId(`label-${id}`).props.style);
    it('pill rộng đúng bằng fitWidth, chữ 1 dòng, tự co, không sàn 160/48', async () => {
      await render(
        <>
          <ContentLabel item={mk({ id: 'a', en: 'a', kind: 'letter', letter: 'a' })} field="letter" fitWidth={180} />
          <ContentLabel item={mk({ id: 'el', en: 'elephant' })} field="en" fitWidth={180} />
        </>,
      );
      for (const id of ['a', 'el']) {
        expect(pill(id).width).toBe(180);
        const t = screen.getByTestId(`label-${id}-text`);
        expect(t.props.numberOfLines).toBe(1);
        expect(t.props.adjustsFontSizeToFit).toBe(true);
        expect(t.props.minimumFontScale).toBeLessThanOrEqual(0.25);
      }
      expect(fs('a')).toBeLessThan(LETTER_MIN_SP);
      expect(fs('el')).toBeLessThan(LABEL_MIN_SP);
      expect(fs('el')).toBeLessThan(fs('a'));
    });
    it('không scale khi highlight (không vượt ô), chỉ đổi viền', async () => {
      await render(<ContentLabel item={mk({ id: 'h', en: 'h' })} field="en" fitWidth={150} highlight />);
      expect(pill('h').borderColor).toBe(theme.colors.primary);
      expect(pill('h').width).toBe(150);
      expect(pill('h').transform).toBeUndefined();
    });
  });
  it('highlight đặt viền sáng', async () => {
    await render(<ContentLabel item={mk({ id: 'h', en: 'h' })} field="en" highlight />);
    expect(StyleSheet.flatten(screen.getByTestId('label-h').props.style).borderColor).toBe(theme.colors.primary);
  });
});
