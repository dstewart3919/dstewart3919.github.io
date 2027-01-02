# Cabins from the VIG system

`github.com/dstewart3919/vig-system` builds a vehicle interior inside any cabin volume. These two steps put one into a car of the Lab.
The silver supercar was the test; the six tanks, two attack helicopters and three armed boats followed.

    NODE_PATH=... node src/vig/gen.cjs /tmp/vig supercar      # runs the generator headless, saves supercar.glb, its screens and a picture
    python3 src/vig/place.py /tmp/vig                         # takes out the old cabin, fits the new one, writes supercar.js
    node --max-old-space-size=3000 src/reduce/finish.mjs supercar.js

- `cabins.json`: per car the design (vehicle, style, colours, parts) and the **volume**: stations `[t, floor, roof, half width floor / belt / roof]`,
  t 0 = front bulkhead, 1 = rear, in metres with the floor at 0. `place` says where the bulkhead (z) and floor (y) sit in the car.
  Measure it under the car's own canopy: roof = glass height - floor - 2 cm; front bulkhead behind the front wheel wells.
- `gen.cjs` thins each piece (never more than 0.8 mm off): 56,400 -> 35,100 triangles for the supercar.
- `place.py` leaves out what the canopy already does (roof, pillars, windows, visors), hangs the mirror on the `canopy` bone (true mirror glass),
  gives the wheel its own bone `steer`, which follows `hub.FL` (x 2.4) in every clip that steers, cuts the hull back to a clean rim and lays a suede trim
  with a lime line from that rim to under the canopy frame.
- Starts from the car at commit ce92dca (after src/wheels and src/vehicle/supercar_ends.py), so it can be run again.
- For another car: add an entry to `cabins.json` and a function like `supercar()` (which old pieces go, where the hull edge is, names of the bones).
- **No glass across a cabin.** A canopy built as a closed bubble has a glass floor. Under the old flat lid nobody saw it; over a real cabin it lay across the seats
  like a white film. `underside()` takes it out and stops with an error if any glass still lies under other glass. Cabin glass is the coated kind (`ior` 1.25), so
  there is no milky veil when looking in. Always look at the seats and footwell from close up, with the canopy closed.

## Military vehicles (`crew.py`)

    NODE_PATH=... node src/vig/gen.cjs /tmp/vig tank v001_ironwarden ...      # designs and volumes: cabins.json
    python3 src/vig/crew.py /tmp/vig <id> ...  &&  node --max-old-space-size=3000 src/reduce/finish.mjs <id>.js

Starts from the models at commit 260f006. Three programs, chosen by the design's `kind`:

- **tank** (Battle tank, Iron Warden, Ridgeback, Steelhound, both Abrams). `place`: `pivot` (turret axis, z), `ring` (radius), `floor`, `deck` (hull roof heights along z). The turret's skin and all that hangs
  on it go on the new bone `turret.shell` inside `turret`, so old clips play as before; the VIG basket, seats, breech and racks sit on `turret` and turn with it. The hull roof is cut out clean, lined and hinged (`deck`).
  Hatches get real holes. Clip: Crew Compartment.
- **trainer** (both Apaches). `canopy`: lines z, sill height, sill half width, shoulder height, shoulder half width, roof height. The painted canopy is cut off, a framed one with flat coated glass goes on, with doors `door.1`, `door.2`.
  Switches become little blocks (`boxy`): 88,000 -> 11,000 triangles. Clip: Cockpit Doors.
- **boat** (Harbor Guard, River Raider, armoured patrol boat). `room`: half width below / above the ledge (may vary along z), rear, front, ceiling. Old fittings and the deck sheet inside go; `roof` is cut loose and lifts. Clip: Wheelhouse Tour.

Bones hung under another parent (`reparent`) keep their place in the rest pose and in every clip: always use it, never edit `children` by hand.

`src/vehicle/armour.py` repaints the sheet-built hulls: the pictures projected from above ran into streaks on every slope, so those faces take a paint tile from the side they look to (plate seams, bolts, chips, camouflage),
plus bolted armour blocks on the real slopes.
