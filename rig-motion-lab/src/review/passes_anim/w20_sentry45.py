from _propsB_lib import *
m = Prop('w20_sentry45'); m.grip = [0, .3, -.09]
# moving parts: the slide is cut free along its lower line; barrel, magazine and well are new, so nothing shows a hole when they move
m.part('trigger', m.sel(parts=[35]), [0, .349, -.029], 'weapon')
m.slice([0, .3695, 0], Y, m.sel(parts=[4, 23]))
m.part('slide', [a & b for a, b in zip(m.sel(box=[[-.02, .369, -.14], [.02, .41, .1168]]), [~np.isin(l, m.fl) for l in m.L])], [0, .38, -.006], 'weapon', inside=.0004)
m.cyl([0, .378, -.03], [0, .378, .13], .0062, bone='weapon', color=(.12, .12, .125), rough=.3, metal=.9)                    # the barrel stays when the slide goes back
magazine(m, [0, .2425, -.106], 15, (.0125, .098, .03)); m.box([0, .2478, -.1045], [.0195, .007, .036], bev=.002, rot=rotm('x', 15), bone='mag', color=(.03, .03, .035), rough=.8, metal=.1)
m.casing([0, .378, -.012], .0046, .019)
shoot(m, 'Fire', .06, 1.0, 9, slide=.036, back=.018); shoot(m, 'Controlled Pair', [.06, .42], 1.5, 9, slide=.036, back=.018)
magswap(m, 'Reload', 2.6, slide=.036, pose=(-8, -24, -22), release=2.0)
m.play('Press Check', 2.4, {'weapon': m.aim([(0, O), (.5, (-8, -32, -24)), (1.5, (-7, -30, -22)), (2.4, O)], [(0, O), (.5, (0, .03, 0)), (1.6, (0, .03, 0)), (2.4, O)]), 'slide': dict(move=[(.6, O), (.85, (0, 0, -.014)), (1.25, (0, 0, -.014)), (1.32, O, 'in')])}, loop=False, sound='clack', soundAt=1.3)
m.play('Light Search', 4.6, {'weapon': m.aim(add([(0, O), (.5, (3, -10, 0)), (1.5, (6, -40, 0)), (1.9, (5, -38, 0)), (2.9, (1, 14, 0)), (3.3, (1, 12, 0)), (4.6, O)], lambda t: pulse(t, .3, 4.2, .5, .7) * (noise(t, 4.6, .9, 2) * X + noise(t, 4.6, .7, 6) * Z)), [(0, O), (.5, (0, .03, 0)), (3.3, (0, .03, 0)), (4.6, O)])}, loop=False, sound='clack', soundAt=.4, glow=[(0, 1), (.38, 1), (.4, 2), (3.7, 2), (3.75, 1)])
m.done('Fire', 'Controlled Pair', 'Reload', 'Press Check', 'Light Search')
