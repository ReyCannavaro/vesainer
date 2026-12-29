---
name: brand-setup
description: Onboard a new brand identity or index new user assets into brands/<brand-slug>/. Use when the user wants to create a brand, configure brand colors/fonts/voice, or add/scan assets.
---

# Brand Setup & Asset Indexing

Use this skill whenever the user wants to register a new brand (e.g., "buat brand baru X") or refresh a brand's `assets/` catalog.

## Workflow

### 1. Gather Brand Identity
Check `brands/` first to see if `<brand-slug>` already exists.
If creating a new brand, ask the user concise onboarding questions (or extract from whatever they already told you—never re-ask details they already provided):
1. **Brand Name & Niche**: What does the brand sell or stand for? Who is the target audience?
2. **Visual Style & Vibe**: e.g., editorial minimalist, warm analog coffee shop, bold streetwear, clean SaaS, etc.
3. **Colors & Typography**: Primary, secondary, accent, background, and text hex colors (offer thoughtful defaults if they don't have hex codes yet), plus preferred fonts (or check `brands/<slug>/assets/` for `.ttf`/`.woff2`).
4. **Caption Tone of Voice**: Language (e.g., casual Indonesian, formal English), typical CTA, emoji/hashtag policy.
5. **Default Format**: Default Instagram feed ratio — recommend `1080x1350` (4:5 portrait, highest feed real estate) or `1080x1080` (1:1).

### 2. Scaffold Brand Folder
Create:
- `brands/<brand-slug>/assets/` (and subfolders if helpful, e.g., `logos/`, `photos/`, `fonts/`)
- `brands/<brand-slug>/posts/`
- `brands/<brand-slug>/brand.json`
- `brands/<brand-slug>/BRAND.md`

Use this schema for `brand.json`:
```json
{
  "name": "Brand Display Name",
  "slug": "brand-slug",
  "defaultSize": { "width": 1080, "height": 1350 },
  "colors": {
    "background": "#F7F5F0",
    "surface": "#FFFFFF",
    "primary": "#1A1A1A",
    "accent": "#C85A32",
    "muted": "#6E6A63"
  },
  "fonts": {
    "display": "Georgia, serif",
    "body": "system-ui, sans-serif",
    "localFiles": []
  },
  "logo": "",
  "tone": "Warm, concise, authentic"
}
```

### 3. Scan & Index User Assets
Tell the user where to drop their raw assets (`brands/<brand-slug>/assets/`). Once assets exist (or when updating assets):
1. List all files in `brands/<brand-slug>/assets/`.
2. For each image asset (`.png`, `.jpg`, `.jpeg`, `.webp`), inspect it with `read_file` (ImageOptions) so you understand its subject, lighting, orientation, empty space for text, and transparency.
3. Write/update `brands/<brand-slug>/assets/index.json`:
```json
{
  "updatedAt": "2026-12-29T00:00:00Z",
  "assets": [
    {
      "path": "photos/iced-latte.jpg",
      "type": "photo",
      "orientation": "portrait",
      "description": "Iced latte on warm wood table, soft side lighting, clean negative space on top-left suitable for headline.",
      "recommendedUse": "Hero background or product feature slide"
    }
  ]
}
```

### 4. Confirm Readiness
Summarize the saved `BRAND.md`, `brand.json`, and indexed assets, and invite the user to describe their first feed post concept.
