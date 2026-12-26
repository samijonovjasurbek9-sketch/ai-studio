const $ = id => document.getElementById(id);
const call = (c, d) => window.studio.call(c, d);
const say = t => $('status').textContent = t;
let image = '', video = '', slides = [];
document.querySelectorAll('[data-page]').forEach(b => b.onclick = () =>
  document.querySelectorAll('section').forEach(s => s.hidden = s.id !== b.dataset.page));
function on(id, job) {
  $(id).onclick = async () => {
    $(id).disabled = true; say('Kuting...');
    try { say(await job() || 'Tayyor.'); } catch (e) { say(e.message); }
    $(id).disabled = false;
  };
}
const need = id => { const v = $(id).value.trim(); if (!v) throw new Error('Avval matn kiriting.'); return v; };
on('makeImage', async () => {
  image = await call('ai:image', { prompt: need('imagePrompt'), size: $('imageSize').value, quality: $('imageQuality').value });
  $('imageOut').innerHTML = `<img src="${image}">`; $('saveImage').disabled = false;
});
on('makeVideo', async () => {
  video = await call('ai:video', { prompt: need('videoPrompt'), ratio: $('videoRatio').value, duration: Number($('videoDuration').value) });
  $('videoOut').innerHTML = `<video controls src="${video}"></video>`; $('saveVideo').disabled = false;
});
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slideHtml = () => slides.map(s => `<div class="slide"><h2>${esc(s.title)}</h2><p>${esc(s.body)}</p></div>`).join('');
on('makeSlides', async () => {
  const raw = await call('ai:text', { prompt: `Create a ${$('slideCount').value}-slide presentation in ${$('slideLang').value} about: ${need('slideTopic')}. Return ONLY a valid JSON array of objects with title and body strings.` });
  slides = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));
  $('slidesOut').innerHTML = slideHtml(); $('saveSlides').disabled = false;
});
on('saveImage', () => call('file:save', { dataUrl: image, name: 'ai-image.png' }));
on('saveVideo', () => call('file:save', { dataUrl: video, name: 'ai-video.mp4' }));
on('saveSlides', () => call('file:pdf', `<meta charset="utf-8"><style>body{font-family:Arial}.slide{page-break-after:always;padding:20mm;white-space:pre-wrap}</style>${slideHtml()}`));
on('saveSettings', () => call('config:save', { openaiKey: $('openaiKey').value.trim(), googleProject: $('googleProject').value.trim(), googleToken: $('googleToken').value.trim() }));
call('config:get').then(c => ['openaiKey', 'googleProject', 'googleToken'].forEach(k => $(k).value = c[k] || ''));
