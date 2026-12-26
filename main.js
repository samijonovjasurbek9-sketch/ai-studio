const { app, BrowserWindow, ipcMain, safeStorage, dialog } = require('electron');
const path = require('path'), fs = require('fs');
let win;
const cfg = () => path.join(app.getPath('userData'), 'settings.bin');
const read = () => { try { return JSON.parse(safeStorage.decryptString(fs.readFileSync(cfg()))); } catch { return {}; } };
app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1280, height: 860, backgroundColor: '#090d18',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true } });
  win.loadFile('index.html');
});
app.on('window-all-closed', () => app.quit());
ipcMain.handle('config:get', () => read());
ipcMain.handle('config:save', (_e, c) => {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Shifrlash mavjud emas, kalitlar saqlanmadi.');
  fs.writeFileSync(cfg(), safeStorage.encryptString(JSON.stringify(c)));
});
async function post(url, token, body) {
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error?.message || d.message || `API xatosi: HTTP ${r.status}`);
  return d;
}
function openai() {
  const { openaiKey } = read();
  if (!openaiKey) throw new Error('Avval Settings bo‘limida OpenAI API key kiriting.');
  return openaiKey;
}
ipcMain.handle('ai:text', async (_e, { prompt }) => {
  const d = await post('https://api.openai.com/v1/responses', openai(), { model: 'gpt-6.3-astra', input: prompt });
  return (d.output || []).flatMap(x => x.content || []).filter(x => x.type === 'output_text').map(x => x.text).join('\n');
});
ipcMain.handle('ai:image', async (_e, { prompt, size, quality }) => {
  const d = await post('https://api.openai.com/v1/images/generations', openai(), { model: 'gpt-image-2.5-flare', prompt, size, quality, n: 1 });
  if (!d.data?.[0]?.b64_json) throw new Error('API rasm qaytarmadi.');
  return `data:image/png;base64,${d.data[0].b64_json}`;
});
ipcMain.handle('ai:video', async (_e, { prompt, ratio, duration }) => {
  const { googleToken, googleProject } = read();
  if (!googleToken || !googleProject) throw new Error('Settings bo‘limida Google Project ID va access token kiriting.');
  const d = await post(`https://aiplatform.googleapis.com/v1beta1/projects/${encodeURIComponent(googleProject)}/locations/global/interactions`, googleToken, {
    model: 'gemini-omni-1.2-flash', store: false, input: [{ type: 'text', text: prompt }],
    response_format: [{ type: 'video', delivery: 'inline', aspect_ratio: ratio, duration: `${duration}s` }] });
  const v = (d.steps || []).flatMap(s => s.content || []).find(c => c.type === 'video' && c.data);
  if (!v) throw new Error('Video javobi kelmadi. Model ruxsatlarini tekshiring.');
  return `data:${v.mime_type || 'video/mp4'};base64,${v.data}`;
});
async function save(name, bytes) {
  const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: name });
  if (!canceled && filePath) fs.writeFileSync(filePath, bytes);
}
ipcMain.handle('file:save', (_e, { dataUrl, name }) => save(name, Buffer.from(dataUrl.split(',')[1], 'base64')));
ipcMain.handle('file:pdf', async (_e, html) => {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  try {
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    await save('AI-Studio-Slides.pdf', await w.webContents.printToPDF({ printBackground: true, pageSize: 'A4', landscape: true }));
  } finally { w.destroy(); }
});
