/* The model library: which group and shelf every model sits on, in the order shown. Read by lab-nav.js and src/nav/thumbs.cjs.
   One line a shelf: name, then ids (the part before the first _ is enough: "tl041"). A model that is on no line is placed by the
   words of its name (GUESS), so a freshly imported model still shows up in the right place; an entry in viewer.js can also say
   shelf: 'Zombies'. NEW: the latest batch, shown under "New". */
window.LAB_LIBRARY = {
  groups: [
    ['characters', 'Characters', {
      'People': 'trooper tl048 xbot',
      'Zombies': 'walker tl030 tl031 tl032 tl033 tl049',
    }],
    ['creatures', 'Creatures', {
      'Prehistoric': 'rex stego meg',
      'Animals': 'hawk',
      'Wolves': 'tl018 tl019 tl020',
    }],
    ['mechs', 'Mechs', {
      'Mechs': 'mech tl001 tl002 tl003 tl004 tl005 tl006 tl007 t01',
      'Robot beasts': 'tl008 tl009 tl010 tl011 tl012 tl013',
    }],
    ['guns', 'Guns', {
      'Pistols': 'tl024 w20 w26 w51 w52 w53 w54 w55 w56 w57 w58 w59 w60 w61 w62',
      'SMGs': 'tl022 w17 w83 w84 w85 w86 w87 w88 w89 w90',
      'Rifles': 'tl021 tl023 w14 w16 w21 w22 w24 w91 w92 w97 w99 w100',
      'Shotguns': 'w15 w25 w63 w64 w66 w67 w68 w69 w70 w71 w72 w73 w74',
      'Heavy': 'w18 w19 w23 w75 w76 w77 w78 w79 w80 w81 w82 w93 w94 w96 w98',
      'Sci-fi': 'tl055 tl014 tl015 tl016 rifle cannon w27 w28 w29 w30 w31 w32 w33 w34 w35 w36 w37 w38',
      'Alien': 'pistol spine claw w01 w02 w03 w04 w05 w06 w07 w08 w09 w10 w11 w12 w13',
      'Monster': 'w39 w40 w41 w42 w43 w44 w45 w46 w47 w48 w49 w50',
    }],
    ['blades', 'Blades', {
      'Swords': 'sword runesword energysword tl053 tl054 tl056',
      'Knives': 'tl057',
      'Staffs': 'crystalstaff druidstaff',
    }],
    ['aircraft', 'Aircraft', {
      'Fighters': 'tl046 tl047 v109 v110 v031 v032 v037 v038 v039 v041 v043 v044 v045',
      'Bombers': 'v033 v034 v035 v040',
      'Helicopters': 'v105 v106 v036 v042',
      'Earlier versions': 'v101 v102 v103 v104',
    }],
    ['space', 'Spaceships', {
      'Star ships': 'tl034 tl035 tl036 tl037 tl038 tl039 tl040 tl041 tl042 tl043 tl044 tl051 tl052',
      'Fighters': 'fighter tl045 v046 v047 v049 v050 v052 v053 v054 v055 v056 v057 v058 v059',
      'Capital ships': 'v085 v086 v087 v088 v090 v091 v092 v093 v094 v095 v096 v097 v098 v099 v100',
      'Living ships': 'raider v048 v060 v089',
    }],
    ['vehicles', 'Vehicles', {
      'Cars and bikes': 'tl050 hypercar supercar hovercar v017 v026 tl017',
      'Tanks': 'tank v107 v108 v001 v002 v003',
      'Boats': 'boat gunboat v062 v068 v070',
    }],
    ['statues', 'Statues', {
      'Statues': 'tl025 tl026 tl027 tl028 tl029',
      'Scenery': 'rocks',
    }],
  ],
  NEW: 'v109 v110 tl041 tl042 tl043 tl044 tl045 tl046 tl047 tl048 tl049 tl050 tl051 tl052 tl053 tl054 tl055 tl056 tl057',
  COVER: { new: 'v110', characters: 'tl048', creatures: 'rex', mechs: 'tl001', guns: 'w30', blades: 'tl053', aircraft: 'v109', space: 'tl043', vehicles: 'tl050', statues: 'tl025' },   // the picture on a group's tile
  GUESS: [
    [/zombie|undead/i, 'Zombies'], [/statue|bust|sculpture/i, 'Statues'], [/rocks?\b|tree|building|prop\b/i, 'Scenery'],
    [/robot\w* (wolf|lion|beast|cat|dog|quadruped)/i, 'Robot beasts'], [/mech\b|robot|\bbot\b|gundam/i, 'Mechs'], [/wolf|werewolf/i, 'Wolves'],
    [/dino|saur|rex\b/i, 'Prehistoric'], [/knife|dagger|bayonet/i, 'Knives'], [/staff|wand/i, 'Staffs'], [/sword|blade|katana|axe\b/i, 'Swords'],
    [/helicopter|apache|vtol/i, 'Helicopters'], [/bomber\b/i, 'Bombers'], [/jet\b|raptor|aircraft|f-\d\d/i, 'Fighters'],
    [/space|star ?ship/i, 'Star ships'], [/tank\b|abrams/i, 'Tanks'], [/boat|ship\b/i, 'Boats'], [/car\b|truck|motorcycle|bike|van\b/i, 'Cars and bikes'],
    [/shotgun/i, 'Shotguns'], [/smg|submachine/i, 'SMGs'], [/pistol|handgun|revolver/i, 'Pistols'], [/plasma|laser|sci-fi|energy/i, 'Sci-fi'], [/rifle|carbine/i, 'Rifles'],
    [/launcher|minigun|cannon|machine gun/i, 'Heavy'], [/soldier|trooper|man\b|woman|girl|person/i, 'People'], [/bird|cat\b|dog\b|fish|horse|lion|bear/i, 'Animals'],
  ],
};
