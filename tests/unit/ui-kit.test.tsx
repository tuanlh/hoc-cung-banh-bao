import React from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react-native';
import { BigTouchable, PagedChoices, theme, pageOfIndex, nextPage, prevPage, swipeDirection, usePaging } from '../../src/core/ui-kit';

const boxStyle = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

describe('BigTouchable', () => {
  it('tối thiểu 96dp; nút chính tối thiểu 120dp', async () => {
    await render(
      <>
        <BigTouchable testID="a" />
        <BigTouchable testID="b" primary />
      </>,
    );
    expect(boxStyle('a-box').minWidth).toBeGreaterThanOrEqual(96);
    expect(boxStyle('a-box').minHeight).toBeGreaterThanOrEqual(96);
    expect(boxStyle('b-box').minWidth).toBeGreaterThanOrEqual(120);
  });
  it('debounce 250ms: chạm đôi nhanh chỉ tính 1 lần', async () => {
    const onPress = jest.fn();
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await render(<BigTouchable testID="a" onPress={onPress} />);
    await fireEvent.press(screen.getByTestId('a'));
    await fireEvent.press(screen.getByTestId('a'));
    expect(onPress).toHaveBeenCalledTimes(1);
    now.mockReturnValue(1_000_300);
    await fireEvent.press(screen.getByTestId('a'));
    expect(onPress).toHaveBeenCalledTimes(2);
    now.mockRestore();
  });
  it('hằng số theo contract', async () => {
    expect(theme.touch).toMatchObject({ min: 96, primary: 120, gap: 24 });
  });
});

describe('PagedChoices', () => {
  const items = Array.from({ length: 7 }, (_, i) => i);
  const renderIt = (i: number) => <BigTouchable key={i} testID={`item-${i}`} />;
  const ui = (suggested?: number) => (
    <PagedChoices items={items} suggestedIndex={suggested} renderItem={renderIt} />
  );
  it('mỗi trang 3 thẻ + 1 thẻ gợi ý trang kế (mờ, không chạm); trang đầu không có gợi ý trái', async () => {
    await render(ui());
    expect(screen.getByTestId('item-0')).toBeTruthy();
    expect(screen.getByTestId('item-3', { includeHiddenElements: true })).toBeTruthy(); // thẻ gợi ý = thẻ đầu trang kế
    expect(screen.getByTestId('page-peek', { includeHiddenElements: true }).props.pointerEvents).toBe('none');
    expect(screen.queryByTestId('next-page')).toBeNull();
  });
  it('trang đầu KHÔNG có thẻ gợi ý mép trái (không lặp vòng về trang cuối)', async () => {
    await render(ui());
    expect(screen.queryByTestId('page-peek-left', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('item-6', { includeHiddenElements: true })).toBeNull();
  });
  it('trang giữa có cả hai gợi ý, mờ, không chạm', async () => {
    await render(ui(3));
    const left = screen.getByTestId('page-peek-left', { includeHiddenElements: true });
    const right = screen.getByTestId('page-peek', { includeHiddenElements: true });
    expect(left.props.pointerEvents).toBe('none');
    expect(right.props.pointerEvents).toBe('none');
    expect(StyleSheet.flatten(left.props.style).opacity).toBe(0.35);
  });
  it('trang cuối KHÔNG có gợi ý phải (không lặp vòng về trang đầu), vẫn có gợi ý trái', async () => {
    await render(ui(6));
    expect(screen.queryByTestId('page-peek', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId('page-peek-left', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('item-5', { includeHiddenElements: true })).toBeTruthy(); // cuối trang 2
  });
  it('trang giữa: gợi ý trái = thẻ cuối trang trước (item-2), phải = thẻ đầu trang kế (item-6)', async () => {
    await render(ui(3));
    expect(screen.getByTestId('item-2', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('item-6', { includeHiddenElements: true })).toBeTruthy();
  });
  it('không có gợi ý khi chỉ 1 trang', async () => {
    await render(<PagedChoices items={[0, 1, 2]} renderItem={renderIt} />);
    expect(screen.queryByTestId('page-peek', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('page-peek-left', { includeHiddenElements: true })).toBeNull();
  });
  it('tự mở trang chứa mục gợi ý', async () => {
    await render(ui(4));
    expect(screen.getByTestId('item-4')).toBeTruthy();
  });
  it('helpers', async () => {
    expect(pageOfIndex(5)).toBe(1);
    expect(nextPage(2, 7)).toBe(2); // trang cuối: không lặp về trang đầu
    expect(nextPage(0, 7)).toBe(1);
    expect(prevPage(0, 7)).toBe(0); // trang đầu: không lặp về trang cuối
    expect(prevPage(1, 7)).toBe(0);
  });
  it('swipeDirection: trái = tiếp, phải = trước, ngưỡng 40 và chủ yếu ngang', () => {
    expect(swipeDirection(-60, 5)).toBe(1);
    expect(swipeDirection(60, -5)).toBe(-1);
    expect(swipeDirection(-30, 0)).toBe(0);
    expect(swipeDirection(-60, 80)).toBe(0);
  });
  it('paging do màn hình sở hữu: next() lật trang', async () => {
    let p!: ReturnType<typeof usePaging>;
    function Host() {
      p = usePaging(7);
      return <PagedChoices items={items} paging={p} renderItem={renderIt} />;
    }
    await render(<Host />);
    await act(async () => p.next());
    expect(screen.getByTestId('item-3')).toBeTruthy();
    expect(screen.queryByTestId('item-0')).toBeNull(); // hàng cũ đang trượt ra bị ẩn khỏi accessibility
    await waitFor(() => expect(screen.getAllByTestId('item-6', { includeHiddenElements: true })).toHaveLength(1)); // lớp cũ đã gỡ; gợi ý phải: trang cuối
    expect(screen.getByTestId('item-2', { includeHiddenElements: true })).toBeTruthy(); // gợi ý trái: cuối trang trước
  });
  it('usePaging không lặp vòng: next ở trang cuối và prev ở trang đầu không đổi trang', async () => {
    let p!: ReturnType<typeof usePaging>;
    function Host() {
      p = usePaging(7);
      return <PagedChoices items={items} paging={p} renderItem={renderIt} />;
    }
    await render(<Host />);
    await act(async () => p.prev());
    expect(p.page).toBe(0);
    await act(async () => p.next());
    await act(async () => p.next());
    expect(p.page).toBe(2);
    await act(async () => p.next());
    expect(p.page).toBe(2);
  });
});

describe('PagedChoices: hình học thẻ gợi ý (peek) khi trang cuối ngắn / có ô review rộng hơn', () => {
  const SCREEN_W = Dimensions.get('window').width;
  const GAP = theme.touch.gap;
  const D = 200; // thẻ thường
  const R = 280; // thẻ review (to hơn)
  const FULL_ROW = 3 * D + 2 * GAP;
  const RIGHT_PEEK_LEFT = (SCREEN_W + FULL_ROW) / 2 + GAP; // cạnh trái thẻ gợi ý phải, neo vào hàng chuẩn
  const LEFT_PEEK_RIGHT_EDGE = (SCREEN_W - FULL_ROW) / 2 - GAP; // cạnh phải thẻ gợi ý trái

  type Cell = 'n' | 'r' | 'null';
  const widthOf = (c: Cell) => (c === 'r' ? R : D);
  const renderCell = (c: Cell, i: number) => <View key={i} testID={`cell-${i}`} style={{ width: widthOf(c), height: 100 }} />;
  // Thẻ gợi ý có pointerEvents='none' nên fireEvent bỏ qua; gọi thẳng onLayout (giống RN native bắn sự kiện layout).
  const lay = async (el: { props: { onLayout?: (e: unknown) => void } }, width: number) => {
    await act(async () => {
      el.props.onLayout?.({ nativeEvent: { layout: { width, height: 100, x: 0, y: 0 } } });
    });
  };
  const opts = { includeHiddenElements: true } as const;

  /** Giả lập sự kiện layout của trang hiện tại: hàng, thẻ gợi ý trái rồi phải (hoặc ngược lại). */
  async function settle(cells: Cell[], page: number, order: 'lr' | 'rl' = 'lr') {
    const shown = cells.slice(page * 3, page * 3 + 3);
    const row = screen.queryByTestId('page-row', opts);
    if (row) await lay(row, shown.reduce((s, c) => s + widthOf(c), 0) + (shown.length - 1) * GAP);
    const left = screen.queryByTestId('page-peek-left', opts);
    const right = screen.queryByTestId('page-peek', opts);
    const doLeft = async () => { if (left) await lay(left, widthOf(cells[page * 3 - 1])); };
    const doRight = async () => { if (right) await lay(right, widthOf(cells[(page + 1) * 3])); };
    if (order === 'lr') { await doLeft(); await doRight(); } else { await doRight(); await doLeft(); }
  }
  /** Cạnh trái của thẻ gợi ý phải. */
  const rightPeekLeft = () => StyleSheet.flatten(screen.getByTestId('page-peek', opts).props.style).left as number;
  /** Cạnh phải của thẻ gợi ý trái (theo left+bề rộng đo, hoặc theo `right`). */
  function leftPeekRightEdge(ownW: number) {
    const s = StyleSheet.flatten(screen.getByTestId('page-peek-left', opts).props.style);
    return s.right !== undefined ? SCREEN_W - (s.right as number) : (s.left as number) + ownW;
  }

  function Host({ cells, start = 0, onPaging }: { cells: Cell[]; start?: number; onPaging(p: ReturnType<typeof usePaging>): void }) {
    const p = usePaging(cells.length, start);
    onPaging(p);
    return <PagedChoices items={cells} paging={p} renderItem={renderCell} />;
  }
  async function mount(cells: Cell[], start = 0) {
    const ref: { p?: ReturnType<typeof usePaging> } = {};
    await render(<Host cells={cells} start={start} onPaging={(x) => (ref.p = x)} />);
    return { go: async (page: number) => { while (ref.p!.page < page) await act(async () => ref.p!.next()); } };
  }
  async function goAndSettle(h: Awaited<ReturnType<typeof mount>>, cells: Cell[], page: number, order: 'lr' | 'rl' = 'lr') {
    await h.go(page);
    await waitFor(() => expect(screen.getAllByTestId(`cell-${page * 3}`, opts).length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.queryAllByTestId('page-row', opts)).toHaveLength(1));
    await settle(cells, page, order);
  }

  it('3 thường + 1 review (trang 2 chỉ 1 thẻ): trang 1 gợi ý phải nằm trong màn hình, đúng vị trí hàng chuẩn', async () => {
    const cells: Cell[] = ['n', 'n', 'n', 'r'];
    await mount(cells);
    await settle(cells, 0);
    const left = rightPeekLeft();
    expect(left).toBeLessThan(SCREEN_W - 10);
    expect(left).toBeGreaterThan(0);
    expect(left).toBe(RIGHT_PEEK_LEFT);
  });

  it('3 thường + 1 review: trang 2 (chỉ review) có gợi ý trái trong màn hình, đúng vị trí hàng chuẩn', async () => {
    const cells: Cell[] = ['n', 'n', 'n', 'r'];
    const h = await mount(cells);
    await settle(cells, 0);
    await goAndSettle(h, cells, 1);
    expect(screen.queryByTestId('page-peek', opts)).toBeNull();
    const edge = leftPeekRightEdge(D);
    expect(edge).toBeGreaterThan(10);
    expect(edge).toBe(LEFT_PEEK_RIGHT_EDGE);
  });

  it('4 thường (trang 2 chỉ 1 thẻ thường): gợi ý phải ở trang 1 và gợi ý trái ở trang 2 đều trong màn hình', async () => {
    const cells: Cell[] = ['n', 'n', 'n', 'n'];
    const h = await mount(cells);
    await settle(cells, 0);
    expect(rightPeekLeft()).toBe(RIGHT_PEEK_LEFT);
    await goAndSettle(h, cells, 1);
    expect(leftPeekRightEdge(D)).toBe(LEFT_PEEK_RIGHT_EDGE);
  });

  it.each(['lr', 'rl'] as const)('trang giữa có cả hai gợi ý, cạnh là thẻ thường / review: không lệch theo thứ tự đo (%s)', async (order) => {
    // hello: 5 thường + đệm null + review => trang 2 = [n, n, null], trang 3 = [review]
    const cells: Cell[] = ['n', 'n', 'n', 'n', 'n', 'null', 'r'];
    const h = await mount(cells);
    await settle(cells, 0, order);
    await goAndSettle(h, cells, 1, order);
    expect(rightPeekLeft()).toBe(RIGHT_PEEK_LEFT); // gợi ý phải = review (rộng 280) vẫn neo theo cạnh hàng chuẩn
    expect(leftPeekRightEdge(D)).toBe(LEFT_PEEK_RIGHT_EDGE);
  });

  it('lobby (mọi trang đủ thẻ cùng bề rộng): vị trí giữ y hệt công thức cũ', async () => {
    const cells: Cell[] = ['n', 'n', 'n', 'n', 'n', 'n', 'n'];
    const h = await mount(cells);
    await settle(cells, 0);
    expect(rightPeekLeft()).toBe((SCREEN_W - FULL_ROW) / 2 + FULL_ROW + GAP); // rowLeft + rowW + gap
    await goAndSettle(h, cells, 1);
    expect(rightPeekLeft()).toBe((SCREEN_W - FULL_ROW) / 2 + FULL_ROW + GAP);
    expect(leftPeekRightEdge(D) - D).toBe((SCREEN_W - FULL_ROW) / 2 - GAP - D); // rowLeft - gap - peekW
  });

  it('mở thẳng ở trang cuối ngắn (chưa có hàng đủ thẻ để đo): gợi ý trái vẫn vào được màn hình sau khi đo thẻ của chính nó', async () => {
    const cells: Cell[] = ['n', 'n', 'n', 'r'];
    await mount(cells, 3);
    await waitFor(() => expect(screen.getByTestId('page-peek-left', opts)).toBeTruthy());
    await settle(cells, 1);
    const edge = leftPeekRightEdge(D);
    expect(edge).toBeGreaterThan(10);
    expect(edge).toBe(LEFT_PEEK_RIGHT_EDGE);
  });
});
