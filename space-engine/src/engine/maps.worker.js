// Reads a height map away from the page: fetches the picture, unpacks it and puts the two bytes of every height
// together. (maps.js asks)
onmessage = async e => {
  const { url } = e.data;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('could not load ' + url);
    const im = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
      w = im.width,
      h = im.height,
      g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0);
    im.close();
    const px = g.getImageData(0, 0, w, h).data,
      E = new Uint16Array(w * h);
    for (let i = 0; i < E.length; i++) E[i] = px[i * 4] * 256 + px[i * 4 + 1];
    postMessage({ E, w, h }, [E.buffer]);
  } catch (err) {
    postMessage({ failed: String(err) });
  }
};
