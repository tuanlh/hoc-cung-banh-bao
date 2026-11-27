// Điều phối checks theo rubric của kịch bản. Đầu vào/ra JSON ổn định:
//   runChecks({ rubric, nodes, density, png, allow, events, scale }) -> [{id, pass: true|false|null, violations[], info}]
// Mỗi check R2/R3/R5/R7 có thêm status: pass|na|fail và info.measured (xem checks/expect.mjs).
// pass=null: không áp dụng / chưa đo được (ghi lý do trong info.status). R15 làm riêng ở snap (cần baseline theo step).
import { checkR1, checkR2, checkR3 } from './touch.mjs';
import { checkR4, checkR5 } from './text.mjs';
import { checkR7 } from './contrast.mjs';
import events from '../lib/events.cjs';
import { checkR13 } from '../lib/perf.cjs';

const skip = (id, status) => ({ id, pass: null, violations: [], info: { status } });

export function runChecks({ rubric, nodes, density, png, allow, events: evs, scale = 10, gfx, baselineGfx, maxLabels, expectLessonEnd = true }) {
  const out = [];
  for (const r of rubric) {
    switch (r) {
      case 'R1': out.push(nodes ? checkR1(nodes, density) : skip(r, 'no-hierarchy')); break;
      case 'R2': out.push(nodes ? checkR2(nodes) : skip(r, 'no-hierarchy')); break;
      case 'R3': out.push(nodes ? checkR3(nodes, density) : skip(r, 'no-hierarchy')); break;
      case 'R4': out.push(nodes && allow ? checkR4(nodes, allow) : skip(r, 'no-hierarchy-or-allowlist')); break;
      case 'R5': out.push(nodes ? checkR5(nodes, maxLabels) : skip(r, 'no-hierarchy')); break;
      case 'R7': out.push(nodes && png ? checkR7(nodes, png, density) : skip(r, 'no-screenshot')); break;
      case 'R9': out.push(evs?.length ? events.checkR9(evs) : skip(r, 'no-events')); break;
      case 'R10': out.push(evs?.length ? events.checkR10(evs, scale) : skip(r, 'no-events')); break;
      case 'R11': out.push(events.checkR11(evs ?? [])); break; // không có transition_* -> 'pending-W3' (chờ TransitionScreen, task W3)
      case 'R12': out.push(evs?.length ? events.checkR12(evs, { expectLessonEnd }) : skip(r, 'no-events')); break;
      case 'R13': out.push(gfx ? checkR13(gfx, baselineGfx) : skip(r, 'no-gfxinfo')); break;
      case 'R15': break; // do snap.mjs xử lý theo từng step baseline
      default: out.push(skip(r, 'not-machine-checked')); // R6, R8 (check-assets), R14 (bot), R16 (thị giác)
    }
  }
  return out;
}
