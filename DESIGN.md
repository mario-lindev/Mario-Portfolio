---
name: Mario Lin Portfolio
colors:
  paper: '#f3ece0'
  ink: '#1b1a1c'
  red: '#cf3f27'
typography:
  heading:
    fontFamily: 'Didot, Bodoni 72, Playfair Display, Baskerville, Georgia, serif'
    fontWeight: 400
  body:
    fontFamily: 'Hoefler Text, Iowan Old Style, Palatino, Georgia, serif'
  chinese:
    fontFamily: 'Kaiti SC, STKaiti, KaiTi, Songti SC, STSong, Noto Serif SC, serif'
---

# Design: Nine Views of San Francisco (December 30, 2026)

The whole site is one living Chinese ink painting of San Francisco. Nine projects stand at nine real places, and the visitor moves the sun through one day. Mario asked for it that evening and allowed starting from scratch; everything below this section describes earlier sites and is history. Not yet published.

## Rules
- One painting, no page to scroll. The sun travels by drag, wheel, arrow keys, swipe or a click; the line of nine names does the same. Only the paper slip with a project's text scrolls.
- One red thread: maple leaf (Kitchener), veins, Golden Gate, seal 林. Red is kept for it and for the sun.
- No cards, badges or filled buttons. Words are inscriptions on empty paper; longer text unrolls on a slip.
- No peacock (Mario, December 30, 2026).
- Every sentence is checked. Facts about Mario and the projects come from `src/projects.js`, `src/profile.js` and `PRODUCT.md`; facts about the city need a source (list below). Scenes keep their labels: "a simulation", "a concept", "simulated traffic", "invented examples", "synthetic data".

## The day
| Hour | Place | Project | Title |
| --- | --- | --- | --- |
| 5:12 AM | Lotta’s Fountain | HOUND | 晓墟寻人 |
| 7:40 AM | Wave Organ | SignalGuard | 雾岸听潮 |
| 9:30 AM | Washington at Mason | Capstan-Biped | 长索牵车 |
| 11:00 AM | Hyde Street turntable | Switchyard | 转盘易轨 |
| noon | Giant Camera | Proven | 镜中观海 |
| 3:30 PM | Treasure Island | Auquara | 岛上新城 |
| 10:00 AM, September 9, 2020 | Twin Peaks | Ember | 九月赤天 |
| 5:50 PM | Golden Gate | Weave | 金门织索 |
| night | a lit window (invented) | Bob | 夜窗灯火 |

## Where things are
- `src/main.js` starts the painting, or a plain page with the same words where WebGL2 is missing. `src/ink/main.js` joins the parts.
- `engine.js`, `paint.js`, `palette.js`, `terrain.js`, `boxes.js`, `water.js`, `trees.js`, `threads.js`: the painted city. `palette.js` holds six hours (dawn, fog, noon, gold, smoke, night); every colour, also of the words, comes from it.
- `places.js`: cameras, hours and stages, with a second view of each place for upright phones. `journey.js`: the sun and the travelling.
- Two views lie beside the line of the day and are reached from the top menu: the bridge as a piano and Chinatown at New Year (`ASIDE` in `words.js`, `VIEWS` in `places.js`). They have no address. An open slip is an entry in the history; travelling on from it replaces that entry, so Back never needs a second press.
- `opening.js`: leaf, bridge, city, name. It can be skipped; `?still` leaves it out.
- `scenes-a.js` (places 1 to 5) and `scenes-b.js` (6 to 9): what can be touched. `art.js`: piano bridge, lighthouse, geese, shrimp, Chinatown, ball, seal. `shoal.js`: how the shrimp behave; they never follow the cursor (Mario, December 30, 2026): a quick hand scares them, a still hand draws one closer, a click drops a crumb. `sound.js`: all sound is computed, and the air of the city is silent until it is turned on.
- `text.js`: all words that are not in `projects.js` or `profile.js`, and the credits. `words.js` sets them. The Chinese titles are also in `places.js`; change both.
- Shared from before: `src/shrimp.js`, `src/bipedModel.js`, `src/sf/geo.js`, `src/sf/landmarks.js`.
- Licences and origins of all data: `public/third-party-notices.txt`. The files made from OpenStreetMap carry the Open Database License, and its credit must stay on the page.

## Sources for the sentences about the city (read December 30, 2026)
- 1906, 5:12, people looking for each other at the fountain: Wikipedia and Atlas Obscura, "Lotta's Fountain".
- Wave Organ: Exploratorium and Wikipedia.
- Powerhouse at Washington and Mason, Powell cars driven from one end, turntable at Hyde and Beach: cablecarmuseum.org, sfmta.com, streetcar.org.
- Giant Camera, mirror, lens and round table: Wikipedia, "Camera Obscura (San Francisco)". The text does not say that it is open today: it was damaged in a storm in 2023.
- Treasure Island, built 1936 to 1937, fair 1939 to 1940: California Office of Historic Preservation, Treasure Island Museum.
- September 9, 2020, street lights on into midday: CBS San Francisco, CNBC, Wikipedia "Orange Skies Day".
- 27,572 wires in 61 strands in each main cable: goldengate.org.

# Earlier front page: Mario's designs in ink (December 28, 2026)

A full-screen island world after rishithc.com was tried and rejected: it copied that site's flow and removed what was Mario's own. The black-on-white page below is the base again. Do not replace it wholesale; add to it.

- Hero: the lenticular card is gone at Mario's request. In its place all nine designs stand, one at a time, as a solid model on a stone in water that fades into the white page (`src/Model.jsx`, `src/world/`). The cursor is a lens that shows the model in ink particles. Choosing another project lets the ink loose in a vortex and gathers it as the next one. It moves on by itself every nine seconds until someone takes over.
- `ink.js` scatters points over each surface and lets them ride the same shader movements; `scene.js` runs the change; `things.js` holds the models; `nature.js` the water, stones, reeds, pines and fire. HOUND is the team's CAD and Auquara the competition model; the rest are drawn in code. "Make it run" always shows the note that walking is not validated.
- Room: the camera steps back until a model fits between the words and the name (`free` in `Home.jsx` and `room` in `main.jsx` measure it, `framing` in `scene.js` uses it), also taken apart and in mid-jump. On computers a model at rest keeps its own fixed view, and its size there is approved: `back` is 1.16 on the front page and 1.05 in "Solid", and in an upright picture it stands a tenth lower. After a change to the camera, compare pictures with commit `2ba79d3`. Check phones at the height Safari leaves with its bars showing: 375×553 and 390×664, not the full screen. A phone on its side has the words on the left and the model and name on the right; on project pages the drawing starts below the menu there.
- Hands: a drag turns the model and a press stops it. Only a mouse tilts it; a finger going up or down scrolls the page, and two fingers are left to the browser. The particle drawings follow the same rules, and one that is taken hold of stays at the angle it had. With Alt, Ctrl or Cmd the arrow keys are the browser's. The lens closes when the mouse leaves the window.
- When it cannot be shown: on the front page a design whose file does not arrive, a browser without 3D and a machine that can hardly draw all get the project's particle likeness instead, and the list keeps working. Graphics taken back by a phone start again, up to three times in a row; the small drawings and the shrimp are drawn again when they get theirs back. Files that do not arrive are asked for again after 1, 2, 4 and 8 seconds. A script that is missing for longer stays away until the page is loaded again, and Safari remembers a failed script until then in any case. The drawing being looked at gets its file at once; the others fetch theirs one after another, so they do not slow down the first model on a phone, and one that brings nothing for six seconds holds up only its own project. A browser that refuses to store anything gets the page without the opening.
- Project pages meanwhile: the photo stands in when a drawing is more than two seconds late or cannot be made, and stays until the drawing is there. It is shown only once it has loaded itself, and where another drawing of the same project still stands, that one stays for up to ten seconds, so nothing empty ever covers a drawing. Projects without a photo show their flat likeness where 3D does not start; while a file of theirs is only slow, that side stays white.
- Finding the way: Back lands where a screen was left, after a reload too, and a text opened with "Read more" is still open. The places are kept in `main.jsx` (`useScreen`), one for each step in the browser's history: exactly while the window stays the same, and as the same part of the front page once it was turned or resized or the animations were switched. (A page that the browser itself kept whole while another site was open stays at the same height, like any window that is resized.) Going back several steps at once can end at the same address, and then only `popstate` tells of it. Test a change there in Apple's engine as well, with quick presses of Back and Forward. Every screen has its own title, and a hidden line says it to people who listen to the page. The Animations switch stays under the pointer although the page changes height; switched off, nothing glides. On phones every project's line has the same height, upright and sideways, so "Next" stays put. Windows lower than 320 pixels, or narrow and low as in split view, drop that line and let the page scroll to the rest. The keyboard skips the hero while the page covers it, brings each card of the belt into full view, and lets the belt start over when it leaves.
- What rests: nothing is drawn while the page covers the hero; the next design is built only while the current one stands still; belt pictures wait until their section is near and are shared between the belt's two copies; `build.js` lets whatever is on screen go first. The hero gives up some sharpness only if that makes it faster.
- Project pages stay particles, with "Solid" as one more view. The particle stage gets ready five seconds after the front page and then stays, so a project opens with its drawing in place.
- Less scrolling: "Where I put my hours" plays on arrival in one screen instead of being pinned for three; the other sections are tighter; the project grid fits one screen on a computer.

# Earlier front page: black on white, after orangepanda.nl (December 4, 2026)

Mario asked for the front page to take the theme, animations and cursor behaviour of orangepanda.nl with Mario's own content. Only the style is borrowed: code, pictures, wording and logo are our own. Not yet published.

- Front (`src/Home.jsx`, `src/theme.css`): loader with a counter (first visit); hero with headline, a lenticular card that follows the cursor (HOUND photo / Qi Baishi shrimp), and “Mario Lin” in Cormorant along the bottom; black section with a contour drawing (not a map) and two white lists; column of eight lenticular work cards; facts and latest post with a spinning card; HOUND picture strip; language cards on a counter; links; closing call and footer.
- Black menu floating top right on every screen. White paper, black Inter 700 headings; one easing, `cubic-bezier(.625,.05,0,1)`.
- Cursor: cards tilt and change picture with the angle (`src/fx.jsx`), link letters roll, underlines draw, footer tile tilts.
- The swimming shrimp opening is off the page (`src/ShrimpSchool.jsx` kept). Project grid and particle project screens below are unchanged apart from colours and type.

# Earlier design: one particle world (December 3, 2026)

The user rejected the louder versions as unprofessional and the boxed 3D viewers as ugly. Wanted: minimal chrome, few words, no eyebrow labels, and every project itself made of particles that can be played with. Reference for tone: eugeniagrab.com. Particles of the projects, not flowers.

## Rules
- One paper, one ink, one grey (Ember's fire is the one coloured thing). No accent colours, filled buttons, pills, cards or small labels above headings. Colour appears only in the original pictures behind "Show original".
- Cormorant Garamond for headings (loaded from Google Fonts), Inter for everything else (self-hosted).
- Actions are underlined text links. The spectacle belongs to the particles, never to the interface.

## Page
Three screens, chosen by the address. Front (`#`): the shrimp, then one page (`#intro`) with school, organizations, languages, the latest LinkedIn post (`src/profile.js`; one sentence quoted from the post, with a link) and one filled button, "See all my projects" — the only filled button, asked for by the user. Projects (`#projects`): an unboxed 3×3 of turning particle likenesses (`src/Thumb.jsx`), eight projects and Back. Project (`#project/<id>`): the particle object with its views, "Read more", Next. Going to the grid, the particles spread a little and fade; opening a project, they settle in from just outside.

## The particle world
- `src/StoryStage.jsx`: one canvas, 170,000 points (60,000 on narrow screens). The section on screen decides the shape; the object is drawn inside that section's `.touch` area, so CSS controls its place.
- Drag or arrow keys turn the object. The cursor never scatters the points: the user tried that and rejected it. The opening always shows the Capstan-Biped running and jumping, seen from the front-right and a little above, held at that angle, with no ground (`src/gait.js`), labelled as an animation because walking is not validated.
- First screen: small shrimp cut from a Qi Baishi painting supplied by Mario (`public/images/qi-baishi-shrimp.webp`, `src/shrimp.js`, `src/ShrimpSchool.jsx`; Mario checked the rights and approved its use) dart in from the right on random curves, and the name gathers in their wake (`src/inkName.js`): fine grains of ink settle onto the exact pixels of the real lettering, so it is in its own font and place throughout. Past the middle there is no scripted motion: they follow the cursor or finger, and wander until there is one. The introduction is one scroll down; there the page is kept clear: three small shrimp tag along only while the mouse moves, then swim off the left edge. With animations off the first screen and shrimp are left out.
- One project per screen; no scrolling list. Drag orbits any way round and holds until you move on; arrow keys orbit too.
- Ember: a per-pixel flame on a sheet that faces the viewer, sparks as points, pines standing all round it.
- The page loads `hound-rover.lite.glb` (made by `scripts/lite-glb.mjs`); the full model stays as the download.
- `src/shapes.js`: models are edge and surface points ("Taken apart" pushes each part outward); photos are stipples that gather on dark areas and edges. Software projects show a symbol built in code (lens, rail yard), never a screenshot or image. Ember is a live wildfire behind a ridge of pines (`src/fire.js`): a noise field decides which rising points show and how hot they look.
- `src/projects.js`: the words, links and views of each project.
- The biped, pump, film strip and symbols are drawn in code, not scans or CAD of built hardware.

## Motion
- Objects have their own motion: the film ripples and the pump's sound spreads. Motion is calm (Mario, December 4, 2026: the earlier whirl, jitter and burst looked laggy and unclean): no swirling, shimmer or light sweep, and the object stays exactly with the scroll. Shapes are built in a worker (`src/build.js`) so building never stalls an animation.
- Words on a project rise in; grid items arrive one after another.
- Animations off or reduced motion: no auto-turn; shapes change at once. Without WebGL a photo or the flat likeness stands beside the words.
- Do not add CSS `scroll-behavior: smooth`.
