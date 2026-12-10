// Works shapes out away from the page, so building them never stalls an animation.
import {make} from './shapes.js';

onmessage = async ({data: {id, count, spec}}) => {
  try {
    const {position, tone, size, rig} = await make(count, spec);
    postMessage({id, shape: {position, tone, size, rig: rig && {...rig, turn: rig.turn.toArray()}}}, [position.buffer, tone.buffer]);
  } catch (error) { postMessage({id, error: String(error)}); }
};
