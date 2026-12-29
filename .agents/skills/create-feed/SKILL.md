---
name: create-feed
description: Plan, design, render, and preview a new social media photo feed or carousel post for an existing brand. Use when the user describes a post idea, campaign, or feed concept.
---

# Create Social Media Feed (Hybrid HTML + Real Assets)

Use this skill when the user wants to create a new photo feed post (single image or multi-slide carousel) + caption for a brand.

## Workflow

### 1. Load Brand Context
1. Read `brands/<brand-slug>/BRAND.md`, `brands/<brand-slug>/brand.json`, and `brands/<brand-slug>/assets/index.json`.
2. If any new files exist in `assets/` that are missing from `index.json`, inspect them with `read_file` and update `index.json` first.
3. If the brand doesn't exist yet, run the `brand-setup` skill first.

### 2. Lock the Concept (`brief.md`)
From the user's prompt, clarify only what is missing (slide count, goal/CTA, key copy points, specific product photos to feature).
Create a slugged post folder:
`brands/<brand-slug>/posts/<NNN>_<post-slug>/` (e.g., `001_promo-gajian`) and write `brief.md` documenting:
- Post goal & target audience
- Slide-by-slide outline (Hook → Value/Story → CTA)
- Selected assets from `assets/` (or targeted elements to generate if missing)
- Caption angle & CTA

### 3. Source Missing Visuals (Only If Needed)
- **Prefer real user assets** from `brands/<brand-slug>/assets/`.
- Only use `image-generator` if the user doesn't have a required photo/backdrop. Keep generated images strictly photographic/illustrative **without embedded text**, and save them inside the post's `v1/generated/` folder so raw brand assets stay clean.

### 4. Design Slides in HTML/CSS (`v1/`)
Inside `brands/<brand-slug>/posts/<post-slug>/v1/`:
1. Create `slide-1.html`, `slide-2.html`, ... matching `brand.json`'s `defaultSize` (default `1080×1350`).
2. **Design Craft Rules**:
   - Use exact `width` and `height` on `body` / `.canvas` with `overflow: hidden; margin: 0;`.
   - Reference brand assets using relative paths (`../../../assets/...`) or local generated assets (`./generated/...`).
   - Load custom brand fonts via `@font-face` if present in `assets/`, or clean system/Google fonts fallback.
   - Respect **Instagram Safe Zones**: keep critical headlines and logos at least `72px` from edges, and keep the top-right `120×120px` clear on Slide 1 of carousels (for IG's carousel indicator icon), plus keep key content centered within the middle `1080×1080` / `3:4` crop zone so profile grid previews stay clean.
   - Maintain cohesive visual rhythm across carousel slides (shared grid, consistent footer/brand mark, intentional typographic hierarchy, high contrast readability over photos via subtle gradients/scrims).
3. Write `v1/caption.md` aligned with `BRAND.md`'s tone of voice (Hook line, body, clear CTA, relevant hashtags).

### 5. Render PNGs & Visually Inspect
1. Run the renderer:
   ```powershell
   node scripts/render.mjs --dir "brands/<brand-slug>/posts/<post-slug>/v1"
   ```
2. **Mandatory self-critique**: Read the rendered `slide-*.png` files using `read_file` (`ImageOptions`, `MediaResolution: "high"`). Check for text clipping, low contrast, awkward photo cropping, or off-brand styling. Fix any obvious layout flaws before showing the user.

### 6. Open Studio Preview
Once `v1` looks solid, tell the user briefly what was created and launch the local Review Studio in preview/review mode (using the `revise-feed` workflow if they want to immediately inspect & annotate).
