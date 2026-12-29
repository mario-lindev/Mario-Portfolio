---
name: Mario Lin Portfolio
colors:
  paper: '#fafaf8'
  ink: '#161615'
  secondary: '#62625e'
typography:
  heading:
    fontFamily: 'Cormorant Garamond, Iowan Old Style, Georgia, serif'
    fontWeight: 500
  body:
    fontFamily: 'Inter, Helvetica Neue, sans-serif'
---

# Design: islands in an ink-wash landscape (December 28, 2026)

Mario asked for the best ideas of rishithc.com (one spatial scene that holds every project, crisp 3D models, choosing a project moves you inside the scene) and for far less scrolling. The ideas are borrowed; the scene, models, code and wording are our own. The lenticular hero card was removed at his request.

- `src/Front.jsx`, `src/world/`: one full-screen WebGL scene that never scrolls. Nine stones in still water under ink mountains, one project on each. `#project/<id>` flies the camera there, `#about` looks out at the mountains, `#particles/<id>` and `#projects` are the earlier particle drawings.
- `things.js`: the models and where they stand (`at` wide, `tall` phones). HOUND is the team's CAD, Auquara the competition model; the rest are drawn in code. "Take it apart" is done in the shader. "Make it run" always shows the note that walking is not validated.
- `nature.js`: water (one planar reflection, ripples from the pointer), mountains painted once into textures, stones, reeds, pines, fire. `scene.js`: camera, light, pointer, frame loop; it lowers the pixel ratio if frames are slow.
- Ink, paper and grey for the landscape; colour belongs to the models. Mario Lin and project names in Cormorant, everything else Inter.
- `public/images/world.jpg` is a still of the scene, shown while it loads and when WebGL is missing. Retake it when the scene changes.
- Do not bring back long scrolling pages.

# Earlier front page: black on white, after orangepanda.nl (December 4, 2026)

Mario asked for the front page to take the theme, animations and cursor behaviour of orangepanda.nl with his own content. Only the style is borrowed: code, pictures, wording and logo are our own. Not yet published.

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
- Animations off or reduced motion: no auto-turn; shapes change at once. Without WebGL the words stand alone, with HOUND's pictures kept.
- Do not add CSS `scroll-behavior: smooth`.
