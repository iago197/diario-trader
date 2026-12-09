// Backup completo num único .zip (dados + imagens). Serve para trocar de PC e, depois, levar ao celular.
import * as db from './db.js';
import { resetCatalogCache } from './assets.js';

const FORMAT = 'diario-trader-backup';

export async function exportBackup() {
  const JSZip = window.JSZip;
  const zip = new JSZip();
  const data = {};
  for (const name of ['trades', 'studies', 'chats', 'settings', 'days', 'students']) data[name] = await db.getAll(name);
  // a chave da IA é pessoal: não vai no backup
  data.settings = data.settings.filter((s) => s.key !== 'geminiKey' && s.key !== 'geminiModels' && s.key !== 'geminiModelsAt');
  const images = await db.getAll('images');
  const imgMeta = [];
  for (const img of images) {
    const ext = (img.blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    const file = `imagens/${img.id}.${ext}`;
    zip.file(file, img.blob);
    imgMeta.push({ id: img.id, ownerId: img.ownerId, moment: img.moment, caption: img.caption, createdAt: img.createdAt, type: img.blob.type, file });
  }
  zip.file('dados.json', JSON.stringify({ format: FORMAT, version: 1, exportedAt: new Date().toISOString(), ...data, images: imgMeta }));
  const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return { bytes, counts: { trades: data.trades.length, studies: data.studies.length, days: data.days.length, images: images.length } };
}

export async function readBackup(file) {
  const zip = await window.JSZip.loadAsync(await file.arrayBuffer());
  const json = zip.file('dados.json');
  if (!json) throw new Error('Este arquivo não é um backup do Papyrus.');
  const data = JSON.parse(await json.async('string'));
  if (data.format !== FORMAT) throw new Error('Este arquivo não é um backup do Papyrus.');
  return { zip, data };
}

export async function restoreBackup({ zip, data }) {
  const keepKey = await db.getSetting('geminiKey', '');
  await db.clearAll();
  await db.putMany('trades', data.trades || []);
  await db.putMany('studies', data.studies || []);
  await db.putMany('chats', data.chats || []);
  await db.putMany('settings', data.settings || []);
  await db.putMany('days', data.days || []);
  await db.putMany('students', data.students || []);
  if (keepKey) await db.setSetting('geminiKey', keepKey);
  const imgs = [];
  for (const m of data.images || []) {
    const f = zip.file(m.file);
    if (!f) continue;
    const blob = new Blob([await f.async('uint8array')], { type: m.type || 'image/png' });
    imgs.push({ id: m.id, ownerId: m.ownerId, moment: m.moment, caption: m.caption, createdAt: m.createdAt, blob });
  }
  if (imgs.length) await db.putMany('images', imgs);
  await db.setSetting('lastBackupAt', Date.now());
  resetCatalogCache();
  return { trades: (data.trades || []).length, studies: (data.studies || []).length, images: imgs.length };
}
