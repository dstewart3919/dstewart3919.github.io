// Camera bookmarks for testing: fixed, named views of any world, so the same shot can be taken before and after a
// change. Strike view: over (straight above a place), close, wide, rim (the place on the edge of the disc), far
// (the opposite side), pole. Use: __ef.view('rim', 20, -100).
const RAD = Math.PI / 180;

export const VIEWS = {
  over: [0, 0, 2.8],
  close: [0, 0, 1.45],
  near: [0, 0, 1.9],
  wide: [0, 0, 6],
  rim: [72, 0, 2.6],
  side: [40, 12, 2.4],
  far: [180, 0, 2.8],
  pole: [0, 80, 3],
};

export function makeBookmarks(here) {
  return function view(name, lat = 0, lon = 0) {
    const v = VIEWS[name] || VIEWS.over,
      o = here().end.orbit,
      R = 6371;
    o.yaw = (lon + v[0]) * RAD;
    o.pitch = Math.max(-1.45, Math.min(1.45, (name === 'far' ? -lat : lat + v[1]) * RAD));
    o.dist = R * v[2];
    return name;
  };
}
