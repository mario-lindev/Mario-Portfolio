// Asks the shape worker for `count` points of a view. It works on one at a time, and whoever has the lowest turn
// goes first: 0 for the drawing being looked at, 1 for the cards, 2 for what is built ahead.
const line = [];
let worker = null, job = null;

function next(){
  if (job || !line.length) return;
  worker ??= start();
  job = line.shift(); worker.postMessage({count: job.count, spec: job.spec});
}
function start(){
  const made = new Worker(new URL('./shapes.worker.js', import.meta.url), {type: 'module'});
  made.onmessage = ({data: {shape, error}}) => {
    const done = job; job = null;
    if (error) done?.reject(new Error(error)); else done?.resolve(shape);
    next();
  };
  made.onerror = event => {
    const all = [job, ...line.splice(0)]; job = worker = null; made.terminate();
    for (const it of all) it?.reject(new Error(event.message || 'The shape worker failed'));
  };
  return made;
}
function join(it){
  const at = line.findIndex(other => other.turn > it.turn);
  line.splice(at < 0 ? line.length : at, 0, it);
}

// A connection can drop for a moment, so it asks again after 1, 2, 4 and 8 seconds before giving up.
export default async function build(count, spec, turn = 1){
  for (let wait = 1000; ; wait *= 2) {
    try { return await new Promise((resolve, reject) => { join({count, spec, turn, resolve, reject}); next(); }); }
    catch (error) { if (wait > 8000) throw error; await new Promise(done => setTimeout(done, wait)); }
  }
}
// Someone is looking at this one now.
export function hurry(count, spec){
  const at = line.findIndex(it => it.count === count && it.spec === spec);
  if (at > 0) { const [it] = line.splice(at, 1); it.turn = 0; join(it); }
}
