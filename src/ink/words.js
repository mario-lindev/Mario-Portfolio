// All the words over the painting, as real HTML: inscriptions, the paper slip, the colophon and the line of nine places.
// Also `plain(box)`: the same content as a painted page, for browsers without WebGL2.
import './words.css';
import './hand.css';
import {FILTERS, drops, line, rule, sketch} from './hand.js';
import * as SPOTS from './places.js';
import {HOURS} from './palette.js';
import {projects} from '../projects.js';
import {languages, latestPost, organizations, school} from '../profile.js';
import {NAME, SEAL, colophon, cover, credits, pictures, reworded, views, words} from './text.js';

const {PLACES} = SPOTS, LIST = PLACES.map(p => ({...projects.find(x => x.id === p.id), ...views[p.id], place: p.place, clock: p.clock, hour: p.hour})), LAST = LIST.length - 1;
const index = id => LIST.findIndex(p => p.id === id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const html = text => { const t = document.createElement('template'); t.innerHTML = text; return t.content.firstElementChild; };
const out = 'target="_blank" rel="noreferrer"', zh = 'lang="zh-Hans"';
const link = ([href, label]) => `<li><a href="${esc(href)}" ${href.startsWith('/models/') ? 'download' : out}>${esc(label)}${href.startsWith('/models/') ? ` <small>.${href.split('.').pop()}</small>` : ''}</a></li>`;

let webgl; export const needsPlain = () => !(webgl ??= !!document.createElement('canvas').getContext('webgl2'));

// ---- Colours of each hour, always from the palette, so words belong to the painting they stand on ----
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const COLOURS = Object.fromEntries(Object.entries(HOURS).map(([k, h]) => [k, h.flip
  ? {text: mix(h.ink, '#fff4d8', .62), soft: mix(h.ink, '#fff4d8', .3), mist: h.paper, sky: mix(h.paper, h.skyTop, .5), sheet: mix(h.paper, h.high, .45), line: h.ink, silk: h.mid, red: '#b23a1e', dark: 1}
  : k === 'smoke' ? {text: '#140502', soft: '#1c0703', mist: h.fog, sky: h.fog, sheet: '#f4a868', line: '#3a0f04', silk: h.low, red: '#6a1406', dark: 0}
  : {text: mix(h.ink, '#000000', .3), soft: mix(h.ink, h.shade, k === 'gold' ? .1 : .4), mist: h.fog, sky: mix(h.sky, h.skyTop, .5), sheet: mix(h.fog, '#fffaf0', k === 'gold' ? .5 : .25), line: h.ink, silk: h.low, red: h.redDark, dark: 0}]));
const colours = ([a, b, t]) => { const x = COLOURS[a], y = COLOURS[b], o = {}; for (const k in x) o[k] = typeof x[k] === 'string' ? mix(x[k], y[k], t) : x[k]; return o; };
const paint = (el, c) => { for (const k of ['text', 'soft', 'mist', 'sky', 'sheet', 'line', 'silk', 'red']) el.style.setProperty('--' + k, c[k]); el.dataset.dark = c.dark ? 'yes' : ''; };
const LOOKS = LIST.map(p => colours(p.hour)), COVER = COLOURS.fog, FINAL = colours(SPOTS.END?.hour ?? ['fog', 'fog', 0]);

// ---- What is written on a slip ----
const seal = `<i class="seal" aria-hidden="true">${SEAL}</i>`;
function album(p){
  const all = pictures[p.id]; if (!all) return ''; const [small, large, label, fit] = all[0];
  return `<figure class="album"><button type="button" class="leaf${fit ? ' whole' : ''}" data-large="${large}" aria-label="Enlarge: ${esc(label)}"><img src="${small}" alt="${esc(p.name)}: ${esc(label)}" decoding="async" loading="lazy"/></button><figcaption>${esc(label)}</figcaption>
    ${all.length > 1 ? `<div class="leaves" role="group" aria-label="Pictures of ${esc(p.name)}">${all.map(([s, l, t], n) => `<button type="button" data-small="${s}" data-large="${l}" data-label="${esc(t)}" aria-pressed="${!n}" aria-label="${esc(t)}"><img src="${s}" alt="" decoding="async" loading="lazy"/></button>`).join('')}</div>` : ''}</figure>`;
}
// Paragraphs go side by side in columns, as on a handscroll; a column holds about this many letters.
function columns(p, room = 520){
  const all = [...p.text.map(t => `<p>${esc(reworded[t] ?? t)}</p>`), ...p.views.filter(v => v.note).map(v => `<p class="note">${esc(v.note)}</p>`)], cols = [[]], size = c => Math.max(1, Math.min(1.5, c.join('').length / 390)).toFixed(2); let n = 0;
  for (const t of all) { if (n && n + t.length > room) { cols.push([]); n = 0; } cols.at(-1).push(t); n += t.length; }
  return cols.map(c => `<div class="col" style="--w:${size(c)}">${c.join('')}</div>`).join('');
}
const why = p => `<div class="why"><h3>${words.why}</h3><p>${esc(p.why)}</p></div>`;
const links = p => `<ul class="links">${[...p.links, ...(p.files ?? [])].map(link).join('')}</ul>`;
const day = p => esc(p.when ?? `${p.clock}, ${p.place}`);
const slipOf = p => { const pics = album(p), text = columns(p); return `<div class="col head"><p class="zh" ${zh}>${p.title}</p><div><p class="meaning">${esc(p.meaning)}</p><h2 id="ink-slip" tabindex="-1">${esc(p.name)}</h2>${line(300, 4.6, p.name.length)}<p class="lede">${esc(p.line)}</p>${sketch(p.id)}</div>${rule(320, p.name.length)}</div>${text}${pics ? `<div class="col">${pics}</div>` : ''}<div class="col last">${why(p)}${links(p)}</div>`; };
const credit = ([what, who, href]) => `<li>${esc(what)}: ${href ? `<a href="${esc(href)}" ${out}>${esc(who)}</a>` : esc(who)}</li>`;
const colophonOf = () => `<div class="col head"><p class="zh" ${zh}>${cover.title}</p><div><p class="meaning">${esc(cover.meaning)}</p><h2 id="ink-slip" tabindex="-1">${NAME}</h2><p class="lede">${esc(cover.line)}</p>${seal}</div></div>
  <div class="col"><p>${esc(colophon.origin)}</p><p>${esc(colophon.red)}</p><h3>${colophon.languages}</h3><p>${esc(languages)}</p></div>
  <div class="col"><h3>${colophon.school}</h3><p><b>${esc(school.name)}</b><br/>${esc(school.detail)}</p><h3>${colophon.organizations}</h3><ul class="rows">${organizations.map(o => `<li><b>${o.url ? `<a href="${o.url}" ${out}>${esc(o.name)}</a>` : esc(o.name)}</b><br/>${esc(o.detail)}</li>`).join('')}</ul></div>
  <div class="col quote"><h3>${colophon.post}</h3><blockquote cite="${latestPost.url}"><p>${esc(latestPost.text)}</p></blockquote><p><a href="${latestPost.url}" ${out}>Read it on LinkedIn</a></p></div>
  <div class="col last"><h3>${colophon.find}</h3><ul class="links">${colophon.links.map(link).join('')}</ul><h3>${colophon.credits}</h3><ul class="credits">${credits.map(credit).join('')}</ul></div>`;

// The last scroll is written across like a letter, with a leaf, a note and sketches; the plain page keeps the simple columns above.
const FOOT = [['bridge', 40, 1.35], ['sail', 330, .7], ['work', 560, 1], ['capstan', 830, 1.15], ['hound', 1060, .8], ['piano', 1330, .72], ['ball', 1520, .42], ['ember', 1690, .9], ['bob', 1930, .72]];
const lastScroll = () => `<div class="last-scroll"><div class="who"><p class="zh" ${zh}>${cover.title}</p><div><p class="meaning">${esc(cover.meaning)}</p><h2 id="ink-slip" tabindex="-1">${NAME}</h2>${line(320, 5.4, 4)}<p class="lede">${esc(cover.line)}</p>${seal}</div></div>
  <div class="from"><img class="pressed" src="/ink/leaf.webp" alt="" width="1024" height="1129" decoding="async" draggable="false"/>${sketch('geese', 'geese')}<p>${esc(colophon.origin)}</p><p>${esc(colophon.red)}</p></div>
  <div class="quoted">${rule(150, 3)}<h3>${colophon.post}</h3><blockquote cite="${latestPost.url}"><p>${esc(latestPost.text)}</p></blockquote><a href="${latestPost.url}" ${out}>Read it on LinkedIn</a></div>
  <div class="days"><div><h3>${colophon.school}</h3><p><b>${esc(school.name)}</b><br/>${esc(school.detail)}</p></div><div><h3>${colophon.organizations}</h3><ul>${organizations.map(o => `<li><b>${o.url ? `<a href="${o.url}" ${out}>${esc(o.name)}</a>` : esc(o.name)}</b>, ${esc(o.detail)}</li>`).join('')}</ul></div></div>
  <div class="find"><h3>${colophon.find}</h3><ul class="links">${colophon.links.map(([href, label], i) => `<li><a href="${href}" ${out}>${esc(label)}${line(120, 3.4, i + 2)}</a></li>`).join('')}</ul></div>
  <div class="made"><h3>${colophon.languages}</h3><p>${esc(languages)}</p><p><i>${esc(colophon.credits)}.</i> ${credits.filter((c, i) => i < 3 || i === credits.length - 1).map(([what, who, href]) => `${esc(what)}, ${href ? `<a href="${esc(href)}" ${out}>${esc(who)}</a>` : esc(who)}`).join('; ')}.</p></div>
  ${drops(4)}<i class="cup" aria-hidden="true"></i><div class="foot" aria-hidden="true">${line(2100, 2.6, 6, 'shore')}${FOOT.map(([n, x, k]) => sketch(n).replace('<svg ', `<svg style="left:${(x / 21).toFixed(1)}%;scale:${k};transform-origin:50% 100%" `)).join('')}</div></div>`;

// Small pictures choose the large one; the large one opens over everything.
function wire(box){
  box.addEventListener('click', e => {
    const small = e.target.closest('[data-small]'), leaf = e.target.closest('.leaf');
    if (small) {
      const f = small.closest('figure'), big = f.querySelector('.leaf'), img = big.firstElementChild, name = img.alt.split(': ')[0], label = small.dataset.label;
      img.src = small.dataset.small; img.alt = `${name}: ${label}`; big.dataset.large = small.dataset.large; big.setAttribute('aria-label', 'Enlarge: ' + label); f.querySelector('figcaption').textContent = label;
      for (const b of f.querySelectorAll('[data-small]')) b.setAttribute('aria-pressed', b === small);
    } else if (leaf) {
      const img = leaf.firstElementChild, d = html(`<dialog class="ink-large" aria-label="${esc(img.alt)}"><img src="${leaf.dataset.large}" alt="${esc(img.alt)}"/><form method="dialog"><button autofocus>${words.close}</button></form></dialog>`);
      d.addEventListener('close', () => { d.remove(); leaf.focus({preventScroll: true}); }); d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); d.close(); } }); d.addEventListener('click', e => { if (e.target === d) d.close(); });
      document.body.append(d); d.showModal();
    }
  });
}

// ---- The plain page: one day down a hanging scroll ----
function ridges(seed, h){ // three washed hills, drawn from the same numbers each time
  let s = seed * 7919 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, hill = (y, a) => { let p = [y - a * r() * .6, y - a * r(), y - a * r() * .7]; for (let k = 0, j = a * .55; k < 6; k++, j *= .5) p = p.flatMap((v, i) => i ? [(p[i - 1] + v) / 2 + (r() - .5) * j, v] : [v]); return 'M0 300V' + p[0].toFixed(1) + p.map((v, i) => `L${(i * 1200 / (p.length - 1)).toFixed(1)} ${v.toFixed(1)}`).join('') + 'V300Z'; };
  const id = `ink-w${seed}`, fade = (n, c, o) => `<linearGradient id="${id}${n}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity="${o}"/><stop offset=".8" stop-color="${c}" stop-opacity="0"/></linearGradient>`;
  const all = [[150, 100, h.high, .5], [190, 90, h.mid, .62], [240, 70, h.shade, .55]];
  return `<svg class="ridges" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><defs>${all.map(([, , c, o], n) => fade(n, c, o)).join('')}</defs>${all.map(([y, a], n) => { const d = hill(y, a); return `<path d="${d}" fill="url(#${id}${n})"/><path d="${d.replace('M0 300V', 'M0 ').replace('V300Z', '')}" fill="none" stroke="${h.ink}" stroke-opacity="${.25 + n * .2}" vector-effect="non-scaling-stroke"/>`; }).join('')}</svg>`;
}
export function plain(box){
  const night = HOURS.night, nav = LIST.map(p => `<li><a href="#${p.id}">${esc(p.name)}</a></li>`).join('');
  const page = html(`<div class="ink-plain"><header data-seed="1"><i class="disc" style="--x:22%;--y:24%" aria-hidden="true"></i><div class="in"><p class="zh" ${zh}>${cover.title}</p><div><h1>${NAME}</h1><p class="lede">${esc(cover.line)}</p><nav aria-label="${cover.list}"><ul>${nav}<li><a href="#about">${words.about}</a></li></ul></nav></div></div></header>
    <main>${LIST.map((p, i) => `<section id="${p.id}" data-seed="${i + 2}" aria-labelledby="t-${p.id}"><i class="disc" style="--x:${12 + i * 9.4}%;--y:${(30 - 20 * Math.sin((i + .5) / 9 * Math.PI)).toFixed(1)}%" aria-hidden="true"></i><div class="in"><p class="zh" ${zh}>${p.title}</p><div><p class="when">${day(p)}</p><h2 id="t-${p.id}">${esc(p.name)}</h2><p class="lede">${esc(p.line)}</p><p class="meaning">${esc(p.meaning)}</p><div class="two"><div>${columns(p, 1e9)}${links(p)}</div><div>${album(p)}${why(p)}</div></div></div></div></section>`).join('')}
    <section id="about" data-seed="12" aria-label="${words.about}"><div class="in end">${colophonOf().replaceAll('id="ink-slip" tabindex="-1"', '')}</div></section></main></div>`);
  const hours = [HOURS.fog, ...LIST.map(p => HOURS[p.hour[2] > .4 ? p.hour[1] : p.hour[0]]), night], looks = [COVER, ...LOOKS, COLOURS.night];
  [...page.querySelectorAll('[data-seed]')].forEach((el, i) => { paint(el, looks[i]); el.style.setProperty('--disc', hours[i].sun); el.style.setProperty('--sky', hours[i].flip ? hours[i].skyTop : hours[i].paper); el.insertAdjacentHTML('afterbegin', ridges(+el.dataset.seed, hours[i])); });
  wire(page); box.append(page); const id = location.hash.slice(1); if (id) page.querySelector('#' + CSS.escape(id))?.scrollIntoView(); return page;
}

export async function create(E){
  const root = html(`<div class="ink-words" data-view="opening">
    <header class="top" inert><a class="me" href="#">${NAME}${seal}</a><ul><li><button type="button" class="play" data-go="bridge">${words.play}</button></li><li><button type="button" class="play" data-go="chinatown">${words.town}</button></li><li><a href="#about">${words.about}</a></li><li><button type="button" class="sound" aria-pressed="false">${words.sound} <span>${words.off}</span></button></li></ul></header>
    <section class="cover" aria-label="${NAME}" inert><div class="mist" aria-hidden="true"></div><p class="zh" ${zh}><span>${cover.title}</span>${seal}</p><div><h1>${NAME}</h1><p class="lede">${esc(cover.line)}</p></div></section>
    <p class="hint" aria-hidden="true"><svg viewBox="0 0 46 12" width="46" height="12"><path d="M1 7.5C9 4 20 9 44 5.2M36 1.5C39 3.4 42 4.6 45 5.1 42 6.3 39.6 8 37.6 10.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg><span></span></p>
    <section class="view" aria-labelledby="ink-name" inert><div class="mist" aria-hidden="true"></div><p class="zh" ${zh}></p><div><p class="when"></p><h2 id="ink-name" tabindex="-1"></h2><p class="lede"></p><div class="acts"><button type="button" class="more" aria-expanded="false">${words.more}</button><a class="turn before" href="#"><span aria-hidden="true">←</span></a><a class="turn after" href="#"><span aria-hidden="true">→</span></a></div></div></section>
    <section class="strings" inert><div class="mist" aria-hidden="true"></div><p></p><button type="button" class="more back">${words.back}</button></section>
    <section class="again" inert><button type="button" class="more">${words.scroll}</button></section>
    <section class="slip" aria-labelledby="ink-slip" inert><i class="rod first" aria-hidden="true"></i><div class="paper"><div class="roll" data-scroll tabindex="0" role="group" aria-labelledby="ink-slip"></div></div><i class="rod second" aria-hidden="true"></i><button type="button" class="close">${words.close}</button><button type="button" class="close look" hidden>${words.forest}</button></section>
    <nav class="day" aria-label="${cover.list}" inert><i class="sun" aria-hidden="true"></i><ol>${LIST.map((p, i) => `<li><a href="#${p.id}"><b>${esc(p.name)}</b><small>${esc(p.hourly ?? p.clock)}</small></a></li>`).join('')}</ol></nav>
    <p class="said" role="status"></p></div>`);
  const $ = s => root.querySelector(s), top = $('.top'), front = $('.cover'), view = $('.view'), slip = $('.slip'), roll = $('.roll'), nav = $('.day'), sun = $('.day .sun'), hint = $('.hint'), more = $('.more'), name = $('#ink-name'), strings = $('.strings');
  root.insertAdjacentHTML('beforeend', FILTERS); E.ui.append(root); wire(roll); $('.hint span').textContent = matchMedia('(pointer: coarse)').matches ? cover.touch : cover.hint;

  // Two views lie beside the line of the day: the bridge as a piano, and Chinatown at New Year. They have no address of their own.
  const ASIDE = {bridge: [words.play, words.strings, COVER], chinatown: [words.town, words.dragon, COLOURS.newyear]};
  // where: opening, away, cover, place, end, bridge or chinatown. open: the slip is unrolled (at the end it always is).
  let where = 'opening', at = -1, open = false, look = null, seen = NaN, asked = false, byKey = false, byHistory = null, last = -1, filled = '', sound = false, sunX = '', lineW = 0, wood = false; // wood: the seal has planted its forest, and the last scroll may be rolled up to show it
  const again = $('.again'), look_ = $('.look');
  const key = () => location.hash.slice(1).replace('project/', ''), known = k => index(k) >= 0 || k === 'about';
  const here = () => ASIDE[where] || where === 'away' ? null : where === 'place' ? LIST[at].id : where === 'end' ? 'about' : '';
  const say = t => { $('.said').textContent = t; };
  // The address follows the visitor. A trip that was asked for is a new entry for Back; dragging the sun past places is not.
  // An open slip is an entry of its own; whoever travels on from it takes that entry along, so that Back never lands on a slip that is no longer open.
  function address(k, push, keep){ document.title = k ? `${k === 'about' ? words.about : LIST[index(k)].name} · ${NAME}` : NAME; const back = byHistory === k; byHistory = null; if (back) return; const same = key() === k; const slipped = !!history.state?.slip; if (same) { if (slipped && !keep) history.back(); return; } history[push && !slipped ? 'pushState' : 'replaceState'](null, '', k ? '#' + k : location.pathname + location.search); }
  const set = (el, on) => { if (el.inert === on) el.inert = !on; el.classList.toggle('on', on); };
  function render(){
    const ready = where !== 'opening'; root.dataset.view = where; root.dataset.slip = open ? 'open' : '';
    set(top, ready); set(nav, ready); set(front, where === 'cover'); set(strings, !!ASIDE[where]); root.dataset.name = E.parts?.opening?.title ? 'painted' : ''; hint.classList.toggle('on', where === 'cover'); set(view, where === 'place' && !open); set(slip, open); set(again, where === 'end' && wood && !open); look_.hidden = !wood; more.setAttribute('aria-expanded', open);
    const now = here(); for (const a of root.querySelectorAll('.day a, .top a')) a.hash.slice(1) === now && ready && now !== null ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current');
  }
  function tint(i, c = i < 0 ? COVER : LOOKS[i]){ if (look !== c) { look = c; paint(root, c); E.ui.style.setProperty('--note', c.mist); E.ui.style.setProperty('--note-ink', c.text); } }
  function inscribe(i){
    const p = LIST[i]; $('.view .zh').innerHTML = `<span>${p.title}</span>`; $('.view .when').innerHTML = day(p); name.textContent = p.name; $('.view .lede').textContent = p.line; more.setAttribute('aria-label', `${words.more}: ${p.name}`);
    const go = (el, k, word) => { el.href = '#' + k; el.setAttribute('aria-label', `${word}: ${k === 'about' ? words.about : k ? LIST[index(k)].name : NAME}`); }; go($('.before'), i ? LIST[i - 1].id : '', words.previous); go($('.after'), i < LAST ? LIST[i + 1].id : 'about', words.next);
    view.classList.toggle('long', p.name.length > 9);
  }
  function unroll(what){
    if (filled !== what) { filled = what; roll.innerHTML = what === 'about' ? lastScroll() : slipOf(LIST[index(what)]); roll.scrollTo(0, 0); }
    slip.classList.toggle('end', what === 'about'); slip.setAttribute('aria-label', what); slip.removeAttribute('aria-label'); open = true; render(); roll.dispatchEvent(new Event('scroll')); E.emit('slip', {open: true, height: slip.offsetHeight});
  }
  function rollUp(){ if (!open) return; open = false; render(); E.emit('slip', {open: false, height: 0}); }

  // ---- Travelling ----
  const go = k => { const i = index(k); E.emit('go', i >= 0 ? {place: i} : {view: k === 'about' ? 'end' : 'cover'}); };
  function arrive(next, i = -1){
    const from = where, push = from !== 'opening' && (asked || from === 'cover' || from === 'end' || (from === 'away' && !key())), reread = next === 'place' && (from === 'opening' || byHistory === LIST[i].id) && !!history.state?.slip && key() === LIST[i].id; asked = wood = false; where = next; at = i; last = next === 'place' ? i : next === 'end' ? 'end' : -1;
    if (next === 'place') { inscribe(i); tint(i); } else if (next === 'cover') tint(-1); else if (next === 'end') tint(-1, FINAL);
    if (next !== 'end') rollUp(); address(here(), push, reread); if (next === 'end') unroll('about'); render();
    if (next === 'place') say(`${LIST[i].name}. ${LIST[i].when ?? LIST[i].clock + ', ' + LIST[i].place}.`); else if (next === 'end') say(words.about);
    if (byKey) { byKey = false; (next === 'place' ? name : next === 'end' ? $('#ink-slip') : $('.day a')).focus({preventScroll: true}); }
    if (reread) unroll(LIST[i].id);
  }
  // The journey also says which places it passes; only a stop counts as an arrival.
  E.on('place', (d, stopped) => { const i = typeof d === 'number' ? d : d?.place ?? d?.index ?? -1, J = E.parts?.journey; if (stopped === false || (Number.isFinite(J?.at) && Math.abs(J.at - i) > .02)) return; if (LIST[i] && !(where === 'place' && at === i)) arrive('place', i); });
  E.on('home', () => { if (where !== 'cover') arrive('cover'); });
  E.on('end', () => { if (where !== 'end') arrive('end'); });
  E.on('leave', () => { if (where === 'opening' || where === 'away') return; where = 'away'; rollUp(); render(); });
  E.on('go', d => { asked = true; if (ASIDE[d?.view]) { where = 'away'; rollUp(); render(); } });
  E.on('travel', () => { if (ASIDE[where]) { where = 'away'; render(); } });
  E.on('view', v => { const id = v?.id ?? v, a = ASIDE[id]; if (!a) return; where = id; strings.setAttribute('aria-label', a[0]); strings.querySelector('p').textContent = a[1]; tint(-1, a[2]); render(); say(a[1]); if (byKey) { byKey = false; $('.back').focus({preventScroll: true}); } });
  E.on('sound', v => { sound = !!(v?.on ?? v); const b = $('.sound'); b.setAttribute('aria-pressed', sound); b.lastElementChild.textContent = sound ? words.on : words.off; });

  root.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const k = a.hash.slice(1);
    if (k === 'about' && where === 'end' && !open) return unroll(k);
    if (k === here() && where !== 'away') return; byKey = e.detail === 0; go(k);
  });
  more.addEventListener('click', () => { history.pushState({slip: 1}, '', '#' + LIST[at].id); unroll(LIST[at].id); $('#ink-slip').focus({preventScroll: true}); });
  function close(){ if (!open) return; if (where === 'end') { byKey = true; return go(''); } rollUp(); more.focus({preventScroll: true}); if (history.state?.slip) history.back(); }
  for (const b of root.querySelectorAll('.play')) b.addEventListener('click', e => { if (where === b.dataset.go) return; byKey = e.detail === 0; E.emit('go', {view: b.dataset.go}); });
  $('.back').addEventListener('click', e => { byKey = e.detail === 0; E.emit('go', last === 'end' ? {view: 'end'} : last >= 0 ? {place: last} : {view: 'cover'}); });
  $('.close').addEventListener('click', close);
  // The forest grows over the whole picture, so the last scroll makes room for it.
  E.on('tree', () => { if (where !== 'end') return; wood = true; rollUp(); render(); say(words.scroll); });
  look_.addEventListener('click', () => { rollUp(); again.firstElementChild.focus({preventScroll: true}); });
  again.firstElementChild.addEventListener('click', () => { unroll('about'); $('#ink-slip').focus({preventScroll: true}); });
  $('.sound').addEventListener('click', () => E.emit('sound', !sound));
  addEventListener('popstate', () => {
    const k = key(); if (k && !known(k)) return;
    if (k === here()) { if (where === 'place') { if (history.state?.slip) unroll(k); else if (open) { rollUp(); more.focus({preventScroll: true}); } } return; }
    byHistory = k; go(k);
  });
  addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented) return; if (open) { e.preventDefault(); close(); } else if (ASIDE[where]) { e.preventDefault(); $('.back').click(); } else if (where === 'end' && wood) { e.preventDefault(); again.firstElementChild.click(); } });
  // The wheel, the arrow keys and the finger read the slip; they do not move the sun.
  const side = () => roll.scrollWidth > roll.clientWidth + 2 && roll.scrollHeight <= roll.clientHeight + 2 || slip.classList.contains('end');
  roll.addEventListener('wheel', e => { e.stopPropagation(); if (side() && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); roll.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1); } }, {passive: false});
  // The last scroll is pulled along by hand; its ends fade while there is more to read, and its rods turn.
  let hold = null; const ends = () => { if (!slip.classList.contains('end')) return; const x = roll.scrollLeft, rest = roll.scrollWidth - roll.clientWidth - x; roll.style.setProperty('--l', Math.min(46, x) + 'px'); roll.style.setProperty('--r', Math.max(0, Math.min(46, rest)) + 'px'); slip.style.setProperty('--turn', (x * .4).toFixed(1) + 'px'); };
  roll.addEventListener('scroll', ends, {passive: true}); addEventListener('resize', ends);
  roll.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button || !slip.classList.contains('end')) return; hold = {x: e.clientX, from: roll.scrollLeft, far: false, v: 0, last: e.clientX, id: e.pointerId}; });
  addEventListener('pointermove', e => { if (!hold || e.pointerId !== hold.id) return; const d = e.clientX - hold.x; if (!hold.far && Math.abs(d) < 5) return; if (!hold.far) { hold.far = true; roll.classList.add('held'); } hold.v = hold.v * .6 + (e.clientX - hold.last) * .4; hold.last = e.clientX; roll.scrollLeft = hold.from - d; });
  const letGo = () => { if (!hold) return; const h = hold; hold = null; roll.classList.remove('held'); if (!h.far) return; roll.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }, {capture: true, once: true}); setTimeout(() => roll.dispatchEvent(new Event('click')), 0); let v = h.v; if (!E.reduced) { const glide = () => { if (hold || Math.abs(v) < .4) return; roll.scrollLeft -= v; v *= .93; requestAnimationFrame(glide); }; glide(); } };
  addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo); roll.addEventListener('dragstart', e => e.preventDefault());
  roll.addEventListener('focusin', e => { if (slip.classList.contains('end') && e.target !== roll && e.target.id !== 'ink-slip') e.target.scrollIntoView({block: 'nearest', inline: 'center'}); });
  slip.addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) e.stopPropagation(); }); for (const n of ['pointerdown', 'touchstart', 'touchmove']) root.addEventListener(n, e => { if (e.target.closest('.slip, a, button')) e.stopPropagation(); }, {passive: true});
  const size = () => { lineW = nav.clientWidth; seen = NaN; }; new ResizeObserver(size).observe(nav);

  const ui = {
    root, get where(){ return where; }, get open(){ return open; },
    // The red sun on the line of the day, and the colours of the hour while travelling.
    setDay(v){ if (Math.abs(v - seen) < .002) return; seen = v; const x = `translate3d(${((Math.max(-.5, Math.min(LAST + .5, v)) + .5) / LIST.length * lineW).toFixed(1)}px,0,0)`; if (x !== sunX) { sunX = x; sun.style.transform = x; } if (where === 'away') tint(Math.max(0, Math.min(LAST, Math.round(v)))); },
    show(what){ const i = typeof what === 'number' ? what : index(what); if (i >= 0) { if (where !== 'place' || at !== i) arrive('place', i); } else arrive(what === 'about' || what === 'end' ? 'end' : 'cover'); },
    read(){ if (where === 'place' && !open) more.click(); },
    hide(){ if (where !== 'opening') { where = 'away'; rollUp(); render(); } },
    credit(entry){ credits.push(entry); if (filled === 'about') { filled = ''; if (open) unroll('about'); } },
    update(){
      ui.setDay(where === 'cover' || where === 'opening' || (where === 'away' && E.parts?.journey?.at < 0) ? -.5 : where === 'end' ? LAST + .5 : E.day);
      if (where === 'cover' && E.sunAt) { const s = E.sunAt, H = innerHeight, small = innerWidth < 760, x = small ? 0 : s.x * innerWidth + s.z * H + 14, y = small ? 0 : (1 - s.y) * H - s.z * H * .3, k = small ? 'none' : `translate3d(${x.toFixed(0)}px,${y.toFixed(0)}px,0) translateY(-50%)`; if (k !== ui.k) { ui.k = k; hint.style.transform = k; } }
    }
  };
  tint(-1); render(); return ui;
}
