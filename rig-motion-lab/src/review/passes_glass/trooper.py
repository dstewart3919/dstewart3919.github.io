"""Trooper: coated goggle glass, a helmet lamp, a status light and screen on the radio and the back unit. Nothing else glows."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _heroes_kit import *
m = Model('trooper', base=GLASSBASE); K = (.012, .013, .015)
m.reassign(m.sel(parts=[116]), m.glassmat('tank.optic', name='Goggle glass', coat=[.03, .15, .20], rough=.04))
m.lens([.112, 1.755, .052], [0, 0, 1], .0085, bone='head', light=((1, .86, .62), 2.5), color=K, segs=20)
m.lens([-.112, 1.755, .052], [0, 0, 1], .0075, bone='head', coat=[.05, .3, .14], color=K, segs=20)
m.window([.15, 1.462, .1702], [.034, .018], [0, 0, 1], bone='spine3', light=((.35, 1, .45), .7), color=K, frame=.16)
m.box([.163, 1.489, .171], (.006, .006, .004), mat=m.lightmat((1, .12, .05), 2, dict(mode='blink', rate=.6)), color=W, wear=0, bone='spine3')
m.window([0, 1.455, -.1925], [.082, .040], [0, 0, -1], bone='spine3', light=((.35, 1, .45), .6), color=K, frame=.12)
m.box([-.045, 1.417, -.1925], (.007, .007, .004), mat=m.lightmat((.35, 1, .45), 2, dict(mode='breathe', rate=.4, amt=.6)), color=W, wear=0, bone='spine3')
m.box([-.052, 1.827, -.090], (.012, .004, .012), mat=m.lightmat((.35, 1, .45), 1.8, dict(mode='strobe', rate=.8)), color=W, wear=0, bone='head')
m.save()
