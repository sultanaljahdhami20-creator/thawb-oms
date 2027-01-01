# Senior jacket designer (`design.html`)

Customer page, separate from the team's order system (`index.html`). `npm run dev`, then open `/design.html`.

- Colours, ribbing styles, presets, positions, sizes, fonts, ready-made patches and the WhatsApp number: `src/designer/catalog.js`.
- Patches are placed in centimetres on the flat pattern piece (`surface.js`), so sizes in the order text are real.
- Uploaded images stay in the customer's browser. Background removal is local (`background.js`).
- The review step sends the order as WhatsApp text. It does **not** write to Supabase yet, and images are not uploaded.

## The 3D model

`src/designer/assets/jacket.glb` and `jacket.json` are generated. To change the cut, edit `tools/jacket-model/pattern.py` (cm) and run, with Python 3:

```
pip install numba scipy triangle trimesh embreex matplotlib
cd tools/jacket-model
python drape.py --h 0.95 --frames 260 --out /tmp/drape.npz      # about one minute
python export.py /tmp/drape.npz ../../src/designer/assets/jacket.glb 0.95
```
