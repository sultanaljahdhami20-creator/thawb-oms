# Senior jacket designer (`design.html`)

Customer page, separate from the team's order system (`index.html`). `npm run dev`, then open `/design.html`.

- Colours, ribbing styles, presets, positions, sizes, fonts, ready-made patches and the WhatsApp number: `src/designer/catalog.js`.
- Patches are placed in centimetres on the flat pattern piece (`surface.js`), so sizes in the order text are real.
- Uploads (pictures, SVG, PDF) are read and their background removed in the browser (`files.js`, `background.js`).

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
