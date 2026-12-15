"""Per-sheet settings for build_weapons.py, tuned by eye against each sheet (muzzle side where the outline alone is ambiguous)."""
SPECS = {
    '01': dict(glow_hue=185, p=2.2, edge=22, metal=0.3, rough=0.3, flash=(0.3, 0.9, 1.0)),
    '02': dict(muzzle='left', flash=(0.6, 1.0, 0.3)),
    '03': dict(muzzle='left', flash=(1.0, 0.3, 0.25)),
    '04': dict(muzzle='left', metal=0.35, rough=0.25, flash=(1.0, 0.8, 0.4)),
    '05': dict(muzzle='right', flash=(0.9, 0.95, 1.0)),
    '06': dict(muzzle='left', flash=(1.0, 0.35, 0.9)),
    '07': dict(muzzle='right', flash=(1.0, 0.6, 0.2)),
    '08': dict(muzzle='left', flash=(1.0, 0.7, 0.3)),
    '09': dict(muzzle='left', flash=(0.5, 0.9, 1.0), rough=0.2),
    '10': dict(muzzle='right', flash=(0.6, 1.0, 0.4)),
    '11': dict(muzzle='left', flash=(1.0, 0.3, 0.2), metal=0.4),
    '12': dict(muzzle='left', flash=(0.9, 0.95, 1.0), metal=0.4),
    '13': dict(muzzle='left', flash=(0.4, 1.0, 0.95), metal=0.3),
}
