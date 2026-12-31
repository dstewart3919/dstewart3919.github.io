/* What is going on right now that more than one part of the game changes. Anything only one part changes stays in that
   part; the state of the worlds and the ship is in engine/world.js (state) and ship/ship.js. */
export const play = {
  resized: false, // the picture's size is to change at the start of the next frame
  swap: null, // something to change between two frames, under a fading copy of the last one
  dive: null, // strike view, coming in from the star map
  aim: null, // the world that strike view looks at (stage.js starts it at the Earth)
  weapon: 'asteroid', // what is chosen in strike view
  tookDt: 1 / 60, // length of the last step, seconds
  failed: null, // a mistake that was already reported
  Sharp: null, // the detailed maps under the ship (ground/sharp.js), once they are wanted
  scale: 1, // share of full resolution the picture is drawn at (draw.js: pace)
  milky: null, // the Milky Way picture, once it is in
};
