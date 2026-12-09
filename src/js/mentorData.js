// Painel do mentor: mentorados importados do backup do aluno, comentários do mentor e o arquivo de retorno.
// Os dados do aluno ficam separados dos do mentor (tabela "students"; prints com dono "stu:<id>:...").
import * as db from './db.js';
import { DEFAULT_ASSETS } from './assets.js';
import { enrich } from './store.js';

// Hash do código de ativação do modo mentor (o código em si não fica no programa).
const MENTOR_HASH = '0dbe769ffa55c8ac723dbea9803d78c1e879ad0073b9abed5e7e65d6e4bdaaf8';
const FEEDBACK_FORMAT = 'papyrus-feedback';

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function isMentor() {
  return !!(await db.getSetting('mentorUnlocked', false));
}

export async function unlockMentor(code) {
  const ok = (await sha256('papyrus:' + String(code || '').trim().toUpperCase())) === MENTOR_HASH;
  if (ok) await db.setSetting('mentorUnlocked', true);
  return ok;
}

export async function lockMentor() {
  await db.setSetting('mentorUnlocked', false);
}

// Identificador desta instalação: liga o backup do aluno ao retorno do mentor.
export async function installId() {
  let id = await db.getSetting('installId', null);
  if (!id) { id = 'pp-' + db.uid() + db.uid(); await db.setSetting('installId', id); }
  return id;
}

// ---------- Lado do mentor ----------

const settingOf = (list, key, fallback = null) => { const r = (list || []).find((s) => s.key === key); return r ? r.value : fallback; };
const imgOwner = (stuId, ownerId) => `stu:${stuId}:${ownerId}`;

export async function students() {
  return (await db.getAll('students')).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getStudent(id) {
  return db.get('students', id);
}

export async function saveStudent(s) {
  await db.put('students', s);
  return s;
}

async function deleteStudentImages(stuId) {
  const all = await db.getAll('images');
  for (const i of all) if (String(i.ownerId).startsWith(`stu:${stuId}:`)) await db.del('images', i.id);
}

export async function deleteStudent(id) {
  await deleteStudentImages(id);
  await db.del('students', id);
}

// Lê um backup já aberto (readBackup) e grava como mentorado. Reimportar o mesmo aluno atualiza os dados e mantém os comentários.
export async function importStudent({ zip, data }, nameFallback = '') {
  const set = data.settings || [];
  const id = settingOf(set, 'installId') || 'stu-' + db.uid();
  const old = await db.get('students', id);
  const reviews = {};
  for (const s of set) if (String(s.key).startsWith('review:')) reviews[s.key.slice(7)] = s.value;
  const rec = {
    id,
    installId: settingOf(set, 'installId'),
    name: old?.name || settingOf(set, 'userName') || nameFallback || 'Aluno sem nome',
    importedAt: Date.now(),
    exportedAt: data.exportedAt ? new Date(data.exportedAt).getTime() : Date.now(),
    trades: data.trades || [],
    studies: data.studies || [],
    days: data.days || [],
    settings: {
      plan: settingOf(set, 'plan'),
      assets: settingOf(set, 'assets'),
      setups: settingOf(set, 'setups'),
      usdRate: settingOf(set, 'usdRate'),
      reviews,
    },
    notes: old?.notes || {},
    general: old?.general || '',
  };
  await deleteStudentImages(id);
  const imgs = [];
  for (const m of data.images || []) {
    if (String(m.ownerId).startsWith('concept:') || String(m.ownerId).startsWith('stu:')) continue; // prints da biblioteca e de outros alunos ficam de fora
    const f = zip.file(m.file);
    if (!f) continue;
    const blob = new Blob([await f.async('uint8array')], { type: m.type || 'image/png' });
    imgs.push({ id: imgOwner(id, m.id), ownerId: imgOwner(id, m.ownerId), moment: m.moment, caption: m.caption, createdAt: m.createdAt, blob });
  }
  if (imgs.length) await db.putMany('images', imgs);
  await db.put('students', rec);
  return { student: rec, isUpdate: !!old, images: imgs.length };
}

export function studentTrades(stu) {
  const catalog = { assets: stu.settings?.assets || DEFAULT_ASSETS, setups: stu.settings?.setups || [] };
  const rate = Number(stu.settings?.usdRate) || 5.4;
  return (stu.trades || []).map((t) => enrich(t, catalog, rate)).sort((a, b) => b.entryAt - a.entryAt);
}

export function studentImages(stuId, ownerId) {
  return db.imagesOf(imgOwner(stuId, ownerId));
}

// Comentário do mentor num item do aluno: chave "trade:<id>", "study:<id>" ou "day:<id>".
export async function setNote(stuId, kind, refId, text, label = '') {
  const s = await db.get('students', stuId);
  const key = `${kind}:${refId}`;
  if (text.trim()) s.notes[key] = { kind, refId, label, text: text.trim(), at: Date.now() };
  else delete s.notes[key];
  await db.put('students', s);
  return s;
}

export async function setGeneral(stuId, text) {
  const s = await db.get('students', stuId);
  s.general = text.trim();
  s.generalAt = Date.now();
  await db.put('students', s);
  return s;
}

export async function buildFeedback(stu) {
  return {
    format: FEEDBACK_FORMAT,
    version: 1,
    to: stu.installId || null,
    studentName: stu.name,
    mentorName: (await db.getSetting('userName', '')) || '',
    createdAt: new Date().toISOString(),
    general: stu.general || '',
    notes: Object.values(stu.notes || {}),
  };
}

// ---------- Lado do aluno ----------

export const fromMentor = (name) => (name ? `de ${name}` : 'do mentor');

export async function importFeedback(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { throw new Error('Este arquivo não é um retorno do mentor.'); }
  if (data.format !== FEEDBACK_FORMAT) throw new Error('Este arquivo não é um retorno do mentor.');
  const mine = await installId();
  const otherPerson = data.to && data.to !== mine;
  // um retorno mais antigo que o atual não deve substituir o novo sem aviso
  const current = await getFeedback();
  const older = !!(current && new Date(data.createdAt) < new Date(current.createdAt));
  return { data, otherPerson, older, current };
}

export async function saveFeedback(data) {
  await db.setSetting('mentorFeedback', { ...data, importedAt: Date.now(), seen: false });
}

export async function getFeedback() {
  return db.getSetting('mentorFeedback', null);
}

export async function markFeedbackSeen() {
  const f = await getFeedback();
  if (f && !f.seen) await db.setSetting('mentorFeedback', { ...f, seen: true });
}

export async function feedbackFor(kind, refId) {
  const f = await getFeedback();
  if (!f) return null;
  const n = (f.notes || []).find((x) => x.kind === kind && x.refId === refId);
  return n ? { ...n, mentorName: f.mentorName } : null;
}
