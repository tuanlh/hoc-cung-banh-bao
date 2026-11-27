import fs from 'node:fs';
import path from 'node:path';
import { content } from '../../../src/core/content/generated/content.generated';
import { paramImageRefs } from '../../../tools/build-content';

const map = fs.readFileSync(path.join(__dirname, '../../../src/core/content/generated/assetMap.generated.ts'), 'utf8');

describe('ảnh khai trong tham số game', () => {
  const lessons = content.lessons as unknown as Parameters<typeof paramImageRefs>[0];
  const refs = paramImageRefs(lessons.filter((l) => Array.isArray(l.games)));

  it('có hình giỏ phân loại', () => expect(refs).toContain('ui/barn'));

  it('mọi ảnh đều nằm trong assetMap của gói', () => {
    const missing = refs.filter((r) => !map.includes(`${JSON.stringify(r)}: require(`));
    expect(missing).toEqual([]);
  });
});
