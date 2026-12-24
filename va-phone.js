/* va-phone.js - phone (Android) voice settings: voice choice, speed, pitch, install data, test */
(function () {
  'use strict';
  const VA = window.VA; if (!VA || !VA.tts) return;
  const SAMPLE = { hi: 'नमस्ते रोहन जी, आज का ट्रेडिंग जर्नल तैयार है।', en: 'Hello Rohan ji, your trading journal is ready.' };
  const el = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css || ''; if (text) e.textContent = text; return e; };
  const CSS = 'display:block;width:100%;margin:6px 0 12px;padding:10px;border-radius:10px';
  function close() { const o = document.getElementById('ph-ov'); if (o) o.remove(); VA.tts.stop(); }
  async function open() {
    close();
    const ov = el('div', 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.7);overflow:auto;padding:24px 14px'); ov.id = 'ph-ov';
    const box = el('div', 'background:#111;color:#fff;border-radius:16px;padding:16px;max-width:460px;margin:auto');
    ov.appendChild(box); document.body.appendChild(ov);
    box.appendChild(el('h3', '', 'Phone voice'));
    for (const l of ['hi', 'en']) {
      box.appendChild(el('label', '', l === 'hi' ? 'Hindi voice' : 'English voice'));
      const s = el('select', CSS); box.appendChild(s);
      const list = await VA.tts.voices(l);
      s.add(new Option(list.length ? 'Auto' : 'Voice nahi mili - neeche se install karein', ''));
      list.forEach((v, i) => s.add(new Option((i + 1) + '. ' + v.name + (v.local ? ' (offline)' : ' (internet)'), v.name)));
      s.value = VA.prefs.voice[l] || '';
      s.onchange = () => { VA.prefs.voice[l] = s.value; VA.savePrefs(); VA.tts.phoneSpeak(SAMPLE[l], l); };
    }
    for (const [key, name] of [['rate', 'Speed'], ['pitch', 'Pitch']]) {
      const lab = el('label', '', name + ': ' + VA.prefs[key]), r = el('input', CSS);
      r.type = 'range'; r.min = 0.7; r.max = 1.4; r.step = 0.05; r.value = VA.prefs[key];
      r.oninput = () => { VA.prefs[key] = Number(r.value); lab.textContent = name + ': ' + r.value; VA.savePrefs(); };
      box.append(lab, r);
    }
    const btn = (t, f) => { const b = el('button', CSS, t); b.type = 'button'; b.onclick = f; box.appendChild(b); };
    btn('✨ Auto best voice', async () => { for (const l of ['hi', 'en']) { const v = await VA.tts.voices(l); const b = v.find(x => x.local) || v[0]; VA.prefs.voice[l] = b ? b.name : ''; } VA.savePrefs(); VA.tts.phoneSpeak(SAMPLE.hi, 'hi'); open(); });
    btn('▶ Hindi test', () => VA.tts.phoneSpeak(SAMPLE.hi, 'hi'));
    btn('▶ English test', () => VA.tts.phoneSpeak(SAMPLE.en, 'en'));
    btn('⬇ Voice data install karein', () => VA.tts.openInstall());
    btn('↻ Voices refresh', () => { VA.tts.refresh(); open(); });
    btn('✕ Band karein', close);
  }
  VA.phoneUI = open;
})();
