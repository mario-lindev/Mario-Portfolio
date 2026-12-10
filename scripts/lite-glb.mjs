// Writes a display copy of a GLB: positions, indices and materials only.
// The particle scene samples surfaces and needs nothing else, and the page loads far sooner.
// Usage: node scripts/lite-glb.mjs public/models/hound-rover.glb public/models/hound-rover.lite.glb
import {readFileSync, writeFileSync} from 'node:fs';

const [from, to] = process.argv.slice(2);
const data = readFileSync(from);
const jsonLength = data.readUInt32LE(12);
const json = JSON.parse(data.subarray(20, 20 + jsonLength));
const binary = data.subarray(28 + jsonLength);

const views = [], accessors = [], chunks = [], seen = new Map();
let offset = 0;
const sizes = {5121: 1, 5123: 2, 5125: 4, 5126: 4}, widths = {SCALAR: 1, VEC3: 3};
const keep = index => {
  if (seen.has(index)) return seen.get(index);
  const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView];
  const element = sizes[accessor.componentType] * widths[accessor.type];
  const stride = view.byteStride || element;
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const out = Buffer.alloc(Math.ceil(accessor.count * element / 4) * 4);
  for (let i = 0; i < accessor.count; i++) binary.copy(out, i * element, start + i * stride, start + i * stride + element);
  views.push({buffer: 0, byteOffset: offset, byteLength: accessor.count * element});
  chunks.push(out); offset += out.length;
  const {byteOffset, ...rest} = accessor;
  accessors.push({...rest, bufferView: views.length - 1});
  seen.set(index, accessors.length - 1);
  return accessors.length - 1;
};
for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
  primitive.attributes = {POSITION: keep(primitive.attributes.POSITION)};
  if (primitive.indices !== undefined) primitive.indices = keep(primitive.indices);
  delete primitive.extensions;
}
Object.assign(json, {accessors, bufferViews: views, buffers: [{byteLength: offset}]});
delete json.images; delete json.textures; delete json.samplers;

let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]);
const header = (...values) => { const b = Buffer.alloc(values.length * 4); values.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; };
writeFileSync(to, Buffer.concat([header(0x46546c67, 2, 28 + text.length + offset), header(text.length, 0x4e4f534a), text,
  header(offset, 0x004e4942), ...chunks]));
console.log(from, data.length, '->', to, 28 + text.length + offset);
