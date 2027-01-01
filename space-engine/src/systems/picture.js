/* The passes that make the finished picture (picture/post.js), and the last picture melting into the next when the view
   changes (map/zoom.js). */
import { PESystem, Predator } from '../engine/predator.js';
import { Post } from '../picture/post.js';
import { Budget } from '../engine/budget.js';
import { play } from '../game/play.js';

class SpacePictureSystem extends PESystem {
  static key = 'spacePicture';
  static needs = ['spaceView', 'spaceLight'];
  constructor() {
    super('spacePicture', { label: 'Picture', file: 'systems/picture.js', groups: ['air', 'pace'] });
  }
  init(R) {
    this.R = R;
    R.core.pass({
      sys: 'spacePicture',
      label: 'world, ship, air, clouds, glow, last pass',
      run: X => Post.render(X.world, X.front, X.camera, X.fx, X.here),
      at: 10,
    });
    R.core.pass({ sys: 'spacePicture', label: 'one view melts into the next', run: X => X.after(), at: 90 });
  }
  line() {
    return `${Post.w} x ${Post.h}, at ${(play.scale * 100).toFixed(0)}% of full size; ${Budget.line()}`;
  }
}

Predator.auto(SpacePictureSystem, 'SpacePicture');
