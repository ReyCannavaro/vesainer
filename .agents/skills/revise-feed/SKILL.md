---
name: revise-feed
description: Launch the local Visual Annotation Studio in the user's default browser so they can draw boxes/circles on slides, add revision comments, edit captions, and submit feedback back to the agent to produce the next version.
---

# Visual Review & Revision Loop

Use this skill whenever the user wants to review, inspect, or revise a generated feed post (or immediately after creating `v1` if they want to mark areas to fix).

## Workflow

### 1. Identify Target Brand & Post
Determine `<brand-slug>` and `<post-slug>` (and optionally which version, defaulting to the latest `vN` folder inside `brands/<brand-slug>/posts/<post-slug>/`).

### 2. Launch Local Studio & Wait for User Annotations
Run the Studio server in **review-once blocking mode** so it automatically opens the user's default browser and waits until they click **"Kirim Revisi ke Agent"** (or **"Approve / Selesai"**):

```powershell
node studio/server.mjs --brand "<brand-slug>" --post "<post-slug>" --open --wait
```

- Set a generous `NotificationTimeoutSeconds` (e.g., `600`) when running this command, and **stop calling tools** to wait for the command to finish after informing the user that the browser Studio is open.
- In the browser, the user can:
  - Switch between slides and versions (`v1`, `v2`, ...)
  - Toggle IG Safe Zone / Grid Crop overlays
  - Draw **Rectangles** or **Circles** directly onto any slide and attach specific revision comments
  - Edit `caption.md`
  - Click **"Kirim Revisi ke Agent"** (which saves `feedback/feedback_vN.json` + `feedback/annotated_vN_slide-*.png` and cleanly exits the waiting server so you wake up automatically!) or **"Approve Final"** (if no more edits are needed).

### 3. Read Feedback & Visual Annotations
When `studio/server.mjs` finishes:
1. Check its stdout output to see whether the user clicked **Approve** or **Submit Revision** and which feedback file was written.
2. If **Approved**: Congratulate the user, show the final PNG paths and final `caption.md` path, and stop.
3. If **Revision Submitted**:
   - Read `brands/<brand-slug>/posts/<post-slug>/feedback/feedback_vN.json` to get every annotation's slide, shape, normalized coordinates (`xPct, yPct, wPct, hPct`), comment, and any caption edits.
   - **Visually inspect** every `annotated_*.png` generated in `feedback/` using `read_file` (`ImageOptions`, `MediaResolution: "high"`) so you see the exact boxed/circled region on the slide!

### 4. Produce Next Version (`vN+1`)
1. **Never overwrite `vN/`**. Copy `vN/` to `v(N+1)/` (e.g. `v1/` -> `v2/`).
2. Read `brands/<brand-slug>/BRAND.md` and `brand.json` to make sure revisions stay on-brand.
3. Apply every requested fix accurately:
   - **Layout / Typography / Color / Brightness / Filter**: Edit the corresponding `slide-*.html` CSS/HTML in `v(N+1)/`.
   - **Photographic Content Fix (e.g., object removal/addition/lighting inside photo itself)**: Use `image-generator` (image editing) or crop/CSS adjustments as appropriate, saving updated assets in `v(N+1)/generated/`.
   - **Caption Edits**: Update `v(N+1)/caption.md` if the user edited it in the Studio or asked for copy changes.
4. Re-render PNGs for the new version:
   ```powershell
   node scripts/render.mjs --dir "brands/<brand-slug>/posts/<post-slug>/v<N+1>"
   ```
5. Visually inspect the newly rendered PNGs with `read_file` to verify every annotation was addressed cleanly without breaking neighboring elements.

### 5. Re-open Studio for Verification
Tell the user what changed in `v(N+1)`, and re-run `studio/server.mjs --brand "<brand-slug>" --post "<post-slug>" --open --wait` if they want to verify `v(N+1)` (they can compare `v1` vs `v2` right inside the UI and either approve or annotate again).
