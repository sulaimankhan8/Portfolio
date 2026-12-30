# render-3d

The three.js scenes behind `public/hero/*.webp` and `public/gu/*.webp`. All textures are generated in code.

```bash
cd tools/render-3d
npm install
node render-gu.js worm --draft   # fast preview while designing (~15 s)
node render-gu.js worm           # final 2400 px render
python finish.py worm            # trims, shrinks, writes out/worm.webp + out/worm-check.png (both themes)
```

Then copy `out/<scene>.webp` to `public/gu/` and update its size and alt text in `content/gu.ts`.

| Scene (`gu/*.js`) | File in `public/gu/` | Project |
| --- | --- | --- |
| `worm` | `worm.webp` | Myriad Voices |
| `netz` | `netz.webp` | Numeral Insight |
| `bookworm` | `bookworm.webp` | InkShelfs |
| `seal` | `seal.webp` | Blood Seal |
| `eye` | `heavens-eye.webp` | Heaven's Eye |
| `sniffer` | `gold-sniffing.webp` | Gold-Sniffing |
| `scale` | `truth-seeking.webp` | Truth-Seeking |
| `mesh` | `silent-link.webp` | Silent Link |
| `elimination` | `elimination.webp` | Elimination |

## Toolkit

- `lib/stage.js`: camera, softbox lighting, plinth by rank, capture.
- `lib/materials.js`: `bake()` turns height/colour/roughness functions into a full map set; `metal`, `brushed`, `chitin`, `membrane`, `glass`, `matte` build on it.
- `lib/parts.js`: `sweep` (bodies), `plate` (overlapping armour), `leg`, `wing`, `taper` (horns, antennae), `hairs`, `surface`, `displace`.
- `lib/noise.js`: tileable noise. Texture functions must wrap at u,v = 0/1.
- `gu/worm.js` is the reference for style and quality.

`render.html` + `render.js` are the older scenes. They are still the source of the hero images (`?scene=hero`, add `&norain=1`, `&pal=righteous`) and the plain rank crystals (`?scene=crystal&c=<hex>`).
