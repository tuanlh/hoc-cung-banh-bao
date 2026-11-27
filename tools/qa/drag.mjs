// Hook kéo thả cho drag-match (Maestro không kéo theo id). Dùng bởi snap.mjs (trường `after` của kịch bản)
// và chạy tay: node tools/qa/drag.mjs correct-all|wrong [--device <serial>]
// Vật kéo = `target-correct`; vùng thả đúng = `target-zone-correct`; sai = `target-zone-wrong-N`. Tạo swipe adb theo bounds từ maestro hierarchy.
import { pickDevice } from './env.mjs';
import { getHierarchy, center, swipePx, sleep } from './lib/device.mjs';

const find = (nodes, re) => nodes.find((n) => re.test(n.id) && n.bounds);

export async function dragOnce(serial, zoneRe) {
  const { nodes } = getHierarchy(serial);
  const from = find(nodes, /^target-correct$/);
  const to = find(nodes, zoneRe);
  if (!from || !to) return false;
  swipePx(serial, center(from.bounds), center(to.bounds), 500);
  await sleep(1500);
  return true;
}

/** Kéo đúng liên tiếp tới khi thấy screen-celebration (tối đa 12 lượt). */
export async function dragCorrectAll(serial) {
  for (let i = 0; i < 12; i++) {
    const { nodes } = getHierarchy(serial);
    if (nodes.some((n) => n.id === 'screen-celebration')) return true;
    if (!(await dragOnce(serial, /^target-zone-correct$/))) await sleep(1000);
  }
  return false;
}

export async function dragWrong(serial) {
  return dragOnce(serial, /^target-zone-wrong-\d+$/);
}

export const HOOKS = { 'drag-correct-all': dragCorrectAll, 'drag-wrong': dragWrong };

if (process.argv[1] && process.argv[1].endsWith('drag.mjs')) {
  const mode = process.argv[2];
  const i = process.argv.indexOf('--device');
  const serial = pickDevice(i > 0 ? process.argv[i + 1] : undefined);
  const ok = mode === 'wrong' ? await dragWrong(serial) : mode === 'correct-all' ? await dragCorrectAll(serial) : false;
  console.log(ok ? 'OK' : 'không kéo được (thiếu target-correct/target-zone-*?)');
  process.exit(ok ? 0 : 1);
}
