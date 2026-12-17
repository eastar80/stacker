// 소개 페이지(intro/)의 실제 화면 세 장을 다시 찍는다:  node tools/intro-capture.js
// 게임 본체를 그대로 띄우되 (1) 자동으로 블록을 놓기 위한 창구(window.__g)를 임시 사본에만
// 심고 (2) 랭킹 서버 요청을 예시 데이터로 가로챈다 — 실제 랭킹을 읽지도 쓰지도 않는다.
// 한글 글꼴(Pretendard 등)이 깔려 있어야 글자가 제대로 찍힌다. 블록 색은 판마다 달라진다.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'intro', 'screens');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'stacker-cap-'));
const HOOK = "  reset();\n  loadBoard();\n  frame();";
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
if (!src.includes(HOOK)) throw new Error('index.html 끝의 reset/loadBoard/frame 호출을 찾지 못했다');
fs.writeFileSync(path.join(TMP, 'index.html'), src.replace(HOOK,
  "  window.__g = { get mover(){return mover}, get blocks(){return blocks}, get state(){return state}, drop };\n" + HOOK));
const names = [['하늘',212,14],['도토리',187,11],['mint',163,12],['별똥별',141,9],['고래',128,8],['루피',117,9],['단비',96,7],['콩떡',88,6],['JAY',74,6],['모카',61,5],['보리',52,4],['솜사탕',47,5]];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await ctx.newPage();
  let mine = null;
  await p.route('**/rest/v1/**', async r => {
    const u = r.request().url(), m = r.request().method();
    if (m === 'POST') { const d = r.request().postDataJSON(); mine = [d.name, d.score, d.combo]; return r.fulfill({ status: 201, body: '' }); }
    if (u.includes('name_owners')) return r.fulfill({ json: [] });
    if (u.includes('select=player_id')) return r.fulfill({ status: 206, headers: { 'content-range': '0-0/5', 'access-control-expose-headers': 'content-range' }, json: [] });
    const combo = u.includes('best_by_combo');
    const rows = (mine ? [...names, mine] : names).map(([name, score, c], i) => ({ name, score, combo: c, stage: 'sprout', player_id: 'x' + i, reached_at: '2026-12-0' + (1 + i % 9) }));
    rows.sort((a, z) => combo ? z.combo - a.combo : z.score - a.score);
    r.fulfill({ json: u.includes('stage=eq.sprout') ? rows : rows.slice(0, 6).map(x => ({ ...x, score: Math.round(x.score * .7) })) });
  });
  await p.goto('file://' + path.join(TMP, 'index.html'));
  await p.waitForTimeout(1200);
  const shots = {};
  const shot = async n => { shots[n] = (await p.screenshot()).toString('base64'); };
  await shot('start');
  const play = plan => p.evaluate(plan => new Promise(res => {
    const g = window.__g; let i = 0, prev = null;
    if (g.state === 'ready') g.drop();
    const tick = () => {
      if (i >= plan.length) return res();
      const top = g.blocks[g.blocks.length - 1], m = g.mover, d = m.x - top.x, want = plan[i];
      let go = false;
      if (want === 'P') go = Math.abs(d) <= Math.max(2, m.speed * 0.6);
      else if (want === 'X') go = Math.abs(d) > top.w + 3;
      else go = Math.abs(Math.abs(d) - want) <= 2.5;
      prev = d;
      if (go) { const n = g.blocks.length; g.drop(); if (g.blocks.length > n || g.state !== 'play') { i++; prev = null; } }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), plan);
  await play(['P', 'P', 28, 'P', 'P', 22, 'P', 'P']);
  await play(['P']);
  await p.waitForTimeout(170);
  await shot('play');
  await play(['P', 'P', 'P', 30, 'P', 'P', 'P', 'P', 'P', 'P', 'P', 26, 'P', 'P', 'P', 40, 30, 'P', 60, 'P', 'X']);
  await p.waitForTimeout(900);
  await p.fill('#nameInput', '새싹');
  await p.tap('#saveBtn');
  await p.waitForTimeout(1500);
  await shot('rank');
  // 크로미움은 webp 로 바로 못 찍는다 — 캔버스를 거쳐 바꾼다
  for (const [n, b64] of Object.entries(shots)) {
    const webp = await p.evaluate(async b64 => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/webp', 0.84).split(',')[1];
    }, b64);
    fs.writeFileSync(path.join(OUT, n + '.webp'), Buffer.from(webp, 'base64'));
  }
  await b.close();
})();
