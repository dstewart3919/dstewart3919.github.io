"""Per-sheet overrides for the remodel pipeline (auto.py settings or core settings), tuned by eye.
levels: thickness levels in the terraced hull; round: thickness bound as a multiple of the local outline radius; organic: rounded bevels;
bore / bore_r: muzzle openings; rotary (False: no gatling ring) / rotary_len: length of a gatling's barrel ring as a fraction of the gun (when auto-detection stops short); width: scales top/front widths; tube_lo / tube_hi / tube_round / tube_min / tube_tol / tube_oval / tube_segs / tubes=False: lathed round sections (auto.tubes); tcen: top view centre row when a part hangs off to one side in the top view."""
REMODEL = {
    '19': dict(muzzle='right', tube_rear_bore=0.75, tube_to_end=True),   # Hammerfall: recoilless launcher, the bell is the open rear venturi, the muzzle is the ringed right end
    '22': dict(tube_lo=0.6, tube_oval=0.6, tube_tol=2.0, tube_segs=40, sliver=21),   # Rivet Gun: an oval tube body (taller than wide), in budget
    '26': dict(tube_lo=0.6, tube_oval=0.6),   # Warden Revolver: round-topped barrel over a full underlug, lathed as an oval
    '27': dict(tube_tol=2.0, tube_segs=40),   # Plasma Rifle PX: long ribbed tube, keep the ring count in budget
    '79': dict(rotary_len=0.40),     # Scrap Chain Gun: the ammo box under the barrels hides the barrel band
    '98': dict(rotary=False),        # Hex Pump Launcher: the revolving tubes sit inside a closed shroud, so it stays one tube
    '94': dict(glow_warm=True),   # Pyre Flamethrower: orange pilot light (warm glow is opt-in since f726a27)
}
