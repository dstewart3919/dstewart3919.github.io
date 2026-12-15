Parallax texture set: welded_s7_512

albedo.png      Base colour, sRGB
height16.png    16-bit height, white = high, Non-Color
normal_gl.png  Tangent-space normal, OpenGL / Y+ (Blender, Unity, Godot), Non-Color
ao.png          Ambient occlusion, Non-Color
roughness.png   Roughness, Non-Color

Preview settings
  Parallax depth: 0.025 of one tile (try Height Scale 0.025 in Unity HDRP / UE POM node)
  Steps: 8 to 48
  Tile size used in preview: 1.2 m

Blender
  Cycles: Displacement node from height16 with Midlevel 0.5, Material > Displacement = Displacement and Bump, or adaptive subdivision for true geometry.
  EEVEE: plug the normal map into a Normal Map node; use a POM node group for parallax.
Unreal: ParallaxOcclusionMapping material function, Heightmap Texture = height16, Height Ratio = 0.025.
