// Asks the shape worker for `count` points of a view.
const waiting = new Map();
let worker, last = 0;

function start(){
  worker = new Worker(new URL('./shapes.worker.js', import.meta.url), {type: 'module'});
  worker.onmessage = ({data: {id, shape, error}}) => {
    const job = waiting.get(id);
    waiting.delete(id);
    if (error) job?.reject(new Error(error)); else job?.resolve(shape);
  };
  worker.onerror = event => {
    for (const job of waiting.values()) job.reject(new Error(event.message || 'The shape worker failed'));
    waiting.clear(); worker.terminate(); worker = null;
  };
}

export default function build(count, spec){
  if (!worker) start();
  return new Promise((resolve, reject) => {
    waiting.set(++last, {resolve, reject});
    worker.postMessage({id: last, count, spec});
  });
}
