# JadivClock Studio

A static page that configures the v3 firmware: pick features, enter entity ids,
compose the home screen, preview both orientations and download the ESPHome
YAML. No backend, no external requests; settings stay in your browser and can be
saved to a file.

Online: <https://jan-tdy.github.io/jadivclock/> (published by
`.github/workflows/pages.yaml`).

Run it locally:

    python3 -m http.server --directory studio 8000

and open <http://localhost:8000>.

- The generated YAML pins a release tag. That release has to exist.
- *Open…* accepts a saved `.studio.json` or a YAML made by the designer (the
  settings are embedded in a comment at its end). Hand edits of such a YAML are
  not read back.
- `assets/` is generated: `tools/make_studio_assets.py` (icons, font) and
  `tools/render/` (pictures in `assets/shots/`).
