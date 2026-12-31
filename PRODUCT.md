# Product

<!-- impeccable:product-schema 1 -->

## Platform
web

## Purpose
Mario Lin’s personal portfolio presents his current LinkedIn-listed work and background. Vite and Three.js: one interactive ink painting of San Francisco with nine projects (December 30, 2026, not yet published). Public repository: mario-lindev/Mario-Portfolio. Production domain: www.mariolin.com, Vercel project mario-portfolio.

## Current content authority
Checked the signed-in LinkedIn profile and its complete Education, Experience, Languages, Organizations, and Projects pages on November 9, 2026. Use this current inventory; removed historical records must not be restored from old commits or conversations.

- Mario Lin: student at Leland High School, San Jose; co-founder of Almaden Hacks.
- Leland: August 2026–present, Grade 9. FRC Robotics 604, Leland Hackathon Club, Key Club; hardware.
- Almaden Hacks Experience: co-founder, self-employed, September 2026–present; San Jose/hybrid. Student-led hackathon planned for June 2027. Built/designed almadenhacks.com; led sponsorship outreach to companies/local businesses; coordinates team responsibilities and decisions. The record remains on the full Experience page even when the main profile does not render the section.
- Almaden Hacks Organizations: co-leader, September 2026–present.
- SignalGuard: machine learning prototype using basic-phone sound recordings to learn a water pump’s healthy acoustic baseline, flag anomalies for inspection, and track monitoring/maintenance history. Built with rural communities in mind. Field validation planned; do not claim proven reliability, deployment, or quantified impact. Associated with Leland.
- Auquara: prototype city for Future City Competition, focused on efficiency, productivity, and connected systems. Excellence in Systems Integration award. Construction, project management, leadership. No current school association is listed.
- Breakthrough Silicon Valley: volunteer tutor, October–December 2026, education.
- ACDS Cougar Shootout: second among 10+ teams at Almaden Country Day School’s annual tournament, January 2026. No current school association or individual basketball role is listed.
- Chinese/English: native or bilingual proficiency. Spanish: limited working proficiency.
- Current skill records include full-stack development, research analysis, data analysis, digital signal processing, machine learning, Arduino, leadership, and problem solving. Do not infer historical school activities from skills.

## Removed content
Stratford education (both elementary and middle school), its dates/diploma/activities, AMC 8/10 scores and grade/year references, basketball starting-point-guard/co-captain claims, old coding-school history, and obsolete school associations are removed from the public site. Do not reintroduce them. The ACDS tournament award itself remains supported.

## Design constraints
Since December 30, 2026 the design follows `DESIGN.md`, "Nine Views of San Francisco". The next paragraph describes the site before it; readable text, accessible controls, 44px touch targets and no watercolor still apply.

Refine the existing portfolio with rishithc.com’s observed Inter prose, Geist Mono identity/metadata, compact type scale, restrained blue links, and pale neutral surfaces. Preserve the existing interactive brain and city, accessible controls, model downloads, appearance, and user-started music. The watercolor background was removed at the user’s request; do not restore it. Keep body text readable and touch targets at least 44px.

## Runtime and provenance
The new front page uses Three.js and GSAP, without React, and does not load the brain, the music or the self-hosted fonts. Origins and licences of its data are in `public/third-party-notices.txt`. The paragraph below describes the earlier site, whose files are still in the repository.

React, React DOM, Three.js. Brain and city generation/check scripts remain reproducible. The hero uses the Pegasus fsaverage5 cortical model; keep solid distributed puzzle behavior and reduced-motion support. City supports assembly/exploded, full orbit, top view, reset, and keyboard navigation. No account, contact form backend, or analytics. Keep private environment files, node_modules, dist, and screenshots out of commits. Fonts are self-hosted with OFL licenses in public/fonts.

## New projects and contact fix

Checked the full signed-in LinkedIn Projects page again November 9, 2026: it lists SignalGuard (October–November 2026), Weave (October–November 2026), and Auquara (August 2024–January 2025). Weave is an AI video-editing platform developed for the Flip the Switch Hackathon, using five specialized Claude Code agents for editing, visual effects, quality assurance, and collaborative workflows. Stack: JavaScript, Node.js, Switch, FFmpeg. Contributor Rishith; associated with Leland. No public project URL was listed, so link to the LinkedIn projects page. The contact action retains the verified Mario profile URL and opens in a new tab; a dedicated linkedin-connect class replaces conflicting button-primary overrides and supplies padded, readable states in both themes.

## November 11 project refresh

The signed-in LinkedIn Projects page now lists Ember (November 2026–present), alongside SignalGuard, Weave, and Auquara. Ember is a Python wildfire modeling project associated with Leland High School. It estimates seven-day fire discovery and 24-hour spread, exports GeoJSON, and has been tested on synthetic data. Real-world forecast accuracy is unmeasured.

## December 2026 correction

List the internship as “Stealth AI Startup”, not Telem AI (Mario, December 3, 2026).

## December 30, 2026: facts Mario gave for the new site

Told directly by Mario, not on LinkedIn: lived in Kitchener, Ontario, until age four, then moved to the Bay Area; the family name is written 林; plays the piano. Use these as they are and add no other biography. Bob's place on the site, a lit window at night, is invented and is always described as made up.
