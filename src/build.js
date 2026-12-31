// Asks the shape worker for `count` points of a view. It works on one at a time, and whoever has the lowest turn
// goes first: 0 for the drawing being looked at, 1 for the cards, 2 for what is built ahead. Files are fetched beside
// the line: for the drawing being looked at at once, the others one after another, so they leave the connection to it
// and to the front page's model. (The cards' two photos are small and do not wait.) One that brings nothing for six
// seconds holds up only those who need it.
import {retry} from './ui.jsx';

const line = [], files = new Map(), coming = new Map();
let worker = null, job = null;

function next(){
  for (const {spec: {url}, spec, turn} of line) if (url && !files.has(url) && (!turn || !coming.size || (turn < 2 && spec.type === 'picture'))) {
    files.set(url, false); expect(url); start().postMessage({spec});
  }
  const at = job ? -1 : line.findIndex(({spec: {url}}) => !url || files.get(url));
  if (at < 0) return;
  [job] = line.splice(at, 1); start().postMessage({count: job.count, spec: job.spec});
}
const settle = url => { clearTimeout(coming.get(url)); coming.delete(url); };
function expect(url){ clearTimeout(coming.get(url)); coming.set(url, setTimeout(() => { coming.delete(url); next(); }, 6000)); }
function start(){
  if (worker) return worker;
  worker = new Worker(new URL('./shapes.worker.js', import.meta.url), {type: 'module'});
  worker.onmessage = ({data: {file, more, shape, error}}) => {
    if (more) { if (coming.has(file)) expect(file); return; }
    if (file) {
      settle(file); if (error) { files.delete(file); refuse(line.filter(it => it.spec.url === file), error); } else files.set(file, true);
    } else {
      const done = job; job = null;
      if (error) done?.reject(new Error(error)); else done?.resolve(shape);
    }
    next();
  };
  worker.onerror = event => {
    const all = [...line]; if (job) all.push(job);
    worker.terminate(); worker = job = null; [...coming.keys()].forEach(settle); files.clear(); refuse(all, event.message || 'The shape worker failed');
  };
  return worker;
}
function refuse(all, error){
  for (const it of all) { const at = line.indexOf(it); if (at >= 0) line.splice(at, 1); it.reject(new Error(error)); }
}
function join(it){
  const at = line.findIndex(other => other.turn > it.turn);
  line.splice(at < 0 ? line.length : at, 0, it); next();
}

export default function build(count, spec, turn = 1){
  return retry(() => new Promise((resolve, reject) => join({count, spec, turn, resolve, reject})));
}
// Someone is looking at this one now.
export function hurry(count, spec){
  const at = line.findIndex(it => it.count === count && it.spec === spec);
  if (at >= 0 && line[at].turn) { const [it] = line.splice(at, 1); it.turn = 0; join(it); }
}
