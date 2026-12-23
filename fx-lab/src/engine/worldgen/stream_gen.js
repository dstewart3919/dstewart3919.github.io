/* =====================================================================
   Predator Engine · worldgen · the chunk generator for world streaming (worldgen/stream_gen.js). v181.
   One function, GE_STREAM_GEN(d), builds one chunk of a world bigger than one map: its heights, where its trees and bushes stand and where its rocks lie.
   It is self-contained (no engine names inside), so the same source runs on a worker thread (job kind 'streamChunk', core/pe_workers.js) and on the main
   thread (when there are no workers, and for heights asked for before a chunk has loaded): the two give the same numbers bit for bit.
   The lattice: every chunk lies on the centre map's own grid, cell = S / N, global sample gi at x = ((gi + .5) / N - .5) * S. Chunk k along an axis runs
   from sample b(k) = k*N - 1 (k >= 1) or k*N (k <= 0) for N cells (the centre's row of chunks, k = 0, has the centre's N - 1 cells), so neighbouring chunks
   share their border samples and chunk 1 starts on the centre map's last sample. The heights are one continuous function of the global sample (seeded value
   noise in world metres, shaped per world type), so two chunks always agree on their shared border. Near the centre map the function eases from the centre's
   own border heights (passed in as its two outer rows on each side) to the open land over a band, so the centre map and its ring meet without a step.
   Output: H, the heights with a one-sample apron on every side ((nx+3) x (nz+3), world metres, sea level 0), so normals at the border match the neighbour's;
   T, trees and bushes (x, y, z, turn, size 0-1, set 0 conifer / 1 broadleaf / 2 bush, variant pick 0-1); K, rocks (x, y, z, turn, size 0-1, rule index,
   variant 0/1, sink 0-1); min and max height and the ms it took.
   GE_STREAM_GEN.F(d, gi, gj) gives one height on the lattice (the same function), for heights asked for outside the loaded chunks.
   ===================================================================== */
/* one height on the lattice, for a place no loaded chunk covers yet (the same function the chunks are built from) */
GE_STREAM_GEN.F = (d, gi, gj) => GE_STREAM_GEN({ ...d, one: true, gi, gj });
