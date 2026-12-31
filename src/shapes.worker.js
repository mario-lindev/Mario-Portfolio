// Works shapes out away from the page, so building them never stalls an animation.
import {fetched, make} from './shapes.js';

onmessage = async ({data: {count, spec}}) => {
  // Without a count only the file is wanted, ahead of the work. `more` says that it is still arriving.
  const file = count ? undefined : spec.url;
  try {
    if (file) { await fetched(spec, () => postMessage({file, more: true})); postMessage({file}); return; }
    const {position, tone, size, rig} = await make(count, spec);
    postMessage({shape: {position, tone, size, rig: rig && {...rig, turn: rig.turn.toArray()}}}, [position.buffer, tone.buffer]);
  } catch (error) { postMessage({file, error: String(error)}); }
};
