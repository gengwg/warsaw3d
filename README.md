# Warsaw in 3D

A 3D model of central Warsaw that runs in the browser. Ride a bike, fly, take the tram over the Vistula or follow a tour, in Polish or English. Built with [Three.js](https://threejs.org), inspired by Roy Tan's [Singapore in 3D](https://sg3d.chazrt.com). Its siblings are [Paris](https://github.com/gengwg/paris3d), [Budapest](https://github.com/gengwg/budapest3d), [Oslo](https://github.com/gengwg/oslo3d), [Geneva](https://github.com/gengwg/geneva3d), [Fremont](https://github.com/gengwg/fremont3d), [Baoding](https://github.com/gengwg/baoding3d) and [Wangdu](https://github.com/gengwg/wangdu3d).

## Run it

There is no build step for the site. Serve the `site` folder and open it:

```sh
python3 -m http.server -d site 8000
```

## Rebuild the map

`site/city.json` is made from the files in `data/`:

```sh
node tools/build-city.mjs
```

To refresh `data/` itself, run the three `.overpassql` queries in it against an Overpass server, save the results as `osm.json`, `bld.json` and `tree.json`, then run `python3 tools/prepare-data.py <folder>`.

## What is real and what is not

Streets, tram tracks, railways, the river, zebra crossings, parking spaces, trees and buildings are at their real positions. Most buildings have their mapped number of storeys, and many landmarks have their mapped 3D shape. The trams follow real tracks and stop at real stops. The ground is flat: the escarpment below the city centre is left out, and bridges are lifted wherever the map marks one. Walls, shop signs, people, traffic and the trees inside the woods are illustrative. Seventeen landmarks are modelled by hand, and their cards say what is estimated.

## Data

- OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright)
