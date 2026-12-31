# Mario Lin: Nine Views of San Francisco

A portfolio made as one living ink painting of San Francisco. Nine projects stand at nine places in the city, and the visitor moves the sun through one day. Built with Vite, Three.js and GSAP.

## Local development

Use Node.js 20.19+ or 22.12+ and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Checks and production build

```sh
pnpm check
```

This runs the city and brain geometry checks, then builds the site into `dist/`. Run `pnpm preview` to inspect that build. For Vercel, use the Vite preset, build command `pnpm build`, output directory `dist`, and production branch `main`.

## Project layout

- `src/main.js`: starts the painting, or a plain page with the same words where WebGL2 is missing.
- `src/ink/`: the painting, its places, scenes, sounds and words. `src/ink/text.js` holds the words.
- `src/projects.js`, `src/profile.js`: facts about the projects and Mario.
- `src/shrimp.js`, `src/bipedModel.js`, `src/sf/geo.js`, `src/sf/landmarks.js`: shared parts the painting uses.
- `public/ink/`, `public/sf/`: city data, models and pictures. `public/models/`: downloadable project models.
- `public/resume/`: the separate résumé page (resume.mariolin.com).
- `scripts/`: geometry generators and checks for the Auquara and brain models.
- `PRODUCT.md`: checked facts and content rules. `DESIGN.md`: the design and the sources for facts about the city.

The remaining files in `src/`, `src/sf/` and `public/` belong to earlier versions and are not loaded by the front page.

Generated build output, dependencies, logs, environment files and review screenshots are ignored by Git.

## Model maintenance

```sh
pnpm model:export  # regenerate Auquara GLB, OpenSCAD, and design metadata
pnpm model:check
pnpm brain:build   # regenerate the brain puzzle from scripts/assets/pegasus-fsaverage5.glb
pnpm brain:check
```

Auquara follows four photos supplied by Mario. Its nominal board is 190 × 380 mm; dimensions and hidden geometry are estimates. The main island is circular, the display base rectangular, and the lower-left satellite is a planted greenhouse. The website and city exports share one geometry source. The original photographs are not distributed. Scale the CAD with `scale_factor` in `public/models/auquara.scad`.

The brain puzzle keeps about 65% assembled while 37 rounded pieces fill scattered gaps. It holds complete for one second before rebuilding. Reduced motion shows the complete brain; pause preserves the current frame.

## Content and credits

Content rules and the date of the last LinkedIn check are in `PRODUCT.md`. Building outlines and street trees come from the City and County of San Francisco (DataSF), streets and woods from © OpenStreetMap contributors (ODbL), and hills from Mapzen terrain tiles. All origins and licences are in `public/third-party-notices.txt`.

The brain model of the earlier site derives from [Pegasus](https://github.com/rishith-c/pegasus/tree/52ba71e3b4bb53063eff035a6e2223388889ca1c).
