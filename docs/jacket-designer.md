# Senior jacket designer (`design.html`)

Customer page, separate from the team's order system (`index.html`). `npm run dev`, then open `/design.html`.

- Colours, ribbing styles, presets, positions, sizes, fonts, ready-made patches and the WhatsApp number: `src/designer/catalog.js`.
- Patches are placed in centimetres on the flat pattern piece (`surface.js`), so sizes in the order text are real.
- Uploads (pictures, SVG, PDF) are read and their background removed in the browser (`files.js`, `background.js`).

- Customers can crop an uploaded picture (`Cropper.jsx`): pull the corners of one frame, then Done.
- The designer is five steps, one question each: colours, back, text, pictures, order. Nothing is folded away, and a "More below" bar shows when a step is longer than the screen.
- A new design starts as a plain jacket. Up to four texts can be added and dragged to any part of it (`FREE_ZONES` in `catalog.js`, `newText` and `placeText` in `dress.js`).
- The small jacket pictures are photographs of the 3D model. After changing `PRESETS` or the first four `LOOKS`, run `node tools/jacket-pictures/shoot.mjs` (needs Playwright).
- The shop's own back designs and patches: pictures in `assets/designs/`, listed with their names and file numbers in `backs.js`. They are never recoloured or redrawn; only the customer's name changes. To use a sharper picture, replace `<id>.webp` (transparent ground). On cloth too close to their own colours they get a plain edge around them.
- Those designs only dress the example jackets for now. `PICKER = true` in `backs.js` lets customers choose from them.
- How a jacket is put together from a design, colours and a name, and the jackets on the first screen (`LOOKS`): `dress.js`.
- `stickers.js` holds older drawn patches; they are no longer offered but saved orders still use them.
- Movement (cloth sway, patches landing, turning) is in `materials.js` and `scene.js`. It is off for visitors who ask their device for reduced motion, and slow phones get a still jacket.

## The production file

The private order page has a button that builds a ZIP in the browser (`pack.js`):

- `1-production.pdf`: three pages at most. The four views with colours and sizes; every patch with its size in cm and its position; for groups, the names and sizes (smaller rows and more columns as the group grows). The patches are shrunk to fit: the sizes written beside them are the real ones.
- `patches/`: each patch as a transparent PNG; `patches/originals/`: the customer's own uploads.
- `names/`: one PNG per person; `own-patches/`: patches people added themselves.
- `list.csv`: names, sizes and phone numbers for Excel.

The artwork is PNG, not a stitch file: the embroidery shop still digitises it (DST, EMB...).

## Single and group orders

Saving creates a record with a public code and a secret key:

- `design.html#g-<code>`: the group link. Anyone with it sees the design and adds their own name, size and phone, never other people's.
- `design.html#m-<code>-<key>`: the private link for the organiser and the shop, with the member list, sizes, pictures and contact details. The WhatsApp message to the shop contains it.

`store.js` talks to Supabase through the `designer_*` functions in `supabase/migrations/20270102090000_designer_orders.sql`. **Apply that migration before the page goes live**; without it, saving shows a connection error. The tables are closed to the anon role, and keys are stored hashed. `supabase/tests/designer_orders.sql` covers the access rules (isolated database only). The functions accept anonymous orders, so there is no protection against spam beyond size limits and 500 members per group.

Build variables: `VITE_DESIGNER_URL` sets the page address used in links when it differs from the browser's. `VITE_DESIGNER_PREVIEW=1` makes a demo that does not use Supabase.

## The 3D model

`src/designer/assets/jacket.glb` and `jacket.json` are generated. To change the cut, edit `tools/jacket-model/pattern.py` (cm) and run, with Python 3:

```
pip install numba scipy triangle trimesh embreex matplotlib
cd tools/jacket-model
python drape.py --h 0.95 --frames 260 --out /tmp/drape.npz      # about one minute
python export.py /tmp/drape.npz ../../src/designer/assets/jacket.glb 0.95
```
