# Mini Harshith

The 3D character of the website: he works in the room on the home page, and he is the guide. The design is Harshith's: every shape, proportion and colour, the 26 face
shapes and most of the list of movements come from his own Mini Harshith project. This folder rebuilds that design in
named pieces, so the website can recolour it and change what he wears, and gives it movements made for a web page:
feet that stay planted, hands that reach what they touch, a ball that rolls exactly as far as he walks.

| File | What it holds |
| --- | --- |
| `figure.py` | Every shape, colour and joint, in named pieces |
| `faces.py` | 26 face shapes, and two ways the wind can take his hair |
| `clips.py` | 36 movements, each written as a function of time |
| `rig.py` | The two-bone arm and leg solver the poses use |
| `shapes.py`, `maths.py` | The two basic shapes, and the sums behind them |
| `bake.py`, `studio.py` | Bones, animation, materials, lighting and cameras in Blender |
| `build.py` | Puts it all together and writes the model |
| `sheets.py` | Renders the reference sheets |
| `pack.mjs` | Compresses a model for the web |
| `mini-harshith.blend` | The finished, rigged and animated character, ready to open and edit |
| `reference/` | All four sides, faces, movements and wardrobe |

His colours, hair, clothes and habits are settings of the site (`avatar` in the content), so changing them needs none of
this. The form for them in the Studio is still to be built. Come here to change his shape or his movements.

Added to the original design: short hair, glasses, the t-shirt worn on its own, and bending toes, back and laptop lid.
They are extras in the editor; the original outfit is what he wears by default. No photograph is stored here or inside
the model files.

Five movements are for the room: typing, sitting with his hands on his knees, getting up, sitting down, and a longer stride.
They are made for a seat half a figure unit high, and `clips.json` says when and how far he moves off it. The website makes him
as large as the chair in the room needs him to be (`Frontend/src/workspace/person.ts`).

## Rebuilding

Needs [Blender](https://www.blender.org/download/) 5.3 and Node 22 or newer. From this folder:

```powershell
blender -b --factory-startup -P build.py -- main out
```

```powershell
blender -b --factory-startup -P build.py -- lite out
```

```powershell
npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
```

```powershell
node pack.mjs out/mini-harshith-main.glb ../Frontend/public/character/mini-harshith.glb.gz
```

```powershell
node pack.mjs out/mini-harshith-lite.glb ../Frontend/public/character/mini-harshith-lite.glb.gz
```

Then copy `out/clips.json` to `Frontend/src/lib/mini/clips.json`, and run the website's tests: they open both models
and check that every piece, colour, face and movement the site and the editor use is really in them.

`build.py -- high out` makes the smoothest version and writes `mini-harshith.blend`.

Reference sheets, where the last number is how many samples each pixel gets:

```powershell
blender -b --factory-startup -P sheets.py -- turnaround out 10
```

`expressions`, `poses` and `wardrobe` work the same way.

No graphics card is needed. A model takes under a minute on a laptop with integrated graphics, and a sheet one to four.

## Sizes

| | Triangles | Unpacked | Sent |
| --- | --- | --- | --- |
| `mini-harshith.glb.gz` (computers) | 41,794 | 1,136 KB | 227 KB |
| `mini-harshith-lite.glb.gz` (phones, modest computers) | 12,694 | 982 KB | 146 KB |
| `mini-harshith.webp` (motion turned off, or no 3D) | – | 30 KB | |
