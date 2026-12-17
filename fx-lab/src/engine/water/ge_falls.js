/* =====================================================================
   Predator Engine · waterfalls (the "waterfall arcs" of the water system), from the Waterfalls demo (dstewart3919/waterfalls). The falls are not drawn by
   hand: they are found in the water simulation. Wherever water runs off a drop steeper than about 50° (a wet cell whose downhill neighbour is more than
   4.5 m lower), the cells are grouped into one fall; its lip, width, flow and the pool it lands in are read from the baked water and the ground.
     curtain  a sheet thrown from the lip on a ballistic arc (pushed clear of the rock face), two layers, the pattern riding the water so streaks
              stretch as it speeds up; white rims and a white plunge; lit by the sun, the cascaded shadows and the sky. Four styles, as in the demo:
              Natural, Anime (flat bands, speed lines, crisp foam), Silky (long exposure), Glow (lit from within).
     spray    splash thrown up and out at the plunge, and drops shed from the lip falling with the sheet (instanced streaks)
     mist     soft puffs rolling out from the plunge and drifting with the wind (soft against the scene's depth)
     rainbow  fine droplets hanging in front of the plunge, each showing only the colour of its angle to the antisolar point: the primary bow at
              40.6–42.4°, a faint reversed secondary at 50–53°, so it appears in the spray where a real one would
   The simulation's own thin film on the cliff (the jagged white triangles) is hidden on the fall cells, through a 256² mask the water shader reads.
   Rebuilt when the water bakes (or every 4 s while it always simulates). Budget: 5 calls (curtain, plunge spray, lip drops, mist, rainbow),
   about 2k triangles per fall for the curtain, up to 4,800 particles; one 256² R8 mask (64 KB). Off: nothing is built or drawn.
   ===================================================================== */
