/* =====================================================================
   Predator Engine · water system · the patrol boat (sea_boat.js): class SeaBoat, a system that keeps its own state (Boat). Ported from sea-state-ocean.
   The patrol boat from the Rig & Motion Lab (cv/boats/patrol.js, the same packed glTF format as the cars), drawn with its own materials: the photo-textured deck,
   tri-planar gelcoat and carbon, rubber, chrome, tinted glass, glowing hardware. Its two jet nozzles are skinned bones that swing as it steers.
     Float    cell buoyancy (from roll-pit): 28 columns are ray-cast through the hull mesh at load. Each feels the sea's real height under it (GameEngine.waterAt, so it
              works on both sea models), with damping. On top: hull drag, planing lift that raises the bow as speed builds, jet thrust that only bites while the stern is
              wet, a planing-hull roll moment that leans it into turns. It rights itself if it capsizes.
     Hits     it bounces off the sea stacks and the buoys, and it grounds on the land and the sea bed in the shallows (a spring under each column the ground reaches).
     Drive    camera mode "Boat": W / S or the arrows throttle, A / D steer the jets, Shift boosts, Space brakes; on a phone a stick, Boost and Brake.
     Camera   a chase camera that swings back behind the boat; drag to orbit, pinch or wheel for distance. Looking down it rides at least 1.1 m above the waves; drag
              upward and that floor lets go, so it sinks through the surface (and the waterline lens) to watch the hull from below.
     Boat.update(engine,dt,P) · Boat.draw(engine,P,U,depth,cascade) · Boat.drive{x,y,boost,brake} · GE.boat() / GE.boat({throttle,steer,boost,brake,reset})
   Not here yet (next stages of the port): the wake and its foam (sea_wake.js), spray and splashes (sea_spray.js), the water clipped inside the hull.
   Budget: 7 draws (about 57,000 triangles) while the boat is in view, 2 more in each near shadow cascade; the physics is a few hundred multiplications a frame.
   ===================================================================== */
