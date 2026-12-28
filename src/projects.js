export const LINKEDIN = 'https://www.linkedin.com/in/mario-lin7/';
const linkedin = [LINKEDIN + 'details/projects/', 'On LinkedIn'];

const rover = {type: 'glb', url: '/models/hound-rover.lite.glb', up: -Math.PI / 2, turn: -.7, tilt: .3, size: 4.5};
const city = {type: 'glb', url: '/models/auquara.glb', turn: .35, tilt: .58, size: 5.3};
const biped = {type: 'biped', turn: .6, tilt: .08, size: 4.3};
const pump = {type: 'pump', turn: -.45, tilt: .22, size: 4.8};
const picture = file => ({type: 'picture', url: '/images/projects/' + file, original: '/images/projects/' + file});
const view = (id, label, shape, extra) => ({id, label, ...shape, ...extra});

export const projects = [
  {id: 'hound', name: 'HOUND', line: 'A Wi-Fi sensing rover for search and rescue. 1st place overall at the Global AI Builder’s Challenge.',
    views: [view('rover', 'Rover', rover), view('apart', 'Taken apart', rover, {explode: .55}), view('photo', 'Photograph', picture('hound.jpg')),
      view('mission', 'Mission', picture('hound-mission.jpg')), view('sense', 'Wi-Fi sensing', picture('hound-sense.jpg')), view('fusion', 'Sensor fusion', picture('hound-fusion.jpg'))],
    text: ['I built HOUND with Rishith Chennupati and Junsu Park. It is a rover that uses Wi-Fi sensing, with a neural network we wrote from scratch, to look for people trapped behind rubble. It also includes a drone design and a command console.', 'At Refactor The World’s Global AI Builder’s Challenge, HOUND won 1st Place Overall, Best AI Hardware & Robotics Project, Best AI Engineering, the Organizer’s Favorite Award, and Best Demo & Presentation. HOUND also earned 2nd Place at LaunchPad Hacks, the CSC Spark Bronze Award at Winter Sparkathon, and Gold Tier and Tin Computer Credits at the STEM2Connect AI Hackathon.', 'The results the team has reported are from simulation. A live wall test is planned.'],
    links: [['https://devpost.com/software/hound-hbuxap', 'Devpost'], ['https://hound-command.vercel.app/', 'Live command console']],
    files: [['/models/hound-rover.glb', 'Download the rover model']]},
  {id: 'capstan', name: 'Capstan-Biped', line: 'A biped design that keeps its motors close to the torso.',
    views: [view('whole', 'Assembled', biped), view('apart', 'Taken apart', biped, {explode: .5}),
      view('run', 'Running', biped, {run: true, turn: .68, tilt: .24, size: 3.7, note: 'An animation of the concept. Walking has not been validated.'})],
    text: ['A biped that uses cable transmissions to place motors closer to the torso. It includes a single-joint control simulation. The complete robot and its walking have not been validated.', 'The particle model is a drawing of the concept, not the CAD.'],
    links: [['https://github.com/mario-lindev/capstan-biped', 'Code on GitHub']]},
  {id: 'proven', name: 'Proven', line: 'Web research that checks company claims. Top 10 at SearchHack.',
    views: [view('symbol', 'Lens', {type: 'loupe', turn: -.25, tilt: .08, size: 4.6})],
    text: ['Built with Rishith and Aarav at SearchHack, Proven uses web intelligence to help investigate startups, vendors and markets.', 'It researches a company and gives a verdict where every line carries a quote from the page it came from, and checks a startup’s own claims against independent sources.', 'I worked on the product, the interface, the browser extension and the demo. We placed in the top ten, the only high school team there.'],
    links: [['https://github.com/mario-lindev/proven', 'Code on GitHub']]},
  {id: 'bob', name: 'Bob', line: 'A voice assistant that talks you through hardware builds.',
    views: [view('logo', 'Logo', picture('bob.jpg'), {cutout: true})],
    text: ['A camera watches the workbench from above and Bob speaks one step at a time. He names exact pins, flags missing parts, re-checks the bench when your hands leave it, and gives shorter hints as you improve.', 'Built with Rishith Chennupati, Varun Chilukuri and Aarav Mishra at the Sapiens Hackathon, hosted by Entrepreneurs First in San Francisco, where it placed 1st overall (unofficially, since we were an under-18 team).', 'An Electron app with a live 3D twin of the bench in three.js. Voice runs on ElevenLabs, Claude handles vision and reasoning, Supabase keeps API keys server-side, and an opt-in Databricks log warns about steps many builders get wrong.'],
    links: [linkedin]},
  {id: 'switchyard', name: 'Switchyard', line: 'A place to rehearse a feature rollout before it matters.',
    views: [view('symbol', 'Rail yard', {type: 'yard', turn: -.45, tilt: .72, size: 5.3})],
    text: ['A workbench for rehearsing feature-flag rollouts, with simulated traffic, guardrails and replayable scenarios.'],
    links: [['https://github.com/mario-lindev/switchyard', 'Code on GitHub']]},
  {id: 'work', name: 'Auquara', line: 'A prototype city for the Future City Competition.',
    views: [view('together', 'Together', city), view('apart', 'Taken apart', city, {explode: .45}), view('above', 'From above', city, {turn: Math.PI / 2, tilt: Math.PI / 2})],
    text: ['A city prototype focused on efficiency, productivity and how a city’s systems work together.', 'It combined construction, project management and leadership, and received the Excellence in Systems Integration award in the Future City Competition.'],
    links: [linkedin],
    files: [['/models/auquara.glb', 'Download the 3D model'], ['/models/auquara.scad', 'Download the CAD file']]},
  {id: 'ember', name: 'Ember', line: 'Models that estimate where wildfires are found and spread.',
    views: [view('symbol', 'Fire', {type: 'flame'})],
    text: ['Written in Python, Ember estimates where wildfires might be discovered over the next seven days and where an active fire might spread in the next 24 hours, using satellite observations, fire records, wind, terrain and vegetation.', 'It exports GeoJSON for mapping. Both workflows are tested on synthetic data; real-world accuracy has not been measured.'],
    links: [linkedin]},
  {id: 'signalguard', name: 'SignalGuard', line: 'Listening for changes in the sound of water pumps.',
    views: [view('pump', 'Pump', pump), view('apart', 'Taken apart', pump, {explode: .6})],
    text: ['SignalGuard learns the healthy sound of a water pump from a basic phone and flags unusual noise for inspection. It brings together recording, anomaly scoring and maintenance history, with rural communities in mind.', 'It is a prototype. Field validation is planned.'],
    links: [linkedin]},
  {id: 'weave', name: 'Weave', line: 'Five agents editing video in one workflow.',
    views: [view('reel', 'Five threads', {type: 'reel', turn: -.25, tilt: .14, size: 5.2})],
    text: ['An AI video-editing platform built with Rishith for the Flip the Switch Hackathon. Five Claude Code agents handle editing, visual effects, quality assurance, collaboration and production.', 'Built with JavaScript, Node.js, Switch and FFmpeg.'],
    links: [linkedin]},
];
