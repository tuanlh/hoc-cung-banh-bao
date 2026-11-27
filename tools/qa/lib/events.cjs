// Phân tích QA_EVT (R9–R12) — thuần. Dòng logcat: `... QA_EVT {"e":"name","t":123,...}`.
// Sự kiện app phát (qaEvent, chỉ bản dev/E2E): nav_ready, qa_launch, ready, game_ready{gameType},
//   voice_start/voice_end{ref} (+ highlight_on/off{src:'voice'} liền kề; chỉ clip có track: sayItem),
//   highlight_on/off{src:'hint'} (flash/point), hint_level{level 1..2,name} (chỉ mốc theo giờ 5/8s), reminder (lời nhắc giọng, 1 lần/màn chơi),
//   round_start{gameType} (setHintTarget), tap_in (reportInteraction), feedback{correct} (reportAnswer),
//   transition_start/end{completed} (TransitionScreen; LessonPlayer.tsx render nó), lesson_end{lessonId} (Celebration).
'use strict';

function parseQaEvents(lines) {
  const out = [];
  for (const l of lines) {
    const i = l.indexOf('QA_EVT');
    if (i < 0) continue;
    const j = l.indexOf('{', i);
    const k = l.lastIndexOf('}');
    if (j < 0 || k < j) continue;
    try {
      // Cắt tới '}' cuối: chịu được nháy đơn / ký tự thừa sau JSON (RN in nhiều đối số dạng 'QA_EVT', '{...}').
      const o = JSON.parse(l.slice(j, k + 1));
      if (o && typeof o.e === 'string' && typeof o.t === 'number') out.push(o);
    } catch {
      /* bỏ dòng hỏng */
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

const res = (id, violations, info = {}) => ({ id, pass: violations.length === 0, violations, info });

/** highlight thuộc về giọng đang xét: bỏ qua highlight do gợi ý (src 'hint'); nếu cả hai có ref thì ref phải trùng. */
const isVoice = (h, v) => h.src !== 'hint' && (h.ref === undefined || v.ref === undefined || h.ref === v.ref);

/** R9: voice_start -> highlight_on <= 100ms; voice_end -> highlight_off <= 200ms. */
function checkR9(ev) {
  const v = [];
  let voices = 0;
  ev.forEach((e, i) => {
    if (e.e === 'voice_start') {
      voices++;
      const h = ev.slice(i + 1).find((x) => x.e === 'highlight_on' && isVoice(x, e));
      if (!h) v.push({ at: e.t, reason: 'thiếu highlight_on (src voice) sau voice_start' });
      else if (h.t - e.t > 100) v.push({ at: e.t, reason: `highlight_on trễ ${h.t - e.t}ms (>100)` });
    }
    if (e.e === 'voice_end') {
      const h = ev.slice(i + 1).find((x) => x.e === 'highlight_off' && isVoice(x, e));
      if (!h) v.push({ at: e.t, reason: 'thiếu highlight_off (src voice) sau voice_end' });
      else if (h.t - e.t > 200) v.push({ at: e.t, reason: `highlight_off trễ ${h.t - e.t}ms (>200)` });
    }
  });
  return res('R9', v, { voices });
}

/**
 * R10: hint_level 1/2 đến ở 5000/8000ms chia scale (time=10 -> 500/800) ±10%,
 * tính từ mốc gần nhất trước đó trong {round_start, tap_in, feedback}.
 */
function checkR10(ev, scale = 10, tol = 0.1) {
  const base = [5000, 8000].map((ms) => ms / scale);
  const v = [];
  let hints = 0;
  ev.forEach((e, i) => {
    if (e.e !== 'hint_level') return;
    const ref = ev
      .slice(0, i)
      .reverse()
      .find((x) => ['round_start', 'tap_in', 'feedback'].includes(x.e));
    const want = base[(e.level || 1) - 1];
    if (!ref || want === undefined) return;
    hints++;
    const d = e.t - ref.t;
    if (Math.abs(d - want) > want * tol) v.push({ at: e.t, level: e.level, reason: `${d}ms, cần ${want}ms ±${tol * 100}%` });
  });
  return res('R10', v, { hints });
}

/** R11: transition_start -> transition_end trong [1800, 2400]ms. */
function checkR11(ev) {
  const v = [];
  let transitions = 0;
  ev.forEach((e, i) => {
    if (e.e !== 'transition_start') return;
    transitions++;
    const end = ev.slice(i + 1).find((x) => x.e === 'transition_end');
    if (!end) v.push({ at: e.t, reason: 'thiếu transition_end' });
    else if (end.t - e.t < 1800 || end.t - e.t > 2400) v.push({ at: e.t, reason: `${end.t - e.t}ms ngoài 1800–2400` });
  });
  // Không có transition_* (TransitionScreen đã render trong LessonPlayer nhưng lượt này chưa qua chuyển cảnh): chờ có chủ đích, không FAIL; giữ mã status 'pending-W3' cho tương thích.
  if (!transitions) return { id: 'R11', pass: null, violations: [], info: { status: 'pending-W3', transitions: 0 } };
  return res('R11', v, { transitions });
}

/** R12: bé luôn thắng — không có sự kiện thua; (tuỳ chọn) có lesson_end. */
function checkR12(ev, { expectLessonEnd = true } = {}) {
  const v = [];
  for (const e of ev) if (['round_lost', 'life_lost', 'game_over'].includes(e.e)) v.push({ at: e.t, reason: `sự kiện thua: ${e.e}` });
  if (expectLessonEnd && !ev.some((e) => e.e === 'lesson_end')) v.push({ reason: 'không có lesson_end' });
  return res('R12', v);
}

module.exports = { parseQaEvents, checkR9, checkR10, checkR11, checkR12 };
