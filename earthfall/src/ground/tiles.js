// Live map streaming with NASA-AMMOS 3DTilesRendererJS (https://github.com/NASA-AMMOS/3DTilesRendererJS).
// It needs the open internet, so it only works where the page is allowed to fetch from other sites
// (for example GitHub Pages). On a claude.ai artifact the probe below fails and the built-in Earth stays.
//   - no key: real elevation (AWS Terrarium tiles) draped with satellite imagery or OpenStreetMap roads
//   - Google Maps key: Google Photorealistic 3D Tiles, the same data Google Earth shows
import * as THREE from 'three';
import { R, V3, eye, clamp } from '../engine/world.js';
import { EARTH } from '../worlds/worlds.js';

const Earth = EARTH.ground;

const CDN = 'https://cdn.jsdelivr.net/npm/3d-tiles-renderer@0.5.5/build/';
const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

export const LAYERS = {
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    credit: 'Imagery © Esri, Maxar, Earthstar Geographics',
    levels: 18,
  },
  roads: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', credit: '© OpenStreetMap contributors', levels: 19 },
};

const WGS_A = 6378.137,
  WGS_B = 6356.752;

export const Tiles = {
  tiles: null,
  on: false,
  credit: '',
  status: '',
  /** can this page reach the tile servers at all? */
  async probe() {
    try {
      const r = await fetch(TERRARIUM.replace('{z}/{x}/{y}', '0/0/0'), { mode: 'cors' });
      return r.ok;
    } catch (e) {
      return false;
    }
  },
  async start({ scene, camera, renderer, googleKey, cesiumToken, layer = 'satellite' }) {
    this.stop(scene);
    const [{ TilesRenderer }, P] = await Promise.all([import(CDN + 'index.js'), import(CDN + 'index.plugins.js')]);
    if (!this.quiet) {
      // the slight squash below makes the library warn every frame; drop just that message
      this.quiet = true;
      const warn = console.warn;
      console.warn = (...a) => {
        if (!String(a[0]).includes('Non uniform scale')) warn.apply(console, a);
      };
    }
    const tiles = new TilesRenderer();
    if (googleKey) {
      tiles.registerPlugin(new P.GoogleCloudAuthPlugin({ apiToken: googleKey, autoRefreshToken: true }));
      this.credit = 'Google Photorealistic 3D Tiles';
    } else if (cesiumToken) {
      // the same Google 3D data, served through the player's Cesium ion account (asset 2275207)
      tiles.registerPlugin(new P.CesiumIonAuthPlugin({ apiToken: cesiumToken, assetId: '2275207', autoRefreshToken: true }));
      this.credit = 'Google Photorealistic 3D Tiles via Cesium ion';
    } else {
      const L = LAYERS[layer] || LAYERS.satellite;
      this.terrain = new P.TerrariumMeshPlugin({
        url: TERRARIUM,
        maxZoom: 15,
        overlay: new P.XYZTilesOverlay({ url: L.url, levels: L.levels }),
        applyOverlayTexture: true,
      });
      tiles.registerPlugin(this.terrain);
      this.credit = L.credit + ' · Elevation: Mapzen/AWS Terrain Tiles';
    }
    if (P.TilesFadePlugin) tiles.registerPlugin(new P.TilesFadePlugin());
    if (P.UpdateOnChangePlugin) tiles.registerPlugin(new P.UpdateOnChangePlugin());
    tiles.setCamera(camera);
    tiles.setResolutionFromRenderer(camera, renderer);
    // tiles are in metres on the WGS84 ellipsoid; squash that onto this game's sphere, in km
    tiles.group.scale.set(R / WGS_A / 1000, R / WGS_A / 1000, R / WGS_B / 1000);
    scene.add(tiles.group);
    this.tiles = tiles;
    this.on = true;
    this.camera = camera;
    this.renderer = renderer;
    this.ray = new THREE.Raycaster();
    this.ray.firstHitOnly = true;
    Earth.group.visible = false;
    Earth.setSurface(dir => this.surface(dir));
  },
  /** ground height in km above the game sphere along a direction, from the streamed data */
  surface(dir) {
    if (this.terrain) {
      const h = this.terrain.sampleCartographicElevation(Math.asin(clamp(dir.z, -1, 1)), Math.atan2(dir.y, dir.x));
      return h == null ? 0 : h / 1000;
    }
    const o = _o
      .copy(dir)
      .multiplyScalar(R + 12)
      .sub(eye);
    this.ray.set(o, _d.copy(dir).negate());
    this.ray.far = 14;
    const hit = this.ray.intersectObject(this.tiles.group, true)[0];
    return hit ? 12 - hit.distance : 0;
  },
  update() {
    if (!this.on) return;
    Earth.group.visible = false;
    this.tiles.group.position.copy(eye).negate();
    this.tiles.group.updateMatrixWorld(true);
    this.tiles.setResolutionFromRenderer(this.camera, this.renderer);
    this.camera.updateMatrixWorld();
    this.tiles.update();
  },
  stop(scene) {
    if (!this.tiles) return;
    scene.remove(this.tiles.group);
    this.tiles.dispose();
    this.tiles = null;
    this.terrain = null;
    this.on = false;
    Earth.group.visible = true;
    Earth.setSurface(null);
  },
};

const _o = new V3(),
  _d = new V3();
