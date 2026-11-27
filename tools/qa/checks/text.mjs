// R4–R5: chữ ngoài allowlist / không có tiếng Việt; số nhãn label-* <= 4.
import textLib from '../lib/text.cjs';
import { withTri } from './expect.mjs';
import { APP_ID } from '../env.mjs';

const out = (id, violations, info = {}) => ({ id, pass: violations.length === 0, violations, info });

/** allow: Set từ buildAllowlist. */
export function checkR4(nodes, allow, appId = APP_ID) {
  const scope = textLib.scopeToApp(nodes, appId);
  const bad = scope.foreground ? textLib.findDisallowedText(scope.nodes, allow) : [textLib.notForegroundViolation()];
  return out('R4', bad, { allowlistSize: allow.size, foreground: scope.foreground, droppedForeign: scope.dropped });
}

export const MAX_LABELS = 4;
/** Game count hiện nhãn số cho từng vật đã đếm (tối đa 10). */
export const MAX_LABELS_COUNT_GAME = 10;

export function checkR5(nodes, max = MAX_LABELS, appId = APP_ID) {
  const scope = textLib.scopeToApp(nodes, appId);
  if (!scope.foreground) return withTri(out('R5', [textLib.notForegroundViolation()], { count: 0, max, foreground: false, droppedForeign: scope.dropped }), 0);
  const ids = textLib.countLabels(scope.nodes);
  return withTri(out('R5', textLib.labelBudgetViolations(scope.nodes, max), { count: ids.length, max, foreground: true, droppedForeign: scope.dropped }), ids.length);
}
