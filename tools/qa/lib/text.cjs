// Allowlist chữ (R4) và đếm nhãn (R5) — thuần.
'use strict';

const VI_DIACRITICS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
/** id không phải chữ nội dung (icon, marker QA...) -> bỏ qua khi quét chữ. */
const IGNORED_ID = /^(icon-|screen-|game-ready|qa-|target-|feedback-|pointer-|highlight|hand-demo|suggest-)/;

const norm = (s) => s.normalize('NFC').trim().toLowerCase();

/** Tập chuỗi nội dung -> Set allowlist (đã chuẩn hoá) + từng ký tự a-z/0-9 đơn lẻ. */
function buildAllowlist(strings) {
  const set = new Set();
  for (const s of strings) if (typeof s === 'string' && s.trim()) set.add(norm(s));
  for (const c of 'abcdefghijklmnopqrstuvwxyz0123456789') set.add(c);
  // ContentLabel (item.letter) hiển thị có chủ đích cặp 'A a' (hoa + thường cùng một chữ); sau norm thành 'a a'.
  // Chỉ cùng chữ: 'A b' vẫn ngoài allowlist; chữ có dấu 'Ă ă' không thuộc a-z (và bị VI_DIACRITICS chặn trước).
  for (const c of 'abcdefghijklmnopqrstuvwxyz') set.add(`${c} ${c}`);
  for (let n = 10; n <= 99; n++) set.add(String(n)); // số nhiều chữ số (đếm tới 10+) là ký hiệu số, không phải từ
  return set;
}

const TEXT_KEYS = new Set(['label', 'text', 'word', 'name', 'title', 'digit', 'letter', 'glyph', 'display', 'caption', 'en']);
// `en`: câu/cụm tiếng Anh trong content (vd content/items/phrases.json) được ContentLabel hiển thị có chủ đích -> hợp lệ.
// KHÔNG thêm `vi`: R4 cấm mọi ký tự tiếng Việt trên màn (VI_DIACRITICS luôn FAIL), nên `vi` không bao giờ là chữ hợp lệ.
/** Thu mọi chuỗi ở các khoá chữ hiển thị trong cây JSON nội dung. */
function collectContentStrings(json, out = []) {
  if (Array.isArray(json)) json.forEach((v) => collectContentStrings(v, out));
  else if (json && typeof json === 'object') {
    for (const [k, v] of Object.entries(json)) {
      if (typeof v === 'string' && TEXT_KEYS.has(k)) out.push(v);
      else collectContentStrings(v, out);
    }
  }
  return out;
}

const DEFAULT_APP_ID = 'com.banhbao.hoccung';
const NOT_FOREGROUND = 'app-not-foreground';

/**
 * Giữ lại node thuộc app (package rỗng = không xác định/app, hoặc === appId); bỏ node launcher/systemui/...
 * Nếu có node ngoài app mà KHÔNG node nào là bằng chứng của app (node có package=appId, hoặc node không gói có id
 * không phải `android:` / có text / desc) -> app không ở foreground: trả `foreground:false` (R4/R5 phải FAIL rõ ràng).
 * Trả {nodes, foreground, dropped}.
 */
function scopeToApp(nodes, appId = DEFAULT_APP_ID) {
  const foreign = (n) => !!n.package && n.package !== appId;
  const kept = nodes.filter((n) => !foreign(n));
  const dropped = nodes.length - kept.length;
  if (!dropped) return { nodes: kept, foreground: true, dropped };
  const evidence = kept.some((n) => n.package === appId || (!n.package && ((n.id && !/^android:/.test(n.id)) || (n.text || '').trim() || (n.desc || '').trim())));
  return evidence ? { nodes: kept, foreground: true, dropped } : { nodes: [], foreground: false, dropped };
}

/** Vi phạm dùng chung khi app không ở foreground (dump rơi vào launcher/systemui...). */
const notForegroundViolation = () => ({ id: '(app)', text: '', reason: NOT_FOREGROUND });

/** nodes: từ hierarchy.flatten. Trả danh sách vi phạm {id,text,reason}. */
function findDisallowedText(nodes, allow) {
  const bad = [];
  for (const n of nodes) {
    if (IGNORED_ID.test(n.id)) continue;
    for (const t of [n.text, n.desc]) {
      if (!t || !t.trim()) continue;
      if (VI_DIACRITICS.test(t)) bad.push({ id: n.id, text: t, reason: 'chữ tiếng Việt' });
      else if (!allow.has(norm(t))) bad.push({ id: n.id, text: t, reason: 'ngoài allowlist' });
    }
  }
  return bad;
}

/** Đếm nhãn: id bắt đầu `label-`, bỏ hậu tố `-text`/`-box` (phần tử con của cùng nhãn). */
function countLabels(nodes) {
  const ids = new Set();
  for (const n of nodes) if (/^label-/.test(n.id) && !/-(text|box)$/.test(n.id)) ids.add(n.id);
  return [...ids];
}

/** Vi phạm R5: số nhãn > max (mặc định 4; game count 10). */
function labelBudgetViolations(nodes, max = 4) {
  const ids = countLabels(nodes);
  return ids.length > max ? [{ count: ids.length, ids, max }] : [];
}

module.exports = { scopeToApp, notForegroundViolation, NOT_FOREGROUND, DEFAULT_APP_ID, labelBudgetViolations, VI_DIACRITICS, buildAllowlist, collectContentStrings, findDisallowedText, countLabels };
