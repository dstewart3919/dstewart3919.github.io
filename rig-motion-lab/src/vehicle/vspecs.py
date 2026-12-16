"""Per-category and per-sheet settings for vbuild.py. Keys: length (m), front_left (side view nose at the left), tris (budget), tubes,
tube_max (share of height/width a tube may be), tube_min (share of length), wheels (rubber slot for dark low faces), glass, glow, glow_hue, glow_sat,
glow_val, glow_max_blob, hull_views, mirror, tol (silhouette dilation px), n_len (voxels along the length), relief, rough, metal, bare_tubes."""
LENGTH = {'tanks': 9.5, 'cars': 4.7, 'jets': 18.0, 'space-fighters': 14.0, 'boats': 10.0, 'warships': 60.0, 'capital-ships': 80.0}
VSPEC = {
    'v016': dict(side_top_cut=0.62),     # open gull-wing door sticks up above the roof in the side view
    '_tanks': dict(tris=36000, wheels=True, wheel_kind='road', wheel_r=(0.07, 0.16), wheel_lift=0.2, wheel_same=True, wheel_w=0.07, wheel_out=0.99, arch=False, bare_tubes=True, glass=False, rough=0.6, metal=0.2),
    '_cars': dict(blend=True, blend_pow=6.0, tris=30000, wheels=True, wheel_r=(0.16, 0.36), wheel_count=2, wheel_w=0.2, tubes=False, metal=0.35, rough=0.4),
    '_jets': dict(seg2=True, blend=True, blend_all=True, blend_pow=6.0, fus_hmax=1.0, nose_round=0.06, span_reg=True, largest_only=True, fill_holes=False, grabcut=True, shadow_lim=0.4, shadow_soft=True, tris=30000, tubes=True, tube_max=0.12, metal=0.3, rough=0.45),
    '_space-fighters': dict(seg2=True, blend=True, blend_all=True, blend_pow=6.0, fus_hmax=1.0, nose_round=0.06, span_reg=True, largest_only=True, fill_holes=False, grabcut=True, shadow_lim=0.4, shadow_soft=True, tris=30000, tubes=True, tube_max=0.12, metal=0.3, rough=0.45),
    '_boats': dict(blend=True, blend_all=True, blend_pow=12.0, shadow_crop=False, tris=30000, tubes=False, metal=0.15, rough=0.45),
    'v061': dict(length=7.5, crown_max=0.12, stern_cut=0.08), 'v062': dict(length=12.0), 'v063': dict(length=18.0), 'v064': dict(length=35.0), 'v065': dict(length=18.0), 'v067': dict(length=9.0), 'v068': dict(length=10.0), 'v069': dict(length=6.0), 'v071': dict(length=20.0), 'v072': dict(length=22.0),
    'v045': dict(plan_rot=True), 'v033': dict(tmpl='tmpl_wing', plan_rot=True, plan_pad=True, metal=0.0, rough=0.85, blend_erode=17, parallax_depth=0.0006), 'v058': dict(tmpl='tmpl_wing', plan_rot=True, plan_pad=True, wing_tc=0.16, centre_w=0.18, metal=0.0, rough=0.85, blend_erode=17, parallax_depth=0.0006), 'v037': dict(plan_rot=True), 'v039': dict(wing_min=0.015, symm=False), 'v035': dict(fus_hmax=0.75, fus_wmax=0.9, fus_wmax_rear=1.4), 'v036': dict(fus_hmax=0.75, fus_wmax=0.9, fus_wmax_rear=1.4), 'v044': dict(plan_rot=True),
    '_warships': dict(tris=40000, tubes=False, metal=0.2, rough=0.55),
    '_capital-ships': dict(tris=40000, tubes=False, metal=0.3, rough=0.5),
}
