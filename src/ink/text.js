// Every word on the painting that is not already in projects.js or profile.js.
import {LINKEDIN} from '../projects.js';

export const NAME = 'Mario Lin', SEAL = '林';
export const GITHUB = 'https://github.com/mario-lindev', RESUME = 'https://resume.mariolin.com/';

export const cover = {
  title: '旧金山九景', meaning: 'Nine Views of San Francisco',
  line: 'I’m a ninth grader at Leland High School in San Jose. I build robots, tools and software.',
  hint: 'Move the sun', touch: 'Drag the sun', list: 'Nine projects'
};
export const words = {more: 'Read more', close: 'Close', why: 'Why here', about: 'About', previous: 'Previous', next: 'Next', play: 'Play the bridge', strings: 'The cables are piano strings. Draw across them.', town: 'Chinatown', dragon: 'Press the dragon.', back: 'Back', forest: 'See the forest', scroll: 'Open the scroll', sound: 'Sound', on: 'on', off: 'off'};

// title: four characters, read from top to bottom. why: a checked fact about the place, and what the project has to do with it.
export const views = {
  hound: {title: '晓墟寻人', meaning: 'Looking for people in the ruins at dawn', short: 'Lotta’s Fountain', why: 'The 1906 earthquake struck at 5:12 in the morning. Afterwards people came to this fountain to look for each other. HOUND looks for people too.'},
  signalguard: {title: '雾岸听潮', meaning: 'Listening to the tide on a foggy shore', short: 'Wave Organ', why: 'The Wave Organ is a sculpture with pipes that run down into the Bay, so you can sit and listen to the water. SignalGuard listens to water pumps.'},
  capstan: {title: '长索牵车', meaning: 'A long cable pulls the car', short: 'Washington at Mason', why: 'The motors that pull the cable cars are in the building on this corner, and cables carry the pull out to the streets. This robot design uses cables too, so its motors can stay close to the torso.'},
  switchyard: {title: '转盘易轨', meaning: 'The turntable changes the track', short: 'Hyde Street turntable', why: 'Powell-Hyde cable cars can only be driven from one end, so each one is turned around here before it goes back up. Switchyard is for trying a change before it goes out.'},
  proven: {title: '镜中观海', meaning: 'Watching the sea in a mirror', short: 'Giant Camera', why: 'The Giant Camera is a dark room by the ocean. A mirror and a lens in its roof throw a live picture of the sea onto a round table. Proven also shows you where its picture comes from.'},
  work: {title: '岛上新城', meaning: 'A new city on the island', short: 'Treasure Island', why: 'Treasure Island is artificial. It was built in the 1930s and held a world’s fair in 1939. Auquara is an imagined city, so it stands on an island that people made.'},
  ember: {title: '九月赤天', meaning: 'Red sky in September', short: 'Twin Peaks', when: '10:00 AM on September 9, 2020, Twin Peaks', hourly: 'Sept 9, 2020', why: 'On September 9, 2020, wildfire smoke turned the sky over the Bay Area orange, and street lights were still on at midday. Ember estimates where wildfires might be found and spread.'},
  weave: {title: '金门织索', meaning: 'Weaving cables at the Golden Gate', short: 'Golden Gate', why: 'Each main cable of the bridge is 27,572 wires bundled into 61 strands. Weave joins the work of five agents into one video.'},
  bob: {title: '夜窗灯火', meaning: 'Lamplight in a night window', short: 'A lit window', when: 'At night, a lit window', why: 'This window is made up. Behind it someone is still building something, and Bob is telling them the next step.'}
};

// Pictures for each slip: [small file, large file, caption, contain].
const P = '/images/projects/', S = '/ink/words/';
export const pictures = {
  hound: [[S + 'hound.webp', P + 'hound.jpg', 'The rover'], [S + 'hound-mission.webp', P + 'hound-mission.jpg', 'Mission, simulated'], [S + 'hound-sense.webp', P + 'hound-sense.jpg', 'Wi-Fi sensing, simulated'], [S + 'hound-fusion.webp', P + 'hound-fusion.jpg', 'Sensor fusion, simulated']],
  proven: [[S + 'proven.webp', S + 'proven.webp', 'The research page']],
  bob: [[S + 'bob.webp', P + 'bob.jpg', 'Bob’s logo', 'contain']],
  switchyard: [[S + 'switchyard.webp', P + 'switchyard.jpg', 'The release lab, with simulated traffic']]
};
// projects.js was written for a page that drew its models with particles.
export const reworded = {'The particle model is a drawing of the concept, not the CAD.': 'The robot shown here is a drawing of the concept, not the CAD.'};

export const colophon = {
  origin: 'I lived in Kitchener, Ontario, until I was four. Then I moved to the Bay Area.',
  red: 'The maple leaf is for Kitchener. The red seal says 林, Lin, my family name. It means forest.',
  school: 'School', organizations: 'Where I spend time', languages: 'Languages', post: 'From my latest post', find: 'Find me', credits: 'What the city is made from',
  links: [[LINKEDIN, 'LinkedIn'], [GITHUB, 'GitHub'], [RESUME, 'Résumé']]
};
// [what, who, address]. Other parts can add theirs with words.credit([...]).
export const credits = [
  ['Buildings and street trees', 'City and County of San Francisco', 'https://data.sf.gov/'],
  ['Streets, parks and woods', '© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
  ['Hills', 'Mapzen, USGS', 'https://registry.opendata.aws/terrain-tiles/'],
  ['Maple leaf', 'LeafSet 027, ambientCG', 'https://ambientcg.com/view?id=LeafSet027'],
  ['Shrimp', 'painted by Qi Baishi'],
  ['Painted name', 'EB Garamond', 'https://github.com/octaviopardo/EBGaramond12'],
  ['Licences', 'the full list', '/third-party-notices.txt']
];
