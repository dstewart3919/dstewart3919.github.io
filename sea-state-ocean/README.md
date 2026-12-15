# Sea state ocean

A real-time 3D ocean in a single WebGL2 page. FFT waves follow a Beaufort sea-state slider from flat calm to hurricane force, with whitecap foam, wind-blown spray, sea stacks and a floating buoy. Waves that hit the rocks hard throw up splashes. You can drive a patrol boat across it and watch its wake spread behind you; the hull throws sheets of water when it slams into a wave or strikes a rock. An **Anime** switch redraws the same sea as a cel-shaded cartoon, and a **Parallax** switch draws the water with fewer triangles and puts the small waves back as per-pixel relief. You can also dive under the surface, or sit half-submerged and watch the refracting waterline band where the lens cuts the water. It follows the recipe of NVIDIA's WaveWorks sea-state demo.

## Run it

Open `index.html` in any browser with WebGL2 (Chrome, Edge, Firefox, Safari 15+). Keep `boat.js` next to it; that file holds the boat model, which also needs `DecompressionStream` (Safari 16.4+, Firefox 113+). There's no build step and no dependencies. It also works when served from GitHub Pages or any static host.

## Controls

**Boat** view (the default once the boat has loaded):

| Input | Action |
| --- | --- |
| W / S or ↑ / ↓ | Throttle ahead / astern |
| A / D or ← / → | Steer the jets |
| Shift | Boost |
| Space | Brake |
| Drag | Orbit the camera (it swings back behind the boat after a couple of seconds) |
| Mouse wheel | Camera distance |
| Stick, **Boost**, **Brake** (phone) | Drive with the left thumb, boost or brake with the right |

Drag upward and the camera sinks smoothly through the surface, past the waterline lens, so you can watch the boat from below.

**Above**, **Waterline** and **Underwater** views:

| Input | Action |
| --- | --- |
| Drag | Look around |
| WASD / arrow keys | Move (Shift for faster) |
| Q / E (or Space) | Down / up |
| Mouse wheel | Camera height |
| Two-finger drag (phone) | Move |

**Above** floats like a boat, **Waterline** half-submerges the lens and **Underwater** dives. The panel also has sliders for sea state (Force 0–12), sun height, camera height and wind direction, a spray toggle, an **Anime** toggle, a **Parallax** toggle and a quality menu (Auto / Low / Medium / High / Ultra). Open the page with `?anime` or `?parallax` (for example `index.html?parallax`) to start in that mode. Both are off by default, and the two can be combined. The top right shows boat speed in knots and throttle.

## How it works

- **Waves:** three FFT cascades (500 m, 68 m, 9.4 m tiles). Each uses dual JONSWAP spectra (wind sea + swell) with Donelan-Banner spreading, and wind speed comes from the Beaufort force (U10 = 0.836·B^1.5). A Stockham inverse FFT runs in fragment shaders, with 8 real fields packed into 4 complex ones. The two large cascades are rescaled so the realised wave height matches the spectrum.
- **Foam:** grows where crests fold (Jacobian below threshold), then decays. Thresholds are normalised per cascade and set per Beaufort force. It's drawn with a lacy cellular pattern and contact foam around rocks and the buoy.
- **Surface:** a CDLOD quadtree mesh with geomorphing. GGX sun glitter gets rougher with distance, and crests show subsurface scattering.
- **Reflection and refraction (screen space):**
  - The rocks, the boat and the buoy are mirrored in the waves. Each pixel's reflected ray is marched against the depth of the scene behind the water, then a binary search pins the hit. The sky reflection fills in where the ray finds nothing.
  - The steps along each ray are shifted by a random offset per pixel and per frame. That turns the banding a fixed step pattern would leave into fine noise, which the moving waves hide.
  - Rougher water blurs the reflection, read from a half-resolution, mip-mapped copy of the scene. The traced colour has its own haze removed first, so distant rocks aren't hazed twice.
  - What's under the surface is seen along Snell's refracted direction, aimed twice through the depth buffer. Shallow sand barely shifts, while deep rock bends and appears raised, as it does through real water.
  - Light from below is absorbed along that refracted path, so shallows read turquoise and deep water keeps its own colour. Deeper and rougher water also blurs what's below, and on High and Ultra red, green and blue bend by slightly different amounts (dispersion).
- **Boat:** the patrol boat from [Rig & Motion Lab](https://dstewart3919.github.io/rig-motion-lab/), loaded from its compressed glTF with the same materials: tri-planar gelcoat, the photo-textured deck, carbon, chrome and tinted glass. The jet nozzles are skinned bones that swing as you steer. The hull floats on cell buoyancy from [roll-pit](https://github.com/dstewart3919/roll-pit): 28 columns are ray-cast through the hull mesh at load. Each one feels the real wave height under it, read back from the GPU, plus damping. On top of that sit hull drag, planing lift that raises the bow as speed builds, jet thrust that only bites while the stern is wet, and a planing-hull roll moment that leans the boat into turns. It bounces off rocks and the buoy, and it rights itself if it capsizes. The touch stick and hold buttons follow roll-pit's controls.
- **Wake:** an iWave height field (Tessendorf) on a grid that follows the boat and scrolls by whole cells, so the wake stays put in the world. The hull pushes into it as a moving pressure patch shaped from the hull's own outline. The convolution kernel is built for deep-water dispersion down to a few cells and stays stable once truncated, so a feathered V spreads behind the boat. Foam comes only from water the boat actually works: jet wash that scales with thrust and speed, the bow wave along the hull, hard slams, and wake crests tall or steep enough to break. An idling or drifting hull leaves the sea clean. Thick white water collapses within a few metres and leaves a thin, lacy trail that fades over several seconds. Bow and jet spray are GPU particles. The ocean mesh, its normals, the foam, the waterline lens and the boat's wet line all read the wake, and the ocean is clipped inside the hull so the deck stays dry.
- **Seabed:** the stacks stand on a sandy shelf 12 to 19 m down, shallow enough for sunlight to reach the bed and for the bed to be seen from just under the surface. A few hundred metres out it drops away to a 50 m basin. The camera rests on the bed instead of passing through it.
- **Caustics on the bed and rocks:**
  - Each frame the wave simulation also writes the second derivatives of the surface (its curvature) for the 68 m and 9.4 m wave layers, with mip maps.
  - A ray entering the water lands to one side of where it was heading, by an amount that grows with the surface's slope and with depth. Light through a patch of surface is therefore squeezed or spread by the determinant of 1 + s·(curvature), where s grows with depth. Bright lines form where that determinant nears zero.
  - Only waves long enough to still be focusing at a given depth draw the pattern; shorter ones have already crossed over and spread into an even glow. The cut-off wavelength grows in proportion to depth, and the mip levels do that filtering. So the cells are hand-sized in the shallows and metres across on the deeper bed, as in real water.
  - Each lit point steps back along the bent ray to the patch of surface its light came through, which pinches the lines into a web. Red, green and blue focus at slightly different depths, which leaves faint colour fringes. Scattering softens the pattern with depth.
  - The pattern is also visible from above, through the refracting surface.
- **Spray:** GPU particles that launch where crests break and drift with the wind.
- **Splashes (hard contact):** a third kind of particle in the same pool as the spray, heavier and whiter, that falls back instead of drifting.
  - **Rocks and the buoy:** each frame the particle shader tries random points on every rock's waterline. It takes the water's velocity there from the wave displacement now and one frame ago, and measures how fast the water is driving into the rock face, plus half of any upward surge. Above 0.9 m/s that counts as a hard hit and launches a splash, higher the harder the hit. So splashes come with the crests, on the side the sea is running against, and there are none in a slight sea (significant wave height under about 0.7 m). The whole test runs on the GPU.
  - **Boat:** when the hull comes down hard on a wave, it throws a sheet to each side of the bow and a plume ahead. Hitting a rock or the buoy at speed throws a burst from the point of contact.
  - Rocks out of view get a fifth of the attempts, and rocks more than 380 m away get none.
- **Anime mode:** the same simulation, drawn differently. The switch fades between the two looks in under half a second.
  - **Water:** three flat blue bands picked by wave height and facing, a banded reflection near the horizon only, hard-edged sun glints, and thin pale cell lines that drift over the surface in patches.
  - **Foam:** a white core inside a pale rim, drawn only where foam really covers the water. In a heavy sea, where foam would cover nearly everything, it breaks into large drifting rafts so the blue still shows.
  - **Everything else:** rocks, seabed, buoy and boat are lit in two tones and their colours snapped to a few brightness steps. Clouds get hard edges and flat shading. Spray and splashes become small flat white drops, and only about a third of the wind mist is kept.
  - **Outlines:** the final pass draws ink lines where the depth of the scene bends sharply (a second difference of the depth buffer). They fade with distance, are held back under water, and are lighter when the image is rendered at low resolution, where they would look heavy. Colour saturation is raised a little.
- **Parallax water (the Parallax switch, off by default):** the technique from [Parallax Texture Generator](https://dstewart3919.github.io/parallax-texture-generator/) and [Parallax Environmental Prints](https://dstewart3919.github.io/parallax-environmental-prints/), applied to the sea with the wave mesh as the base surface.
  - **Fewer triangles:** each mesh patch has two fewer cells along its side. That's 44% fewer triangles on Low and Medium, 31% on High and 23% on Ultra.
  - **Relief:** the waves too short for that mesh to carry are put back per pixel. The relief is the wave height at the finest detail the pixel can show, minus the same waves at the detail the mesh was built from. The view ray is followed through it, and the water is shaded where the ray lands instead of at the point on the mesh. Near wavelets then hide the troughs behind them and slide against each other as the camera moves.
  - **Two versions:** High and Ultra march the ray in even steps from the top of the relief's range to the bottom (up to 8 or 14 steps) and place the crossing between the last two samples, as the two parallax apps do. Low and Medium take two looks: the relief at the mesh point, then at the point that height moves the ray to, and solve for the crossing from the two. Water relief is shallow and smooth, so two looks land close to the march at about a third of the cost.
  - **Where it runs:** the relief's height range comes from the wave spectrum, so each pixel knows how far the relief could move the image. Under about one pixel, which is nearly everywhere past a few tens of metres, nothing is done. It applies to the surface seen from above only.
  - **What to expect:** the picture is very close to the normal water (about 1 part in 255 different on average in test views), with no added shimmer. Sea waves are low for their length, so their relief is far subtler than a boot print in mud. In a software renderer the mode costs about the same as the normal water; it is an option to compare, not a speed-up.
- **Underwater:** Snell's window, with the hull and rocks above the surface traced through it. Outside the window, the underside of the surface is a mirror (total internal reflection) that shows the seabed, rocks and hull, dimmed by the water along the way. Also half-resolution light shafts, and drifting particles and bubbles when you dive. The **Underwater** view looks slightly down, so the lit bed is in frame.
- **Waterline:** a virtual lens plane sits 0.9 m ahead of the camera. A per-pixel above/below mask drives a meniscus band that refracts and magnifies the image, adds a slight colour split, and leaves droplets on the lens after you surface.
- **Post:** bloom, ACES tonemapping, auto exposure from an async GPU readback, and dynamic resolution when frames run slow.

## Performance

The same page runs on phones and high-end PCs. Phones get cheaper versions of the same techniques, not a different look, and the quality menu still lets any device pick any level.

- **FFT:** mixed-radix Stockham passes (radix 4, plus one radix-2 pass when needed). That's 8 passes per frame instead of 14–16.
- **Fewer WebGL calls:** a state cache skips program, VAO and texture binds that are already in place, and uniforms whose values haven't changed. Sampler units are set once at link time, and the textures most shaders read each frame (wave maps, caustics, sky) sit on the same unit in every program. A frame went from about 850 calls to about 410, which matters most on phones, where each call costs real CPU time.
- **Fewer full-screen passes:** atmospheric haze is applied by each surface shader to its own pixels. The composite pass now runs only when the camera is at or under the water, instead of every frame. The sky is drawn after the scenery on the far plane, so its clouds are only computed where they're visible.
- **Render targets:**
  - Full-screen passes that redraw their whole target clear it first on GPUs that render in tiles (phones, Apple silicon). A tile GPU would otherwise read the old pixels back from memory; a clear costs it nothing.
  - `invalidateFramebuffer` is the hint made for this, but it isn't used anywhere. Safari 18 has a bug that throws away what a pass drew after it ([WebKit bug 280799](https://bugs.webkit.org/show_bug.cgi?id=280799)), and the sea came out flat on iPhones while the wave simulation used that hint.
  - The refraction copy and the bloom chain use packed `R11F_G11F_B10F` floats, which is half the traffic of RGBA16F. The scene and composite keep RGBA16F for clean gradients.
- **Detail where it can be seen:**
  - The ocean skips its refraction lookups where the water underneath is too deep to see through, and the seabed isn't shaded where the ocean won't sample it.
  - Ocean tiles are drawn near to far, so water hidden behind nearer waves is rejected before it's shaded.
  - A mesh node that's partly on screen is drawn as four quarter patches. Each quarter is tested against the view by itself, so the ones that fall wholly outside it (9 to 20% of all patches in test views) never reach the vertex shader.
  - Scenery that's off screen isn't drawn: each rock, the buoy and the boat are tested against the view, and the seabed is split into 40 chunks that are tested one by one.
  - The boat is drawn before the other scenery, since it's nearest and hides what's behind it. The seabed is drawn before the rocks, because it hides the buried lower half of every rock.
  - Seen from above, sand deeper than about 25 m gets its average colour instead of noise, because the water hides it.
  - Rocks and sand only look up the wave height near the surface, or where the sand is shallow.
  - Rock bump noise fades out past 90–170 m.
  - The finest foam layers fade to their average with distance, where they would only shimmer, and aren't computed past that.
  - The boat's waterline is computed per vertex instead of per pixel.
- **Wake:** low and medium step it at 30 Hz. The 13 × 13 kernel is a uniform array. It used to be a texture fetched once for every tap of every texel, which doubled the pass's texture reads; the pass is about 30% faster in a software renderer.
- **Reflection trace:**
  - A tiny pass records, for each 8-pixel column of the screen, the band of screen height where anything stands above the water. Water whose column holds nothing (open sea) skips the trace outright, and every other ray is marched only across that band.
  - The trace also skips pixels where the reflection is too faint to matter (looking down at the water, or under foam), and never steps finer than 3 pixels.
  - Steps per ray follow the quality level: 8 on Low, 10 on Medium, 18 on High, 26 on Ultra. Dispersion runs on High and Ultra only.
- **Spray:** the particle simulation and draw switch off a few seconds after the last spray, when the sea is calm and the boat idle. Droplets right at the lens, which would cover much of the screen as faint blobs, fade out.
- **Texture filtering:** anisotropic filtering of the wave maps follows the quality level: 2× on Low, 4× on Medium, 8× on High, 16× on Ultra.
- **Upscaling:** when the image is rendered below display resolution (phones, or dynamic resolution kicking in), the final pass applies contrast-adaptive sharpening, AMD CAS-style.
- **Start-up:** all shader programs are handed to the driver before any of them is checked, shaders shared by several programs are compiled once, and `KHR_parallel_shader_compile` is requested so a driver that supports it can build them side by side.
- **CPU:**
  - The GPU readback buffer avoids Chrome's unused shadow copy, so there are no per-frame copies or warnings.
  - There's no forced mid-frame flush.
- **Wave self-check:**
  - Every readback from the GPU also carries the rms height of the wave layers as the GPU actually produced them. The spectrum is scaled so the two large layers have an rms of a quarter of the significant wave height.
  - If they stay far below that for about a second, the simulation isn't working on that GPU. It's then rebuilt on a more conservative path instead of being left as a flat sea: first the plain radix-2 FFT with no tile clears, then the other float format (half floats instead of full, or the reverse).
  - The frame-rate readout shows "safe wave sim 1" or "2" while a fallback is active, and "wave sim failed on this GPU" if neither brings the waves back.
- **Checking a change for exact pixels:** `?test&syncrb&nosplash` makes two builds comparable pixel for pixel. `syncrb` reads the GPU readback at once instead of a frame or two later (which otherwise makes the boat's motion differ between runs), and `nosplash` turns the splashes off. The culling, draw-order, start-up, patch-culling and wake-kernel changes above were each checked this way against the build before them: no pixel differed in the test views (twelve for the last two: six at a phone profile, six at desktop). Two runs of the same build can differ by one level in a few pixels in the first seconds, because auto exposure starts slightly differently from run to run; holding exposure fixed (`set({exposure: 0.45})` in the test API) removes that.
- **Profiler:** open the page with `?prof`, for example `index.html?prof`, to see the GPU time of each pass on the device itself. It synchronises after every pass, so frames run slower while it's on; use the numbers to compare passes.

## Tuning

These constants are in `index.html`:

- `KF`: whitecap amount per Beaufort force.
- `LC`: cascade tile sizes.
- `QUAL`: FFT size, mesh density, spray count, light-shaft steps, max pixel ratio, and wake grid size (`wakeN`), cell size (`wakeDx`), kernel radius (`wakeP`) and step rate (`wakeHz`) per quality level.
- `BOAT`: jet thrust (`Tmax`), drag (`cFwd`, `cLat`), planing lift (`cLift`, `liftX`) and yaw damping (`cYaw`).
- `tint` / `sigma` in `computeLight()`: underwater colour and clarity.
- `LENS` / `uBand`: size of the waterline region and width of the meniscus band.
