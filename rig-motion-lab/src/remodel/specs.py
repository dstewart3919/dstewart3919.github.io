"""Per-sheet overrides for the remodel pipeline (auto.py settings or core settings), tuned by eye.
levels: thickness levels in the terraced hull; round: thickness bound as a multiple of the local outline radius; organic: rounded bevels;
bore / bore_r: muzzle openings; rotary (False: no gatling ring) / rotary_len: length of a gatling's barrel ring as a fraction of the gun (when auto-detection stops short); width: scales top/front widths; tcen: top view centre row when a part hangs off to one side in the top view."""
REMODEL = {
    '79': dict(rotary_len=0.40),     # Scrap Chain Gun: the ammo box under the barrels hides the barrel band
    '98': dict(rotary=False),        # Hex Pump Launcher: the revolving tubes sit inside a closed shroud, so it stays one tube
}
