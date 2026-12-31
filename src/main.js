// Start: the living painting where the browser can draw it, a plain page with the same words everywhere else.
const root = document.getElementById('root'), html = document.documentElement;
const simple = w => { root.replaceChildren(); html.classList.add('is-plain'); w.plain(root); };
const again = load => load().catch(() => new Promise(r => setTimeout(r, 900)).then(load)); // one lost request does not lose the page
const painting = again(() => import('./ink/main.js')); painting.catch(() => {}); // both at once: the second does not wait for the first
again(() => import('./ink/words.js')).then(w => { if (w.needsPlain()) return simple(w); addEventListener('ink-gone', () => simple(w), {once: true}); return painting.then(m => m.start(root)).catch(e => { console.error(e); simple(w); }); });
