/* =========================================================
   Article parsing and rendering
   ========================================================= */
function parseRaw(text){
  const t = text.replace(/\r/g, "");
  const get = re => { const m = t.match(re); return m ? m[1].trim() : ""; };
  const title = get(/TITLE:\s*(.+)/);
  const title_zh = get(/TITLE_ZH:\s*(.+)/);
  let body = "", practice = "";
  const bi = t.search(/BODY:\s*/);
  if (bi >= 0){
    const rest = t.slice(bi).replace(/^BODY:\s*/, "");
    const pi = rest.search(/\n\s*PRACTICE:/);
    body = (pi >= 0 ? rest.slice(0, pi) : rest).trim();
    if (pi >= 0) practice = rest.slice(pi).replace(/^\s*PRACTICE:\s*/, "").trim();
    else body = body.replace(/\n\s*P(R(A(C(T(I(C(E(:)?)?)?)?)?)?)?)?\s*$/, "").trim();
  }
  return {title:title.replace(/^TITLE_ZH:.*/, ""), title_zh, body, practice};
}
function cleanBraces(s){ return s.replace(/\{\{|\}\}|\(\(|\)\)|\[\[|\]\]|\*\*/g, "").replace(/\|(?:\d+|[A-Z]\d?)\b/g, "").replace(/\*(?=[A-Za-z])|(?<=[A-Za-z])\*/g, ""); }
function parseSegs(p){
  p = p.replace(/\*\*([^*|]+)\|(\d+)\*\*/g, "{{$1|$2}}").replace(/\[\[([^\]|]+)\|(\d+)\]\]/g, "{{$1|$2}}");
  /* 句型的編號是字母（A、B、R1）：AI 偶爾用錯括號寫成 [[…|B]]、**…|B**、{{…|B}}，都當成句型 */
  p = p.replace(/\[\[([^\]|]+)\|([A-Z]\d?)\]\]/g, "(($1|$2))").replace(/\*\*([^*|]+)\|([A-Z]\d?)\*\*/g, "(($1|$2))").replace(/\{\{([^{}|]+)\|([A-Z]\d?)\}\}/g, "(($1|$2))");
  /* AI 偶爾沒照格式：{{word}}、**word**、*word*、[[word]] 也當成標記的字（沒有編號，靠字本身對回單字表） */
  p = p.replace(/\{\{([^{}|]+)\}\}/g, "{{$1|}}").replace(/\*\*([A-Za-z][^*|{}()]{0,40}?)\*\*/g, "{{$1|}}").replace(/\[\[([A-Za-z][^\]|]{0,40}?)\]\]/g, "{{$1|}}")
    .replace(/(^|[^*A-Za-z])\*([A-Za-z][A-Za-z'’ -]{0,40}?[A-Za-z]|[A-Za-z])\*(?![*A-Za-z])/g, "$1{{$2|}}");
  p = p.replace(/\{\{([^{}|]*)(?:\|[^{}]*)?$/, "$1").replace(/\(\(([^()|]*)(?:\|[^()]*)?$/, "$1");
  const re = /\{\{([^{}|]+)\|([^{}]*)\}\}|\(\(([^()|]+)\|([^()]*)\)\)/g;
  const out = []; let last = 0, m;
  while ((m = re.exec(p))){
    if (m.index > last) out.push({t:"plain", text:cleanBraces(p.slice(last, m.index))});
    if (m[1] !== undefined) out.push({t:"kw", text:m[1], ref:m[2].trim()});
    else out.push({t:"pt", text:m[3], ref:m[4].trim()});
    last = re.lastIndex;
  }
  if (last < p.length) out.push({t:"plain", text:cleanBraces(p.slice(last))});
  return dedupePats(out);
}
/* 第一層修正：AI 有時把字寫了一次，又在標記裡再寫一次——
   單字："the lobby {{lobby|0}}"、句型："You want to ((I want to|A)) eat"。
   留下標記、拿掉旁邊重複的那份；句型保留 AI 實際寫的主詞。顯示時就跑，所以舊文章也會修好。 */
const FIX = {n:0};
const WORD_RE = /[A-Za-z][A-Za-z'’-]*/g;
function sameWord(a, b){
  a = a.toLowerCase().replace(/’/g, "'"); b = b.toLowerCase().replace(/’/g, "'");
  if (a === b) return true;
  const n = Math.max(3, Math.min(a.length, b.length) - 2);
  return a.length > 3 && b.length > 3 && a.slice(0, n) === b.slice(0, n);   /* settle / settled / settles */
}
/* plain 文字結尾（或開頭）是不是跟 words 一樣的幾個字；回傳要切掉的位置 */
function copyAtEnd(text, words, loose){
  const toks = [...text.matchAll(WORD_RE)];
  if (toks.length < words.length) return -1;
  const tail = toks.slice(toks.length - words.length);
  if (text.slice(tail[tail.length - 1].index + tail[tail.length - 1][0].length).trim()) return -1;   /* 中間隔了標點就不算 */
  const ok = tail.every((t, i) => (loose && i === 0) || sameWord(t[0], words[i]));
  return ok ? tail[0].index : -1;
}
function copyAtStart(text, words){
  const toks = [...text.matchAll(WORD_RE)].slice(0, words.length);
  if (toks.length < words.length || text.slice(0, toks[0].index).trim()) return -1;
  return toks.every((t, i) => sameWord(t[0], words[i])) ? toks[toks.length - 1].index + toks[toks.length - 1][0].length : -1;
}
function dedupePats(out){
  for (let i = 0; i < out.length; i++){
    const seg = out[i]; if (seg.t !== "pt" && seg.t !== "kw") continue;
    const words = seg.text.match(WORD_RE) || []; if (!words.length) continue;
    const prev = out[i - 1], next = out[i + 1];
    if (prev && prev.t === "plain"){
      /* 句型的主詞常常不一樣（You want to / I want to）：第一個字不比，留下 AI 實際寫的那份 */
      const loose = seg.t === "pt" && words.length > 2;
      let at = copyAtEnd(prev.text, words, loose);
      /* 單字只重複了前半：「settle {{settled in|1}}」 */
      for (let k = words.length - 1; at < 0 && seg.t === "kw" && k >= 1; k--) at = copyAtEnd(prev.text, words.slice(0, k), false);
      if (at >= 0){
        const copy = prev.text.slice(at).trim();
        prev.text = prev.text.slice(0, at);
        if (seg.t === "pt") seg.text = copy;
        FIX.n++;
        if (!prev.text){ out.splice(i - 1, 1); i--; }
        continue;
      }
    }
    if (next && next.t === "plain"){
      const end = copyAtStart(next.text, words);
      if (end >= 0){ next.text = next.text.slice(end); FIX.n++; if (!next.text){ out.splice(i + 1, 1); } }
    }
  }
  /* 一般文字裡連續重複的字：「good career career」→「good career」（短字和 that、had 這種本來就可能連用的不動） */
  const KEEP = new Set(["that", "had", "very", "knock", "bye", "really", "never", "again"]);
  out.forEach(seg => {
    if (seg.t !== "plain") return;
    seg.text = seg.text.replace(/\b([A-Za-z]{4,})(\s+)\1\b/gi, (m, w, sp) => { if (KEEP.has(w.toLowerCase())) return m; FIX.n++; return w; });
  });
  /* 標記和前一個字一樣：「career {{career|2}}」已在上面處理；標記後面緊接同一個標記的字也處理掉了 */
  return out;
}
/* 把一篇文章的標記整理好再存（第一層），回傳修正了幾處 */
function fixMarkup(body){
  const before = FIX.n;
  const paras = String(body || "").replace(/\r/g, "").trim().split(/\n\s*\n/);
  const fixed = paras.map(p => parseSegs(p.replace(/\n/g, " ").trim()).map(s => s.t === "kw" ? "{{" + s.text + "|" + s.ref + "}}" : s.t === "pt" ? "((" + s.text + "|" + s.ref + "))" : s.text).join("").replace(/ {2,}/g, " ").replace(/ ([,.!?;:])/g, "$1")).join("\n\n");
  return {body:fixed, fixes:FIX.n - before};
}
/* 第二層核對：每個目標單字、句型實際用了幾次，還有沒有修不掉的怪地方（給之後要不要請 AI 修判斷用） */
function checkArticle(body, wordIdx, pats){
  const segs = String(body || "").split(/\n\s*\n/).flatMap(p => parseSegs(p));
  const kw = {}, pt = {};
  segs.forEach(s => { if (s.t === "kw") kw[s.ref] = (kw[s.ref] || 0) + 1; if (s.t === "pt") pt[s.ref] = (pt[s.ref] || 0) + 1; });
  const issues = [];
  (wordIdx || []).forEach(i => { if (!kw[i]) issues.push("missing-word:" + i); });
  (pats || []).forEach(k => { if (!pt[k]) issues.push("missing-pattern:" + k); });
  const plain = segs.filter(s => s.t === "plain").map(s => s.text).join(" ");
  if (/\{\{|\}\}|\(\(|\)\)|\*\*|\[\[/.test(plain)) issues.push("broken-markup");
  const sents = stripMarkup(String(body || "").replace(/\n/g, " ")).split(/(?<=[.!?])\s+/).map(x => x.trim().toLowerCase()).filter(x => x.length > 12);
  if (new Set(sents).size < sents.length) issues.push("repeated-sentence");
  return {kw, pt, issues};
}
function stripMarkup(p){ return parseSegs(p).map(s => s.text).join(""); }
/* AI 標的字對回單字表。AI 常把編號寫錯（例如 {{harbor|3}}，3 其實是 lantern），點下去就會跳出別的字的解釋，
   所以編號指的字要真的是標起來的這幾個字（含變化形）才用；不是就照字本身找；都找不到回傳 -1（點了改成即時查這個字） */
function kwFits(text, en){
  const key = wkey(en).split(" ").filter(Boolean); if (!key.length) return false;
  const toks = String(text).toLowerCase().replace(/’/g, "'").match(/[a-z][a-z'-]*/g) || [];
  const near = (t, b) => wordForm(t, b) || (b.length >= 5 && t.length >= 4 && t.slice(0, b.length - 2) === b.slice(0, b.length - 2));
  return key.every(b => toks.some(t => near(t, b)));
}
function resolveKw(text, ref, words){
  const n = parseInt(ref, 10);
  if (!isNaN(n) && words[n] && kwFits(text, words[n].en)) return n;
  return words.findIndex(w => w && w.en && kwFits(text, w.en));
}
/* 單字的變化形：settle → settles / settled / settling；happy → happier；stop → stopped（不規則變化不算） */
function wordForm(t, b){
  t = t.toLowerCase().replace(/’/g, "'"); b = b.toLowerCase().replace(/’/g, "'");
  if (t === b) return true;
  if (b.length < 3) return false;
  const stem = b.replace(/e$/, ""), y = /[^aeiou]y$/.test(b) ? b.slice(0, -1) : "", dbl = /[^aeiou][aeiou][^aeiouwxy]$/.test(b) ? b + b.slice(-1) : "";
  for (const e of ["s", "es", "ed", "ing", "er", "ers", "est", "ly"]){
    if ((t === b + e && !(b.endsWith("e") && e[0] === "e")) || t === stem + e) return true;   /* care → cared，不會變成 career */
    if (dbl && t === dbl + e && /^(ed|ing|er|est)$/.test(e)) return true;
  }
  if (/(?:[^f]f|fe)$/.test(b) && t === b.replace(/fe?$/, "ves")) return true;   /* shelf → shelves、knife → knives */
  return !!y && ["ies", "ied", "ier", "iest", "ily"].some(e => t === y + e);
}
/* 比對用的寫法：去掉括號裡的補充、sb/sth 這類代稱，「A / B」只取第一個。例：「look forward to (doing sth)」→「look forward to」 */
const WK_SKIP = new Set(["sb", "sth", "someone", "somebody", "something", "one's", "oneself"]);
const wkey = en => (String(en || "").toLowerCase().replace(/’/g, "'").replace(/\([^)]*\)|\[[^\]]*\]/g, " ").split(/[\/;,]/)[0]
  .match(/[a-z][a-z'-]*/g) || []).filter(x => !WK_SKIP.has(x)).join(" ");
/* 單字庫：［收藏］頁的「每週單字」（每一週的）＋「我的收藏」。文章畫黃線的字只看這份，
   所以收藏、取消收藏、新的一週，舊文章重畫時都會跟著變。 */
function wordLibrary(){
  const out = [], seen = new Set();
  const add = (x, kind) => { const k = wkey(x && x.en); if (!k || seen.has(k)) return; seen.add(k); out.push({x, kind}); };
  Object.values(S.bank || {}).forEach(x => add(x, "star"));   /* 每週單字也收藏了：算收藏（黃色） */
  Object.values(S.weeks || {}).sort((a, b) => b.n - a.n).forEach(w => (w.words || []).forEach(x => add(x, "week")));
  return out;
}
/* 每週單字：淺綠底；收藏：黃色螢光筆 */
const kwClass = kind => kind === "star" ? "kw" : "kw wk";
/* 要畫線的字（片語先比）＋ keys（判斷 AI 標記的字還要不要畫線）。單字庫裡、文章沒有的字接在 ctx.words 後面，點了就看得到解釋。
   own：文章自己的單字也算（新聞單字、新手的範例文章） */
function markTargets(ctx, own){
  const list = [], keys = new Map();
  const add = (x, k, kind) => {
    const key = wkey(x.en); if (!key || keys.has(key)) return;
    if (k < 0){ k = ctx.words.findIndex(w => w && wkey(w.en) === key); if (k < 0){ k = ctx.words.length; ctx.words.push(Object.assign({}, x)); } }
    keys.set(key, kind);
    const t = key.split(" ");
    if (t.length > 1 || t[0].length >= 3) list.push({t, k, kind});   /* go、do 這種太短的字只在 AI 有標記時畫線 */
  };
  const lib = wordLibrary();
  lib.filter(e => e.kind === "star").forEach(e => add(e.x, -1, "star"));
  if (own) ctx.words.slice().forEach((x, i) => { if (x && x.en) add(x, i, "week"); });
  lib.filter(e => e.kind === "week").forEach(e => add(e.x, -1, "week"));
  list.sort((a, b) => b.t.length - a.t.length);
  return {list, keys};
}
/* AI 標記的這幾個字本身是不是單字庫裡的字（含變化形）；是的話回傳那個字 */
function matchTarget(text, list){
  const parts = String(text).split(/([A-Za-z][A-Za-z'’-]*)/), m = findMarks(parts, list);
  const pos = []; for (let i = 1; i < parts.length; i += 2) if (parts[i]) pos.push(i);
  const hit = pos.length && m[pos[0]];
  return hit && hit.end === pos[pos.length - 1] ? hit : null;
}
/* parts = text.split(單字)；回傳 {開始的位置: {end, k}}。片語中間只能隔空白 */
function findMarks(parts, targets){
  const pos = []; for (let i = 1; i < parts.length; i += 2) if (parts[i]) pos.push(i);
  const marks = {};
  for (let p = 0; p < pos.length;){
    let hit = null;
    for (const tg of targets){
      if (p + tg.t.length > pos.length) continue;
      let ok = true;
      for (let j = 0; j < tg.t.length && ok; j++){
        if (j && !/^\s+$/.test(parts[pos[p + j] - 1])) ok = false;
        else if (!wordForm(parts[pos[p + j]], tg.t[j])) ok = false;
      }
      if (ok){ hit = tg; break; }
    }
    if (hit){ marks[pos[p]] = {end:pos[p + hit.t.length - 1], k:hit.k, kind:hit.kind}; p += hit.t.length; } else p++;
  }
  return marks;
}
/* Returns HTML for the body; remembers sentences and paragraphs for taps and speech. */
function renderBody(body, ctxId, opts){
  const ctx = S.ctx[ctxId] = {sentences:[], paras:[], words:(opts.words || []).slice(), pats:opts.pats || {}};
  const tg = markTargets(ctx, opts.own), targets = tg.list;
  const paras = body.replace(/\r/g, "").trim().split(/\n\s*\n/).map(p => p.replace(/\n/g, " ").trim()).filter(Boolean);
  let si = 0, html = "";
  paras.forEach((p, pi) => {
    ctx.paras[pi] = stripMarkup(p);
    let buf = "", inner = "";
    for (const seg of parseSegs(p)){
      let sh = "", open = null;
      const parts = seg.text.split(/([A-Za-z][A-Za-z'’-]*)/);
      const marks = seg.t === "plain" ? findMarks(parts, targets) : {};
      for (let i = 0; i < parts.length; i++){
        const t = parts[i]; if (!t) continue;
        if (marks[i]){ open = marks[i]; sh += '<span class="' + kwClass(open.kind) + '" data-k="' + open.k + '">'; }
        if (i % 2 === 1){ sh += '<span class="w" data-s="' + si + '">' + esc(t) + "</span>"; buf += t; if (open && open.end === i){ sh += "</span>"; open = null; } }
        else {
          sh += esc(t); buf += t;
          if (/[.!?…]["”’)\]]*(\s|$)/.test(t) && buf.trim()){ ctx.sentences[si] = buf.trim(); si++; buf = ""; }
        }
      }
      if (seg.t === "kw"){
        /* AI 標記的字：在單字庫裡才畫線；不在（例如已經取消收藏）就不畫線，但點了還是看得到準備好的解釋 */
        let k = resolveKw(seg.text, seg.ref, ctx.words), kind = k >= 0 ? tg.keys.get(wkey(ctx.words[k].en)) : "";
        if (!kind){ const m = matchTarget(seg.text, targets); if (m){ k = m.k; kind = m.kind; } }
        inner += kind ? '<span class="' + kwClass(kind) + '" data-k="' + k + '">' + sh + "</span>" : k >= 0 ? '<span class="kw off" data-k="' + k + '">' + sh + "</span>" : sh;
      } else if (seg.t === "pt"){
        inner += '<span class="pt" data-p="' + esc(seg.ref) + '">' + sh + "</span>";
      } else inner += sh;
    }
    if (buf.trim()){ ctx.sentences[si] = buf.trim(); si++; }
    html += '<div class="para" data-pi="' + pi + '"><p>' + inner + (opts.cursor && pi === paras.length - 1 ? '<span class="cursor"></span>' : "") + '</p><button class="say" data-act="say-para" data-pi="' + pi + '" aria-label="朗讀這段">' + ICON.speaker + "</button>" +
      (opts.cursor ? "" : '<button class="say shadow-p' + (shadowSaved(ctx.paras[pi]) ? " has" : "") + '" data-act="shadow-para" data-pi="' + pi + '" aria-label="' + (shadowSaved(ctx.paras[pi]) ? "跟讀這段（看上次的評分）" : "跟讀這段") + '">' + MIC_SVG + "</button>") + "</div>";
  });
  return '<div class="text" data-ctx="' + ctxId + '">' + html + "</div>";
}

const COIN_IMG = "data:image/png;base64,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";

const ICON = {
  speaker:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
  stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  font:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19 9 5l5 14M5.8 14h6.4"/><path d="M15 19l3-8 3 8M15.9 16.5h4.2"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  flag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>',
  chev:'<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  check:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  key:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 9.2-9.2M17 6l3 3M14.5 8.5l2 2"/></svg>',
  star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-4 4.2-6 7.5-6s6.3 2 7.5 6"/></svg>',
  starOn:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>'
};
