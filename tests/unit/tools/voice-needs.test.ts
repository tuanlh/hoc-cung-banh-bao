import { collectVoiceNeeds, type RawContent } from '../../../tools/lib/content';
import { splitItemText } from '../../../src/core/content/itemPrompt';

const content = (sharedVoice: { id: string; lang: 'vi' | 'en'; text: string }[]): RawContent =>
  ({ topics: [], items: [], lessons: [], lessonsV2: [], stickers: [], sharedVoice, errors: [] }) as unknown as RawContent;
const needs = (v: { id: string; lang: 'vi' | 'en'; text: string }[]) =>
  Object.fromEntries(collectVoiceNeeds(content(v)).map((n) => [n.ref, n.text]));

describe('splitItemText', () => {
  it('không có {item} -> null', () => expect(splitItemText('Chào bé')).toBeNull());
  it('giữa câu: a/b đã trim, bỏ dấu phẩy đầu b', () =>
    expect(splitItemText('Bóng nào là của {item} nhỉ?')).toEqual({ a: 'Bóng nào là của', b: 'nhỉ?' }));
});

describe('collectVoiceNeeds với {item}', () => {
  it('tách thành -a/-b, không còn need gốc', () => {
    expect(needs([{ id: 'p', lang: 'vi', text: 'Bóng nào là của {item} nhỉ?' }])).toEqual({
      'vi/p-a': 'Bóng nào là của',
      'vi/p-b': 'nhỉ?',
    });
  });
  it('câu không có {item} giữ nguyên', () => {
    expect(needs([{ id: 'q', lang: 'vi', text: 'Giỏi quá!' }])).toEqual({ 'vi/q': 'Giỏi quá!' });
  });
  it('{item} ở đầu -> chỉ -b; ở cuối -> chỉ -a', () => {
    expect(needs([{ id: 'x', lang: 'vi', text: '{item} đây nhé!' }])).toEqual({ 'vi/x-b': 'đây nhé!' });
    expect(needs([{ id: 'y', lang: 'vi', text: 'Mình ghép hình {item}' }])).toEqual({ 'vi/y-a': 'Mình ghép hình' });
    expect(needs([{ id: 'z', lang: 'vi', text: 'Mình ghép hình {item}, ' }])).toEqual({ 'vi/z-a': 'Mình ghép hình' });
  });
  it('câu EN có {item} không bị tách', () => {
    expect(needs([{ id: 'e', lang: 'en', text: 'a {item} b' }])).toEqual({ 'en/e': 'a {item} b' });
  });
});
