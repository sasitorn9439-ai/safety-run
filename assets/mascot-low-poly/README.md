# Low-poly mascot prototype

The low-poly style uses hand-drawn 2D polygons based on the rear-view concept. `run-frame.png` is a standalone transparent sprite. The game uses the four animation sheets at either 256 or 384 pixels per frame.

Run `npm run dev` and open `/?mascot=low-poly` to try the mascot. The prototype uses the base red-and-white outfit. Run `npm run mascot:2d`, open `/?mascot=low-poly` on the baker's port, and choose **Bake & save** to regenerate the 58 sprite frames.

Add `&variant=1` through `&variant=5` to try the five alternate designs. Each directory under `options/` has transparent sheets for idle, run, jump, and slide, plus a single run frame and a contact sheet. To regenerate an option, add the same `variant` parameter to the baker. The original PNGs live in `tools/mascot-2d/references/`.
