/* =====================================================================
   Predator Engine · rocks · smashed pieces bumping into each other and the player (rocks/piece_contacts.js): GE_PIECE_HIT. v181.
   The pieces of a smashed rock (rocks/ge_rocks.js, smash) are RockGen rigid bodies, each stepped against the ground under it. Here they also meet:
   each other   every piece is a sphere (between its volume-equivalent radius and its farthest point, setting "Smash: piece contact size"); two that overlap are
          pushed apart by their masses and get an impulse with a little bounce and friction. A sleeping piece is solid ground for the others unless
          something hits it hard, then it wakes. A piece resting on another counts as supported, so a pile comes to rest (RockGen's own sleep rules).
          Pairs are found by sorting along x (sweep and prune), so 400 pieces cost a few thousand checks, not 80 000.
   the player   the player's pill is three spheres (as in collision/physics.js). A piece it walks into is kicked by the player's speed and pushed aside; the
          player is pushed back by the share of the piece's mass (Rocks.collideSphere answers with that share): pebbles are kicked away,
          big pieces stop you. Shots bounce off pieces as off rocks.
   Setting Rocks: "Smash: pieces collide" (on). Off gives the old behaviour: pieces meet the ground only.
   ===================================================================== */
Object.assign(GameEngine.schema.Rocks, { rockPieceHit: { v: true, label: 'Smash: pieces collide with each other and the player (off: the ground only)' },
  rockPieceSize: [.45, 0, 1, .01, 'Smash: piece contact size (0 = by volume, 1 = farthest point)'], rockPlayerMass: [80, 10, 400, 1, 'Smash: the player\u2019s mass against pieces (kg)'] });
