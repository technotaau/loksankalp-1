/* संकल्प साथी : जवाबों की आवाज़ एक बार बनाकर रख लेने वाला औज़ार।
 *
 * क्यों : अभी साथी फ़ोन की अपनी आवाज़ (speechSynthesis) से बोलता है। वह हर
 * फ़ोन पर अलग है, कहीं भद्दी है, और कहीं है ही नहीं। जवाब तय हैं, हर बार नए
 * नहीं बनते, इसलिए उन्हें एक बार अच्छी आवाज़ में बुलवाकर MP3 बना लेना ही
 * सबसे सस्ता और सबसे पक्का रास्ता है। उसके बाद हर बार का ख़र्च शून्य है,
 * आवाज़ हर फ़ोन पर एक जैसी है, और कोई चाबी ब्राउज़र में नहीं रखनी पड़ती।
 *
 * चाबी : ELEVENLABS_API_KEY पर्यावरण में होनी चाहिए, या इस सत्र का proxy
 * उसे अपने आप जोड़ देता है। चाबी इस फ़ाइल में कभी मत लिखिए।
 *
 * चलाइए :
 *   node tools/awaz-banao.cjs --awazein          आवाज़ों की सूची देखिए
 *   node tools/awaz-banao.cjs --namune           चार आवाज़ों में एक ही नमूना
 *   node tools/awaz-banao.cjs --awaz <voice_id> --kitne 5    पहले पाँच जवाब
 *   node tools/awaz-banao.cjs --awaz <voice_id>              सारे जवाब
 *
 * जो फ़ाइल पहले से बनी है उसे छोड़ देता है, इसलिए बीच में रुककर दोबारा
 * चलाया जा सकता है। --dobara लिखने पर सब फिर से बनती हैं।
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const JAWAB = path.join(ROOT, 'saathi', 'jawab.json');
const OUT = path.join(ROOT, 'saathi', 'awaz');
const SUCHI = path.join(OUT, 'suchi.json');
const API = 'https://api.elevenlabs.io';

/* सस्ता और बहुभाषी। दाम लगभग $0.04 प्रति हज़ार अक्षर, यानी 238 जवाबों के
   1,30,406 अक्षरों पर लगभग $5। महँगा पर कुछ बेहतर चाहिए तो --model से
   बदलिए; तब ख़र्च लगभग दुगना हो जाता है। */
const MODEL = arg('model') || 'eleven_flash_v2_5';

function arg(naam) {
  const i = process.argv.indexOf('--' + naam);
  return i >= 0 ? process.argv[i + 1] : null;
}
function hai(naam) { return process.argv.indexOf('--' + naam) >= 0; }

function chabi() {
  /* proxy चाबी को अपने आप जोड़ देता है, पर header भेजना ज़रूरी है, वरना
     कुछ ग्राहक पुस्तकालय अनुरोध बनाते ही नहीं। इसलिए नक़ली मान। */
  return process.env.ELEVENLABS_API_KEY || 'proxy-will-inject';
}

async function maango(rasta, vikalp) {
  const r = await fetch(API + rasta, Object.assign({
    headers: Object.assign({ 'xi-api-key': chabi() }, (vikalp || {}).headers || {})
  }, vikalp || {}));
  return r;
}

async function awazeinDikhao() {
  const r = await maango('/v1/voices');
  if (!r.ok) return nakaam(r);
  const d = await r.json();
  const list = d.voices || [];
  console.log('कुल ' + list.length + ' आवाज़ें\n');
  list.forEach(v => {
    const l = (v.labels || {});
    console.log([
      v.voice_id,
      (v.name || '').padEnd(18),
      (l.gender || '?').padEnd(8),
      (l.accent || l.language || '-').padEnd(14),
      (l.use_case || l.description || '')
    ].join('  '));
  });
  console.log('\nहिंदी के लिए कोई भी बहुभाषी आवाज़ चलती है; मॉडल ' + MODEL + ' भाषा ख़ुद पहचानता है।');
}

/* एक ही वाक्य कई आवाज़ों में, ताकि कान से चुना जा सके। */
const NAMUNA = 'नमस्ते। मैं संकल्प साथी हूँ। नशे से जुड़ा कोई भी सवाल ' +
  'बोलकर पूछिए। जैसे, आदत और लत में क्या अंतर है। मैं आपको वही जवाब ' +
  'सुनाऊँगा जो नई किरण नशा मुक्ति केंद्र से मंज़ूर है।';

async function namuneBanao() {
  const r = await maango('/v1/voices');
  if (!r.ok) return nakaam(r);
  const d = await r.json();
  const chune = (arg('awazein') || '').split(',').map(s => s.trim()).filter(Boolean);
  let list = (d.voices || []);
  list = chune.length ? list.filter(v => chune.includes(v.voice_id) || chune.includes(v.name))
                      : list.slice(0, 4);
  fs.mkdirSync(path.join(OUT, 'namune'), { recursive: true });
  for (const v of list) {
    const f = path.join(OUT, 'namune', safe(v.name || v.voice_id) + '.mp3');
    const ok = await bolo(NAMUNA, v.voice_id, f);
    console.log((ok ? '✓' : '✗') + '  ' + (v.name || v.voice_id) + '  ->  ' + f);
  }
  console.log('\nसुनकर बताइए कौन सी चाहिए, फिर उसी voice_id से सारे जवाब बनेंगे।');
}

function safe(s) { return String(s).replace(/[^A-Za-z0-9._-]/g, '-'); }

async function bolo(text, voiceId, outFile) {
  const r = await maango('/v1/text-to-speech/' + voiceId, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'audio/mpeg' },
    body: JSON.stringify({
      text: text,
      model_id: MODEL,
      /* 32kbps काफ़ी है : यह बोली है, संगीत नहीं। गाँव का फ़ोन एक जवाब पर
         लगभग 150 KB उतारता है, जो 3G पर भी चल जाता है। */
      output_format: 'mp3_22050_32'
    })
  });
  if (!r.ok) { await nakaam(r); return false; }
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 500) { console.log('   बहुत छोटी फ़ाइल आई, कुछ गड़बड़ है'); return false; }
  fs.writeFileSync(outFile, buf);
  return true;
}

async function nakaam(r) {
  let t = '';
  try { t = await r.text(); } catch (e) { /* चलने दीजिए */ }
  console.error('ख़राबी : HTTP ' + r.status + '  ' + t.slice(0, 300));
  if (r.status === 401) console.error('चाबी नहीं पहुँची। ELEVENLABS_API_KEY देखिए।');
  return false;
}

async function sabBanao() {
  const voiceId = arg('awaz');
  if (!voiceId) {
    console.error('कौन सी आवाज़? --awaz <voice_id> लिखिए।');
    console.error('सूची के लिए : node tools/awaz-banao.cjs --awazein');
    process.exit(1);
  }
  const jawab = JSON.parse(fs.readFileSync(JAWAB, 'utf8'));
  const kitne = Number(arg('kitne') || 0);
  const kaam = (kitne > 0 ? jawab.slice(0, kitne) : jawab);
  fs.mkdirSync(OUT, { recursive: true });

  const suchi = fs.existsSync(SUCHI) ? JSON.parse(fs.readFileSync(SUCHI, 'utf8')) : {};
  let bane = 0, chhute = 0, bigde = 0, akshar = 0;

  for (const j of kaam) {
    const f = path.join(OUT, j.id + '.mp3');
    if (!hai('dobara') && fs.existsSync(f)) { chhute++; continue; }
    const ok = await bolo(j.a, voiceId, f);
    if (ok) {
      bane++; akshar += j.a.length;
      suchi[j.id] = { file: j.id + '.mp3', akshar: j.a.length,
                      bytes: fs.statSync(f).size, awaz: voiceId, model: MODEL };
      process.stdout.write('\r बने ' + bane + ' / ' + kaam.length + '   ');
    } else { bigde++; }
    /* एक साथ न भेजिए : दर की सीमा पर 429 आता है और आधी फ़ाइलें ख़राब बनती हैं। */
    await new Promise(s => setTimeout(s, 250));
  }
  fs.writeFileSync(SUCHI, JSON.stringify(suchi, null, 1) + '\n');
  console.log('\n\nबने ' + bane + ' | पहले से थे ' + chhute + ' | बिगड़े ' + bigde);
  console.log('अक्षर ' + akshar.toLocaleString('hi-IN') +
              '  ≈ $' + (akshar * 0.04 / 1000).toFixed(2) + ' (flash की दर से)');
  console.log('सूची : ' + SUCHI);
}

(async () => {
  if (hai('awazein')) return awazeinDikhao();
  if (hai('namune')) return namuneBanao();
  return sabBanao();
})().catch(e => { console.error(e); process.exit(1); });
