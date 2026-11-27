import { renderTeacherCallAssets, resolveTeacherCallMode } from '../../../tools/build-content';

const manifest = {
  schemaVersion: 1,
  calls: {
    hello: { videoFile: 'teacher-call/hello', stubFile: 'teacher-call/stub/hello', poster: 'teacher-call/posters/hello' },
    animals: { videoFile: 'teacher-call/animals', stubFile: 'teacher-call/stub/animals', poster: 'teacher-call/posters/animals' },
  },
};
const rel = (r: string) => `../../../../assets/video/${r}`;
const all = () => true;
/** Chỉ các dòng require() (manifest nhúng cũng chứa chuỗi "stub"). */
const requires = (src: string) => src.split('\n').filter((l) => l.includes('require(')).join('\n');

describe('resolveTeacherCallMode (cờ TEACHER_CALL_ASSETS)', () => {
  it('mặc định stub', () => {
    expect(resolveTeacherCallMode(undefined)).toBe('stub');
    expect(resolveTeacherCallMode('')).toBe('stub');
    expect(resolveTeacherCallMode('stub')).toBe('stub');
  });
  it('full', () => { expect(resolveTeacherCallMode('full')).toBe('full'); });
  it('giá trị lạ thì ném lỗi', () => { expect(() => resolveTeacherCallMode('both')).toThrow(/stub\|full/); });
});

describe('renderTeacherCallAssets: map require() tĩnh theo cờ', () => {
  it('stub chỉ require file stub (không kéo video full vào bundle)', () => {
    const src = renderTeacherCallAssets(manifest, 'stub', all, rel);
    expect(src).toContain("teacherCallAssetMode: 'stub' | 'full' = \"stub\"");
    expect(src).toContain('require("../../../../assets/video/teacher-call/stub/hello.mp4")');
    expect(src).not.toMatch(/teacher-call\/hello\.mp4/);
    expect(src).toContain('require("../../../../assets/video/teacher-call/posters/hello.webp")');
  });
  it('full chỉ require file full', () => {
    const src = renderTeacherCallAssets(manifest, 'full', all, rel);
    expect(src).toContain('= "full"');
    expect(src).toContain('require("../../../../assets/video/teacher-call/hello.mp4")');
    expect(requires(src)).not.toContain('/stub/');
  });
  it('file thiếu thì bỏ khỏi map (loader coi là không có cuộc gọi)', () => {
    const src = renderTeacherCallAssets(manifest, 'full', (r) => !r.endsWith('animals.mp4'), rel);
    expect(src).toContain('"hello": require(');
    expect(requires(src)).not.toContain('teacher-call/animals.mp4');
    expect(src).toContain('teacher-call/posters/animals.webp');
  });
  it('nhúng manifest và khoá theo thứ tự ổn định', () => {
    const src = renderTeacherCallAssets(manifest, 'stub', all, rel);
    expect(src).toContain('"schemaVersion": 1');
    expect(src.indexOf('"animals": require')).toBeLessThan(src.indexOf('"hello": require'));
  });
  it('manifest rỗng thì sinh map rỗng', () => {
    expect(renderTeacherCallAssets({}, 'stub', all, rel)).toContain('teacherCallVideos: Record<string, number> = {\n\n};');
  });
});
