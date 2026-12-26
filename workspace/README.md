# The room

The studio on the home page: Harshith's desk, shelves, frames and the long wall where the projects hang, from the last sun
to lamplight. The scripts here build it in Blender, work out its light and write the files that the website draws.

| File | What it does |
| --- | --- |
| `room.py` | Where everything stands, the lamps and the sun. Has a quick preview |
| `things.py` | Desk, chair, shelf, monitors, books, frames and all other objects |
| `kit.py` | The shapes and materials they are made of |
| `shared.py` | Puts the pictures of all small things into one, and draws the leaves |
| `town.py` | The town across the water, once with the last light and once at night |
| `bake.py` | Works out the light, in five groups: sun, sky, desk lamp, room lamps, and the lamps on the projects wall |
| `write.py`, `pack.mjs` | Write the model and its pictures for the web |
| `make.py` | Runs all of it, one step after the other |

The five groups are stored apart and mixed on the visitor's screen. That is how one evening can pass while the page is
scrolled, and how the wall takes the colour of each project. The website's part of this is in `Frontend/src/workspace`:
`light.ts` mixes the light, `room.ts` sets the room up, `displays.ts` and `papers.ts` draw what the monitors and frames show
from the site's own content. No text on them is part of the model.

## Rebuilding

Needs [Blender](https://www.blender.org/download/) 5.3, Python 3.11 with numpy, scipy and pillow, Node 22 or newer, and the
models and materials below from Poly Haven, each in a folder with its own name inside one assets folder.

A quick look at the room, without the stored light:

```powershell
blender -b --factory-startup -P room.py -- look <assets> <out> - home,about 24
```

Everything, at the quality that is on the site. It takes about an hour and a half on a laptop:

```powershell
npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
```

```powershell
python make.py <blender.exe> <assets> <work folder> 2048 72
```

Places and sizes in `room.py` are the same as in `Frontend/src/workspace/plan.ts`. Change them in both.

## Where the models and materials come from

All from [Poly Haven](https://polyhaven.com/license), CC0:
[desk lamp](https://polyhaven.com/a/desk_lamp_arm_01), [lounge chair](https://polyhaven.com/a/mid_century_lounge_chair),
[potted plant](https://polyhaven.com/a/potted_plant_04), [stationery](https://polyhaven.com/a/stationery_supplies),
[notepads](https://polyhaven.com/a/office_notepads), [parquet](https://polyhaven.com/a/herringbone_parquet),
[walnut](https://polyhaven.com/a/walnut_veneer), [wall](https://polyhaven.com/a/beige_wall_001) and
[rug](https://polyhaven.com/a/curly_teddy_natural). Everything else is modelled by `things.py`.
