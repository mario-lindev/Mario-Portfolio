// Nine Views of San Francisco: nine projects, nine real places, one day from before dawn into the night.
// Everything in metres east, north, up from the middle of the Golden Gate. eye / look: the visitor's camera. lens: slides the picture up (+) or down without tilting, so towers stay upright.
// sun: azimuth, elevation of the light. disc: sun or moon on the paper (x, y from the bottom left, size, strength); together the discs make the path the sun is dragged on.
// stage: where the project's scene stands, in three.js metres (x east, y up, z south); yaw turns its +z to the visitor; size: how wide it may be.
// tall: the same view for an upright phone (picture above, words below).
import {ll} from '../sf/geo.js';
const T = (e, n, y, size, eye, more) => ({x: e, y, z: -n, yaw: Math.atan2(eye[0] - e, -(eye[1] - n)), size, ...more});
const P = (id, place, clock, title, hour, lonlat, v) => { const p = ll(...lonlat); return {id, place, clock, title, hour, spot: [p.x, -p.z], ...v, stage: T(...v.stage.slice(0, 4), v.eye, v.stage[4])}; };
export const COVER = {id: 'cover', hour: ['fog', 'noon', .25], eye: [-520, 930, 172], look: [401, 539, 172], fov: 38, lens: -.02, sun: [100, 20], fog: 1, disc: [.46, .82, .048, 1], tall: {look: [375, 484, 172], fov: 50, lens: .12, disc: [.27, .86, .036, 1]}};
export const PLACES = [
  P('hound', 'Lotta’s Fountain, Market Street', '5:12 AM', '晓墟寻人', ['dawn', 'dawn', 0], [-122.4034, 37.7879], {eye: [6508, -3656, 31], look: [7164, -2901, 91], fov: 56, lens: -.04, sun: [62, 4], fog: .2, disc: [.497, .655, .045, 1], tall: {look: [7190, -2925, 91], fov: 62, lens: .12, disc: [.42, .79, .034, 1]}, stage: [6586, -3552, 14, 40]}),
  P('signalguard', 'Wave Organ, Marina', '7:40 AM', '雾岸听潮', ['fog', 'fog', 0], [-122.4402, 37.8086], {eye: [3480, -1312, 14], look: [2490, -1173, 4], fov: 34, lens: -.08, sun: [100, 16], fog: 1, disc: [.5, .77, .05, .9], tall: {look: [2529, -1003, 14], fov: 44, lens: .08, disc: [.22, .85, .036, .9]}, stage: [3350, -1254, 2.2, 36]}),
  P('capstan', 'Washington Street at Mason', '9:30 AM', '长索牵车', ['fog', 'noon', .5], [-122.4115, 37.7946], {eye: [6330, -2715, 185], look: [5334, -2802, 65], fov: 48, lens: -.1, sun: [118, 34], fog: .45, disc: [.535, .85, .047, 1], tall: {look: [5345, -2541, 65], fov: 56, lens: .06, disc: [.27, .85, .034, 1]}, stage: [5874, -2808, 59.1, 40]}),
  P('switchyard', 'Hyde Street turntable', '11:00 AM', '转盘易轨', ['fog', 'noon', .8], [-122.4209, 37.8069], {eye: [5085, -1562, 58], look: [4694, -641, -82], fov: 38, lens: -.1, sun: [145, 46], fog: .4, disc: [.575, .89, .044, 1], tall: {look: [4843, -592, -102], fov: 50, lens: .08, disc: [.335, .855, .032, 1]}, stage: [5047, -1443, 9.6, 54]}),
  P('proven', 'Giant Camera, Ocean Beach', '12:00 noon', '镜中观海', ['noon', 'noon', 0], [-122.5141, 37.7782], {eye: [-3030, -4950, 64], look: [-3468, -4051, -46], fov: 38, lens: -.05, sun: [180, 50], fog: .5, disc: [.62, .9, .042, 1], tall: {look: [-3405, -4023, -56], fov: 50, lens: .1, disc: [.5, .86, .031, 1]}, stage: [-3148, -4628, 16.6, 50]}),
  P('work', 'Treasure Island', '3:30 PM', '岛上新城', ['noon', 'gold', .45], [-122.3706, 37.8236], {eye: [9560, 900, 150], look: [9234, -46, 40], fov: 34, lens: -.06, sun: [225, 34], fog: .3, disc: [.665, .885, .044, 1], tall: {look: [9091, 17, 30], fov: 44, lens: .09, disc: [.62, .855, .033, 1]}, stage: [8930, -240, 0, 260]}),
  P('ember', 'Twin Peaks, September 9, 2020', '10:00 AM, dark as dusk', '九月赤天', ['smoke', 'smoke', 0], [-122.4476, 37.7544], {eye: [3080, -7030, 305], look: [2140, -7372, 245], fov: 46, lens: -.17, sun: [250, 30], fog: .3, disc: [.715, .8, .04, .7], tall: {look: [2124, -7322, 245], fov: 58, lens: .07, disc: [.86, .84, .03, .7]}, stage: [2650, -7280, 250, 200]}),
  P('weave', 'Golden Gate', '5:50 PM', '金门织索', ['gold', 'gold', 0], [-122.4785, 37.8199], {eye: [3300, 700, 60], look: [2366, 342, 70], fov: 32, lens: -.04, sun: [262, 7], fog: .22, disc: [.655, .485, .12, 1], tall: {look: [2326, 475, 70], fov: 46, lens: .13, disc: [.55, .665, .075, 1]}, stage: [0, 0, 0, 300, {on: 'water'}]}),
  P('bob', 'A lit window', 'Night', '夜窗灯火', ['night', 'night', 0], [-122.4128, 37.8011], {eye: [6960, -2950, 235], look: [6194, -2307, 125], fov: 44, lens: -.05, sun: [140, 40], fog: .3, disc: [.89, .85, .06, 1], tall: {look: [6241, -2255, 125], fov: 54, lens: .1, disc: [.9, .85, .036, 1]}, stage: [6262, -1852, 60, 30]}),
];
export const END = {id: 'end', hour: ['fog', 'fog', 0], eye: [-900, -350, 120], look: [-1898, -420, 100], fov: 34, lens: 0, sun: [262, 6], fog: .75, disc: [.93, .68, .06, 1], tall: {look: [-1895, -245, 100], fov: 44, lens: .12, disc: [.68, .76, .042, 1]}};
// Other views that can be asked for with E.emit('go', {view: 'bridge'}).
export const VIEWS = {
  bridge: {id: 'bridge', hour: ['noon', 'gold', .3], eye: [-430, -60, 150], look: [60, -480, 138], fov: 42, sun: [240, 24], fog: .5, disc: [.2, .8, .05, 1]},
  // Grant Avenue, looking south: lanterns, the moon, and the New Year dragon that comes up the street.
  chinatown: {id: 'chinatown', hour: ['newyear', 'newyear', 0], eye: [6391.5, -3245, 29.4], look: [6421, -3443, 27.5], fov: 50, stage: {x: 6409, z: 3363}, sun: [140, 40], fog: .3, disc: [.46, .82, .048, 1], tall: {look: [6421, -3443, 30], fov: 62, lens: .06}},
  city: {id: 'city', eye: [5200, 300, 260], look: [6700, -3000, 60], fov: 34},
};
