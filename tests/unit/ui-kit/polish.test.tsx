import React from 'react';
import { StyleSheet, View } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import {
  BigTouchable,
  ContentLabel,
  FeedbackMark,
  PagedChoices,
  SparkleIcon,
  theme,
} from '../../../src/core/ui-kit';

describe('UI-kit polish', () => {
  it('BigTouchable: hiển thị lớp bóng đồ chơi khi có backgroundColor, không ảnh hưởng nút trong suốt', async () => {
    await render(
      <>
        <BigTouchable testID="solid" style={{ backgroundColor: '#FFD166', width: 140, height: 140 }} />
        <BigTouchable testID="bare" style={{ width: 140, height: 140 }} />
      </>,
    );
    expect(screen.getByTestId('solid-box').props.children[0]).toBeTruthy();
    expect(screen.getByTestId('bare-box').props.children[0]).toBe(false);
  });

  it('ContentLabel: prop speaking kích hoạt viền nổi bật tương tự highlight', async () => {
    const item = { id: 'dog', en: 'dog', kind: 'word' as const };
    await render(<ContentLabel item={item} speaking />);
    expect(StyleSheet.flatten(screen.getByTestId('label-dog').props.style).borderColor).toBe(theme.colors.primary);
  });

  it('FeedbackMark: không gọi onDone nếu đã unmount trước 700ms', async () => {
    const onDone = jest.fn();
    await render(<FeedbackMark kind="correct" x={100} y={100} onDone={onDone} />);
    await screen.unmount();
    await new Promise((r) => setTimeout(r, 750));
    expect(onDone).not.toHaveBeenCalled();
  });

  it('PagedChoices: hiện chấm trang & mũi tên gợi ý không chặn chạm khi nhiều trang; ẩn khi 1 trang', async () => {
    const items = [0, 1, 2, 3, 4];
    const renderIt = (i: number) => <View key={i} testID={`it-${i}`} style={{ width: 120, height: 120 }} />;
    await render(<PagedChoices items={items} suggestedIndex={0} renderItem={renderIt} />);
    expect(screen.getByTestId('page-dots').props.pointerEvents).toBe('none');
    expect(screen.getByTestId('page-hint-next').props.pointerEvents).toBe('none');
    expect(screen.queryByTestId('page-hint-prev')).toBeNull();
    await screen.unmount();

    await render(<PagedChoices items={[0, 1, 2]} renderItem={renderIt} />);
    expect(screen.queryByTestId('page-dots')).toBeNull();
    expect(screen.queryByTestId('page-hint-next')).toBeNull();
    expect(screen.queryByTestId('page-hint-prev')).toBeNull();
  });

  it('SparkleIcon: mount/unmount sạch', async () => {
    await render(<SparkleIcon size={18} />);
    await screen.unmount();
  });
});
