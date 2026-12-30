# Gu refinement: new 3D models and onboarding videos

Written 30 Dec 2026. Two results:

1. All nine Gu are redesigned as detailed creatures with real surface materials.
2. Each of the four dossier projects gets a short onboarding video beside its screenshots.

## What is wrong today

- Only four of the nine are creatures (worm, bookworm, ant-like sniffer, eye-moth). The others are a crystal, a stamp, a scale, a node graph and a staircase of cubes.
- Every surface is one flat colour. No material uses a normal, roughness or thickness map, so gold, silver and copper all read as smooth plastic.
- Shapes are plain spheres, tubes and boxes, with visible seams on the worm.
- The bases and lighting are the same for every Gu, whatever its rank.
- `tools/render-3d/render.html` holds every scene in one file, so parallel agents would overwrite each other.

## Part 1: the nine Gu

Each one is an insect first; the project idea is part of its body. Rank colours stay as they are.

| Gu                            | Project       | New design                                                                           | Main surface work                                          |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| Myriad Voices (rank 6, vital) | Chat platform | Gold cicada-dragon worm, throat membranes along the body, sound ripples in the wings | Engraved gold plates, glowing jade membranes, veined wings |
| Numeral Insight (4)           | Netz          | Golden scarab with an amber crystal shell, orbit rings as its wing path              | Amber depth, etched number grid, polished gold edges       |
| Bookworm (4)                  | InkShelfs     | Silk-bodied worm with spectacles, coming out of a worn, stitched book stack          | Soft segmented skin, cloth covers, layered paper edges     |
| Blood Seal (3)                | E-signature   | Silver beetle whose abdomen is the seal, standing by its red 律 print                | Brushed silver, carved relief, wet cinnabar paste          |
| Heaven's Eye (3)              | Traffic AI    | Moth with one large lens eye and eye-spot wings                                      | Iris fibres, lens refraction, powdery wing scales          |
| Gold-Sniffing (3)             | Price scraper | Long-snouted silver weevil over gold ore and a ring                                  | Pitted shell, fine leg hairs, raw gold nuggets             |
| Truth-Seeking (2)             | RAG assistant | Red-steel mantis holding the two scale pans in its forelegs                          | Heat-tinted steel, jade pearl, paper scrolls               |
| Silent Link (2)               | BLE mesh      | Red-steel spider on a web whose knots are the mesh nodes                             | Dew-like nodes, glowing threads, dark joints               |
| Elimination (1)               | Matrix solver | Copper pill-bug whose plates step down like a triangular matrix                      | Hammered copper, green patina in the grooves               |

### Surface recipe

- **Shape:** sculpted profiles, overlapping plates, jointed legs, and noise-based displacement on dense meshes.
- **Colour:** gradients along the body, darker creases, lighter worn edges.
- **Roughness:** generated maps with smudges, scratches and polished high points. No single roughness value per surface.
- **Normals:** generated from height maps for pores, engraving, veins and brushed grain.
- **Shell:** clearcoat, plus thin-film colour shift (iridescence) with a thickness map. Anisotropy for brushed metal.
- **Distortion:** transmission and refraction for amber, lenses and wings; warped noise so patterns never look tiled.
- **Light:** studio light panels, a rim light per rank, contact shadows. Pedestals get richer with rank.

All textures are generated in code, so there are no licences to credit.

### Done when

- It is recognisable at card size, and holds up at 340 px on a dossier.
- No visible seams, clipping, floating parts or cut-off edges.
- It looks right on both the dark and light themes.
- WebP is at most 120 KB, at least 1,000 px on the long side, and transparent.
- Images stay static, so the site runs no extra 3D code.

## Part 2: onboarding videos

Each video follows one new user from first screen to first success. 30–45 seconds, no sound, short captions, 1600 × 1000 to match the screenshots.

| Project       | Story                                                                            | Recorded from                                   |
| ------------- | -------------------------------------------------------------------------------- | ----------------------------------------------- |
| Myriad Voices | Sign in → join a channel → send a message → voice stage → offline mesh           | Local copy, sample accounts                     |
| Netz          | Home → pick a solver → step-by-step answer → handwriting whiteboard → daily task | Local copy, sample account                      |
| InkShelfs     | Paste a link → preview → download → read offline                                 | Local app, separate library, public-domain book |
| Blood Seal    | Pick a template → add signer → sign → sealed PDF and audit log                   | Local copy, sample documents                    |

- Recorded with scripted Playwright runs, so they can be repeated when an app changes.
- Real screens only. Waiting time may be trimmed, and the page says so.
- MP4 (H.264) and WebM (VP9), each at most 3 MB, plus a poster image and a WebVTT caption file.
- The dossier shows a poster and a play button. Nothing downloads until the visitor presses play, and there is no autoplay.
- The other five Gu have no dossier page, so they get no video in this plan.

### Rules for recording

- Never change, commit to or clean the app repositories. Netz, Signaturly and scrapoing all hold uncommitted work; run them as they are or from a temporary copy.
- No real customer data, inboxes, keys or production databases. Test accounts exist only in local copies.

## How the swarm is split

### Wave 0: foundation (one agent, in order)

1. Split `render.html` into `lib/` (materials, textures, lights, pedestal, parts) and one file per Gu in `gu/`. Pin the dependencies.
2. Finish **Myriad Voices** as the quality sample. **Stop for approval of the look.**
3. Add the `video` type and a `DossierVideo` component, tested with a placeholder clip.
4. Add a shared recording and encoding script in `tools/record/`.

### Wave 1: models in parallel, recordings one by one

| Agent | Work                        | Only writes to                                        |
| ----- | --------------------------- | ----------------------------------------------------- |
| A     | Bookworm, Numeral Insight   | `tools/render-3d/gu/{bookworm,netz}.js`               |
| B     | Blood Seal, Gold-Sniffing   | `tools/render-3d/gu/{seal,sniffer}.js`                |
| C     | Heaven's Eye, Truth-Seeking | `tools/render-3d/gu/{eye,scale}.js`                   |
| D     | Silent Link, Elimination    | `tools/render-3d/gu/{mesh,elimination}.js`            |
| E     | Myriad Voices video         | `tools/record/discord.*`, `public/video/discord/`     |
| F     | Netz video                  | `tools/record/netz.*`, `public/video/netz/`           |
| G     | InkShelfs video             | `tools/record/inkshelfs.*`, `public/video/inkshelfs/` |
| H     | Blood Seal video            | `tools/record/pactdoc.*`, `public/video/pactdoc/`     |

A–D run at the same time. E–H then run **one after another**: start one app locally, record it, shut it down, then start the next. This PC has integrated graphics, so running several apps at once would make the recordings stutter. An app that will not run, or that Sulaiman leaves out, is skipped and keeps its screenshots only. An agent that needs a change in a shared file asks for it; it does not edit it.

### Wave 2: join and check (one agent, in order)

1. Export the WebPs, and the PNG copies in `assets/og/` used by share images.
2. Update `content/gu.ts`: sizes, alt text, video entries. Only this step edits that file.
3. Compare all nine side by side, on both themes, desktop and phone. Send weak ones back.
4. Run build, lint, format check, Playwright and accessibility tests, and Lighthouse. Performance must not drop below today's score.
5. Update `CLAUDE.md` and the render README.

## Needs a decision from Sulaiman

- **Broken demo link:** `signaturly.vercel.app` returns "deployment not found" (checked 30 Dec 2026). The Blood Seal page and `scripts/build-resume.py` both link to it. Redeploy it, or remove the link?
- **Product name:** the local repository's README now says **ClinchSign**, while the portfolio says PactDoc. The name should be settled before agent H records.

## Risks

- **Local apps may not start.** Myriad Voices and Blood Seal need databases. If one cannot run, that video is reported as blocked, not faked.
- **Code-made models have a ceiling.** Expect polished, stylised creatures, not film-quality sculpts. The Wave 0 sample is there to judge this early.
- **Repository size.** Videos add up to about 24 MB. If that is too much, move them to external storage.
