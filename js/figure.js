// Figur garis orisinal LiftLife: pose dihitung dari sudut sendi (kinematika maju),
// lalu dianimasikan bolak-balik antara posisi awal dan akhir.
// Sudut dalam derajat: 0 = menunjuk ke bawah, 90 = ke depan (kanan), 180 = ke atas, -90 = ke belakang.

const LEN = { torso: 28, uarm: 14, farm: 13, thigh: 22, shin: 22, foot: 7 };
const rad = a => a * Math.PI / 180;
const dir = a => [Math.sin(rad(a)), Math.cos(rad(a))];
const add = (p, a, l) => { const d = dir(a); return [p[0] + d[0] * l, p[1] + d[1] * l]; };
const sub = (p, a, l) => add(p, a, -l);

const S = { root: 'ankle', at: [56, 93], shin: 0, thigh: 0, torso: 180, uarm: 0, farm: 0, foot: 90 };
const st = o => ({ ...S, ...o });

// ---- Pola gerakan ----
// side: tampak samping. front: tampak depan (dua lengan).
export const PATTERNS = {
  squat: { a: st({ armRel: 1, uarm: -40, farm: 165 }), b: st({ armRel: 1, shin: -32, thigh: 78, torso: 140, uarm: -40, farm: 165 }), props: [['plate', 'sh', -2, 2]] },
  squat_front: { a: st({ armRel: 1, uarm: 100, farm: -150 }), b: st({ armRel: 1, shin: -36, thigh: 80, torso: 156, uarm: 100, farm: -150 }), props: [['plate', 'wr', 0, 0]] },
  squat_goblet: { a: st({ armRel: 1, uarm: 18, farm: 172 }), b: st({ armRel: 1, shin: -36, thigh: 82, torso: 154, uarm: 18, farm: 172 }), props: [['db', 'wr', 0, 0]] },
  squat_bw: { a: st({ uarm: 90, farm: 90 }), b: st({ shin: -30, thigh: 80, torso: 145, uarm: 90, farm: 90 }) },
  jump_squat: { a: st({ shin: -30, thigh: 80, torso: 145, uarm: -40, farm: -30 }), b: st({ at: [56, 80], uarm: 160, farm: 170, foot: 20 }) },
  pistol: { a: st({ uarm: 90, farm: 90, thigh2: 0, shin2: 0 }), b: st({ shin: -38, thigh: 85, torso: 140, uarm: 90, farm: 90, thigh2: 90, shin2: 90, foot2: 150 }) },
  wall_sit: { a: st({ at: [62, 93], shin: 0, thigh: 90, torso: 180, uarm: 0, farm: 0 }), b: st({ at: [62, 93], shin: 0, thigh: 90, torso: 180, uarm: 0, farm: 0 }), props: [['line', [42, 20], [42, 95]]] },
  deadlift: { a: st({ shin: -22, thigh: 72, torso: 128, uarm: -8, farm: -8 }), b: st({}), props: [['plate', 'wr', 0, 0]] },
  rdl: { a: st({}), b: st({ shin: -8, thigh: 25, torso: 110, uarm: -25, farm: -25 }), props: [['plate', 'wr', 0, 0]] },
  bench: {
    a: { root: 'hip', at: [72, 66], torso: -90, uarm: 180, farm: 180, thigh: 70, shin: -5, foot: 90 },
    b: { root: 'hip', at: [72, 66], torso: -90, uarm: 50, farm: 175, thigh: 70, shin: -5, foot: 90 },
    props: [['plate', 'wr', 0, 0], ['rect', 24, 69, 56, 3], ['line', [30, 72], [30, 95]], ['line', [74, 72], [74, 95]]]
  },
  incline_bench: {
    a: { root: 'hip', at: [72, 68], torso: -125, uarm: 180, farm: 180, thigh: 75, shin: -5, foot: 90 },
    b: { root: 'hip', at: [72, 68], torso: -125, uarm: 40, farm: 170, thigh: 75, shin: -5, foot: 90 },
    props: [['plate', 'wr', 0, 0], ['line', [76, 71], [44, 49]], ['line', [62, 72], [62, 95]]]
  },
  seated_press: {
    a: { root: 'hip', at: [50, 72], torso: 175, uarm: -40, farm: 95, thigh: 90, shin: 0, foot: 90 },
    b: { root: 'hip', at: [50, 72], torso: 175, uarm: 88, farm: 90, thigh: 90, shin: 0, foot: 90 },
    props: [['line', [44, 74], [44, 38]], ['rect', 38, 74, 22, 3]]
  },
  pushup: {
    a: { root: 'wrist', at: [78, 93], farm: 0, uarm: 0, torso: 115, thigh: -65, shin: -65, foot: -10 },
    b: { root: 'wrist', at: [78, 93], farm: 40, uarm: -78, torso: 101.6, thigh: -78.4, shin: -78.4, foot: -10 }
  },
  pushup_incline: {
    a: { root: 'wrist', at: [80, 74], farm: 0, uarm: 0, torso: 128, thigh: -52, shin: -52, foot: -10 },
    b: { root: 'wrist', at: [80, 74], farm: 40, uarm: -78, torso: 113, thigh: -67, shin: -67, foot: -10 },
    props: [['rect', 72, 74, 22, 21]]
  },
  pushup_decline: {
    a: { root: 'wrist', at: [84, 93], farm: 0, uarm: 0, torso: 100, thigh: -80, shin: -80, foot: -10 },
    b: { root: 'wrist', at: [84, 93], farm: 40, uarm: -78, torso: 88, thigh: -92, shin: -92, foot: -10 },
    props: [['rect', 6, 78, 20, 17]]
  },
  pike: {
    a: { root: 'ankle', at: [30, 93], shin: -20, thigh: -20, torso: 57, uarm: 10, farm: 10, foot: 60, neck: 15 },
    b: { root: 'ankle', at: [30, 93], shin: -20, thigh: -20, torso: 30, uarm: 60, farm: 25, foot: 60, neck: 15 }
  },
  hspu: {
    a: { root: 'wrist', at: [60, 93], farm: 0, uarm: 0, torso: 0, thigh: 180, shin: 180, foot: 180, neck: 0 },
    b: { root: 'wrist', at: [60, 93], farm: 35, uarm: -60, torso: 0, thigh: 180, shin: 180, foot: 180, neck: 0 },
    props: [['line', [48, 0], [48, 95]]]
  },
  dip: {
    a: { root: 'wrist', at: [60, 56], farm: 0, uarm: 0, torso: 185, thigh: 10, shin: -60, foot: 30 },
    b: { root: 'wrist', at: [60, 56], farm: 30, uarm: -96, torso: 160, thigh: 15, shin: -60, foot: 30 },
    props: [['line', [48, 57], [72, 57]], ['line', [70, 57], [70, 95]]]
  },
  bench_dip: {
    a: { root: 'wrist', at: [40, 62], farm: 0, uarm: 0, torso: 195, thigh: 82, shin: 10, foot: 90 },
    b: { root: 'wrist', at: [40, 62], farm: 40, uarm: -84, torso: 195, thigh: 88, shin: 50, foot: 110 },
    props: [['rect', 20, 62, 24, 4], ['line', [24, 66], [24, 95]], ['line', [40, 66], [40, 95]]]
  },
  ohp: { a: st({ uarm: 30, farm: 175 }), b: st({ uarm: 172, farm: 178 }), props: [['plate', 'wr', 0, 0]] },
  ohp_seated: {
    a: { root: 'hip', at: [52, 72], torso: 180, uarm: 30, farm: 175, thigh: 90, shin: 0, foot: 90 },
    b: { root: 'hip', at: [52, 72], torso: 180, uarm: 172, farm: 178, thigh: 90, shin: 0, foot: 90 },
    props: [['db', 'wr', 0, 0], ['line', [47, 74], [47, 38]], ['rect', 42, 74, 22, 3]]
  },
  row_bent: { a: st({ shin: -15, thigh: 40, torso: 115, uarm: 0, farm: 0 }), b: st({ shin: -15, thigh: 40, torso: 115, uarm: -55, farm: 20 }), props: [['plate', 'wr', 0, 0]] },
  row_db: {
    a: st({ shin: -10, thigh: 30, torso: 105, uarm: 0, farm: 0, uarm2: 70, farm2: 0 }),
    b: st({ shin: -10, thigh: 30, torso: 105, uarm: -60, farm: 15, uarm2: 70, farm2: 0 }),
    props: [['db', 'wr', 0, 0], ['rect', 70, 66, 26, 3]]
  },
  row_seated: {
    a: { root: 'hip', at: [40, 80], torso: 175, uarm: 95, farm: 90, thigh: 80, shin: 70, foot: 160 },
    b: { root: 'hip', at: [40, 80], torso: 185, uarm: -40, farm: 85, thigh: 80, shin: 70, foot: 160 },
    props: [['cable', [100, 70], 'wr'], ['rect', 20, 82, 40, 3]]
  },
  inverted_row: {
    a: { root: 'wrist', at: [70, 55], farm: 180, uarm: 180, torso: 101, thigh: -79, shin: -79, foot: 20 },
    b: { root: 'wrist', at: [70, 55], farm: 150, uarm: -60, torso: 119, thigh: -61, shin: -61, foot: 20 },
    props: [['line', [60, 55], [82, 55]], ['line', [80, 55], [80, 95]]]
  },
  pullup: {
    a: { root: 'wrist', at: [60, 12], farm: 180, uarm: 180, torso: 182, thigh: 10, shin: -40, foot: 40 },
    b: { root: 'wrist', at: [60, 12], farm: 200, uarm: 130, torso: 175, thigh: 15, shin: -40, foot: 40 },
    props: [['line', [40, 12], [80, 12]]], hang: 1
  },
  muscleup: {
    a: { root: 'wrist', at: [60, 30], farm: 180, uarm: 180, torso: 182, thigh: 10, shin: -30, foot: 40 },
    b: { root: 'wrist', at: [60, 30], farm: 0, uarm: 0, torso: 175, thigh: 10, shin: -30, foot: 40 },
    props: [['line', [40, 30], [80, 30]]], hang: 1
  },
  dead_hang: {
    a: { root: 'wrist', at: [60, 12], farm: 180, uarm: 180, torso: 182, thigh: 5, shin: 0, foot: 30 },
    b: { root: 'wrist', at: [60, 12], farm: 180, uarm: 175, torso: 180, thigh: 5, shin: 0, foot: 30 },
    props: [['line', [40, 12], [80, 12]]], hang: 1
  },
  leg_raise_hang: {
    a: { root: 'wrist', at: [60, 12], farm: 180, uarm: 180, torso: 182, thigh: 5, shin: 0, foot: 30 },
    b: { root: 'wrist', at: [60, 12], farm: 180, uarm: 175, torso: 188, thigh: 95, shin: 95, foot: 170 },
    props: [['line', [40, 12], [80, 12]]], hang: 1
  },
  knee_raise_hang: {
    a: { root: 'wrist', at: [60, 12], farm: 180, uarm: 180, torso: 182, thigh: 5, shin: 0, foot: 30 },
    b: { root: 'wrist', at: [60, 12], farm: 180, uarm: 175, torso: 186, thigh: 100, shin: 10, foot: 90 },
    props: [['line', [40, 12], [80, 12]]], hang: 1
  },
  pulldown: {
    a: { root: 'hip', at: [52, 72], torso: 172, uarm: 175, farm: 180, thigh: 90, shin: 0, foot: 90 },
    b: { root: 'hip', at: [52, 72], torso: 165, uarm: 20, farm: 160, thigh: 90, shin: 0, foot: 90 },
    props: [['cable', [52, 2], 'wr'], ['rect', 40, 74, 24, 3], ['rect', 64, 66, 8, 5]]
  },
  facepull: { a: st({ uarm: 95, farm: 95 }), b: st({ uarm: -95, farm: 100 }), props: [['cable', [110, 22], 'wr']] },
  curl: { a: st({ uarm: 0, farm: 5 }), b: st({ uarm: 8, farm: 165 }), props: [['db', 'wr', 0, 0]] },
  curl_bar: { a: st({ uarm: 0, farm: 5 }), b: st({ uarm: 8, farm: 165 }), props: [['plate', 'wr', 0, 0]] },
  curl_cable: { a: st({ uarm: 0, farm: 5 }), b: st({ uarm: 8, farm: 165 }), props: [['cable', [80, 94], 'wr']] },
  curl_preacher: {
    a: { root: 'hip', at: [50, 72], torso: 170, uarm: 40, farm: 40, thigh: 90, shin: 0, foot: 90 },
    b: { root: 'hip', at: [50, 72], torso: 170, uarm: 40, farm: 170, thigh: 90, shin: 0, foot: 90 },
    props: [['plate', 'wr', 0, 0], ['line', [54, 50], [66, 66]], ['rect', 38, 74, 22, 3]]
  },
  pushdown: { a: st({ uarm: 5, farm: 140 }), b: st({ uarm: 5, farm: 10 }), props: [['cable', [74, 2], 'wr']] },
  oh_ext: { a: st({ uarm: 160, farm: 330 }), b: st({ uarm: 160, farm: 170 }), props: [['cable', [20, 94], 'wr']] },
  skull: {
    a: { root: 'hip', at: [72, 66], torso: -90, uarm: 195, farm: 180, thigh: 70, shin: -5, foot: 90 },
    b: { root: 'hip', at: [72, 66], torso: -90, uarm: 195, farm: 285, thigh: 70, shin: -5, foot: 90 },
    props: [['plate', 'wr', 0, 0], ['rect', 24, 69, 56, 3], ['line', [30, 72], [30, 95]], ['line', [74, 72], [74, 95]]]
  },
  wrist_curl: {
    a: { root: 'hip', at: [50, 72], torso: 160, uarm: 30, farm: 95, thigh: 90, shin: 0, foot: 90, hand: 40 },
    b: { root: 'hip', at: [50, 72], torso: 160, uarm: 30, farm: 95, thigh: 90, shin: 0, foot: 90, hand: 140 },
    props: [['db', 'hd', 0, 0], ['rect', 38, 74, 22, 3]]
  },
  leg_press: {
    a: { root: 'hip', at: [40, 78], torso: -130, uarm: 30, farm: 60, thigh: 160, shin: 20, foot: 120 },
    b: { root: 'hip', at: [40, 78], torso: -130, uarm: 30, farm: 60, thigh: 125, shin: 125, foot: 215 },
    props: [['line', [44, 82], [14, 56]]]
  },
  leg_ext: {
    a: { root: 'hip', at: [50, 70], torso: 175, uarm: 20, farm: 40, thigh: 90, shin: 5, foot: 90 },
    b: { root: 'hip', at: [50, 70], torso: 175, uarm: 20, farm: 40, thigh: 90, shin: 85, foot: 175 },
    props: [['rect', 38, 72, 30, 3], ['line', [42, 72], [42, 40]]]
  },
  leg_curl_lying: {
    a: { root: 'hip', at: [50, 72], torso: -90, uarm: 30, farm: 90, thigh: 90, shin: 90, foot: 0 },
    b: { root: 'hip', at: [50, 72], torso: -90, uarm: 30, farm: 90, thigh: 90, shin: 200, foot: 110 },
    props: [['rect', 14, 75, 70, 3]]
  },
  leg_curl_seated: {
    a: { root: 'hip', at: [50, 70], torso: 172, uarm: 20, farm: 40, thigh: 90, shin: 80, foot: 170 },
    b: { root: 'hip', at: [50, 70], torso: 172, uarm: 20, farm: 40, thigh: 90, shin: -10, foot: 80 },
    props: [['rect', 38, 72, 30, 3], ['line', [42, 72], [42, 40]]]
  },
  lunge: {
    a: st({ thigh2: 0, shin2: 0, foot2: 90 }),
    b: { root: 'ankle', at: [70, 93], shin: -8, thigh: 80, torso: 175, uarm: 0, farm: 0, foot: 90, thigh2: -15, shin2: -95, foot2: 0 },
    props: [['db', 'wr', 0, 0]]
  },
  split_squat: {
    a: { root: 'ankle', at: [70, 93], shin: 0, thigh: 20, torso: 180, uarm: 0, farm: 0, foot: 90, thigh2: -20, shin2: -50, foot2: -60 },
    b: { root: 'ankle', at: [70, 93], shin: -15, thigh: 82, torso: 170, uarm: 0, farm: 0, foot: 90, thigh2: -10, shin2: -95, foot2: -60 },
    props: [['db', 'wr', 0, 0], ['rect', 14, 70, 24, 4], ['line', [18, 74], [18, 95]], ['line', [34, 74], [34, 95]]]
  },
  hip_thrust: {
    a: { root: 'ankle', at: [80, 93], shin: -5, thigh: 110, torso: -115, uarm: 73, farm: 73, foot: 90 },
    b: { root: 'ankle', at: [80, 93], shin: -10, thigh: 90, torso: -95, uarm: 73, farm: 73, foot: 90 },
    props: [['plate', 'hip', 0, -6], ['rect', 18, 69, 24, 4], ['line', [22, 73], [22, 95]], ['line', [38, 73], [38, 95]]]
  },
  glute_bridge: {
    a: { root: 'ankle', at: [74, 93], shin: -30, thigh: 129, torso: -90, uarm: 90, farm: 90, foot: 90, neck: 0 },
    b: { root: 'ankle', at: [74, 93], shin: -30, thigh: 100, torso: -64, uarm: 90, farm: 90, foot: 90, neck: -26 }
  },
  calf: { a: st({ foot: 90 }), b: st({ at: [56, 88], foot: 160 }), props: [['plate', 'sh', -2, 2]] },
  calf_seated: {
    a: { root: 'hip', at: [50, 72], torso: 180, uarm: 40, farm: 90, thigh: 90, shin: 0, foot: 90 },
    b: { root: 'hip', at: [50, 70], torso: 180, uarm: 40, farm: 90, thigh: 88, shin: 0, foot: 140 },
    props: [['rect', 38, 74, 22, 3]]
  },
  plank: {
    a: { root: 'wrist', at: [86, 93], farm: 90, uarm: 0, torso: 102.5, thigh: -77.5, shin: -77.5, foot: -10 },
    b: { root: 'wrist', at: [86, 93], farm: 90, uarm: 0, torso: 102, thigh: -78, shin: -78, foot: -10 }
  },
  side_plank: {
    a: { root: 'wrist', at: [86, 93], farm: 90, uarm: 0, torso: 106, thigh: -74, shin: -74, foot: 0, uarm2: 180, farm2: 180 },
    b: { root: 'wrist', at: [86, 93], farm: 90, uarm: 0, torso: 106, thigh: -74, shin: -74, foot: 0, uarm2: 180, farm2: 180 }
  },
  hollow: {
    a: { root: 'hip', at: [60, 90], torso: -105, uarm: -100, farm: -100, thigh: 100, shin: 100, foot: 170 },
    b: { root: 'hip', at: [60, 90], torso: -102, uarm: -98, farm: -98, thigh: 98, shin: 98, foot: 170 }
  },
  lsit: {
    a: { root: 'wrist', at: [56, 70], farm: 0, uarm: 5, torso: 180, thigh: 90, shin: 90, foot: 170 },
    b: { root: 'wrist', at: [56, 70], farm: 0, uarm: 5, torso: 182, thigh: 92, shin: 92, foot: 170 },
    props: [['line', [50, 70], [62, 70]], ['line', [56, 70], [56, 95]]]
  },
  crunch: {
    a: { root: 'hip', at: [60, 90], torso: -90, uarm: -150, farm: 60, thigh: 135, shin: 20, foot: 90 },
    b: { root: 'hip', at: [60, 90], torso: -125, uarm: -165, farm: 60, thigh: 135, shin: 20, foot: 90 }
  },
  cable_crunch: {
    a: { root: 'knee', at: [60, 93], thigh: 0, shin: -90, torso: 175, uarm: 175, farm: -10, foot: 0 },
    b: { root: 'knee', at: [60, 93], thigh: 15, shin: -90, torso: 95, uarm: 125, farm: -60, foot: 0 },
    props: [['cable', [64, 2], 'wr']]
  },
  nordic: {
    a: { root: 'knee', at: [50, 93], thigh: 0, shin: -90, torso: 180, uarm: 20, farm: 60, foot: 0 },
    b: { root: 'knee', at: [50, 93], thigh: 55, shin: -90, torso: 125, uarm: 110, farm: 100, foot: 0 },
    props: [['rect', 20, 86, 10, 4]]
  },
  back_ext: {
    a: { root: 'hip', at: [56, 60], torso: 100, uarm: 10, farm: 10, thigh: -70, shin: -70, foot: -20 },
    b: { root: 'hip', at: [56, 60], torso: 160, uarm: 160, farm: 160, thigh: -70, shin: -70, foot: -20 },
    props: [['line', [50, 64], [30, 75]], ['line', [40, 70], [40, 95]]], fixArms: 'chest'
  },
  superman: {
    a: { root: 'hip', at: [60, 90], torso: 90, uarm: 90, farm: 90, thigh: -90, shin: -90, foot: 0 },
    b: { root: 'hip', at: [60, 90], torso: 110, uarm: 118, farm: 118, thigh: -70, shin: -70, foot: 20 }
  },
  burpee: {
    a: st({ uarm: 160, farm: 170 }),
    b: { root: 'wrist', at: [78, 93], farm: 0, uarm: 0, torso: 115, thigh: -65, shin: -65, foot: -10 }
  },
  mountain: {
    a: { root: 'wrist', at: [80, 93], farm: 0, uarm: 0, torso: 110, thigh: -70, shin: -70, foot: -10, thigh2: 40, shin2: -50, foot2: 30 },
    b: { root: 'wrist', at: [80, 93], farm: 0, uarm: 0, torso: 110, thigh: 40, shin: -50, foot: 30, thigh2: -70, shin2: -70, foot2: -10 }
  },
  walk: {
    a: st({ thigh: 18, shin: 0, thigh2: -18, shin2: -30, foot2: 60, uarm: 0, farm: 0 }),
    b: st({ thigh: -18, shin: -30, foot: 60, thigh2: 18, shin2: 0, foot2: 90, uarm: 0, farm: 0 }),
    props: [['db', 'wr', 0, 0]]
  },
  // ---- tampak depan ----
  lateral: { view: 'front', a: { uarm: 12, farm: 12 }, b: { uarm: 90, farm: 92 }, props: [['db2']] },
  fly: { view: 'front', a: { uarm: 95, farm: 100 }, b: { uarm: 40, farm: 10 }, props: [['cable2']] },
  rear_fly: { view: 'front', a: { uarm: 25, farm: 20 }, b: { uarm: 90, farm: 95 }, props: [['db2']] },
  shrug: { view: 'front', a: { uarm: 6, farm: 6, shrug: 0 }, b: { uarm: 6, farm: 6, shrug: -5 }, props: [['db2']] },
  adductor: { view: 'front', seated: 1, a: { uarm: 20, farm: 10, legs: 60 }, b: { uarm: 20, farm: 10, legs: 8 } },
  abductor: { view: 'front', seated: 1, a: { uarm: 20, farm: 10, legs: 8 }, b: { uarm: 20, farm: 10, legs: 60 } }
};

// Hitung posisi sendi tampak samping
function sideJoints(p) {
  const j = {};
  const arm = a => p.armRel ? a + (p.torso - 180) : a;
  if (p.root === 'ankle') { j.an = p.at; j.kn = sub(j.an, p.shin, LEN.shin); j.hip = sub(j.kn, p.thigh, LEN.thigh); }
  else if (p.root === 'knee') { j.kn = p.at; j.hip = sub(j.kn, p.thigh, LEN.thigh); j.an = add(j.kn, p.shin, LEN.shin); }
  else if (p.root === 'wrist') { j.wr = p.at; j.el = sub(j.wr, arm(p.farm), LEN.farm); j.sh = sub(j.el, arm(p.uarm), LEN.uarm); j.hip = sub(j.sh, p.torso, LEN.torso); }
  else { j.hip = p.at; }
  if (!j.sh) j.sh = add(j.hip, p.torso, LEN.torso);
  if (!j.el) { j.el = add(j.sh, arm(p.uarm), LEN.uarm); j.wr = add(j.el, arm(p.farm), LEN.farm); }
  if (!j.kn) { j.kn = add(j.hip, p.thigh, LEN.thigh); j.an = add(j.kn, p.shin, LEN.shin); }
  j.toe = add(j.an, p.foot ?? 90, LEN.foot);
  if (p.hand !== undefined) j.hd = add(j.wr, p.hand, 6);
  const nk = p.torso + (p.neck || 0);
  j.head = add(j.sh, nk, 9);
  j.neck = add(j.sh, nk, 3);
  if (p.thigh2 !== undefined) { j.kn2 = add(j.hip, p.thigh2, LEN.thigh); j.an2 = add(j.kn2, p.shin2, LEN.shin); j.toe2 = add(j.an2, p.foot2 ?? 90, LEN.foot); }
  if (p.uarm2 !== undefined) { j.el2 = add(j.sh, arm(p.uarm2), LEN.uarm); j.wr2 = add(j.el2, arm(p.farm2), LEN.farm); }
  return j;
}

// Tampak depan: dua lengan simetris
function frontJoints(p, pat) {
  const cx = 60, hipY = pat.seated ? 70 : 55, shY = hipY - 30 + (p.shrug || 0);
  const j = { neck: [cx, shY - 2], head: [cx, shY - 9], pelvis: [cx, hipY] };
  for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
    const sh = [cx + 9 * s, shY];
    const el = add(sh, p.uarm * s, LEN.uarm), wr = add(el, p.farm * s, LEN.farm);
    const hip = [cx + 5 * s, hipY];
    let kn, an;
    if (pat.seated) { kn = add(hip, (p.legs || 0) * s, LEN.thigh * 0.8); an = add(kn, 0, LEN.shin); }
    else { kn = add(hip, 4 * s, LEN.thigh); an = add(kn, 0, LEN.shin); }
    Object.assign(j, { ['sh' + k]: sh, ['el' + k]: el, ['wr' + k]: wr, ['hip' + k]: hip, ['kn' + k]: kn, ['an' + k]: an });
  }
  return j;
}

function lerpPose(a, b, t) {
  const o = { ...a };
  for (const k of Object.keys(b)) {
    if (typeof a[k] === 'number' && typeof b[k] === 'number') o[k] = a[k] + (b[k] - a[k]) * t;
    else if (Array.isArray(a[k]) && Array.isArray(b[k])) o[k] = a[k].map((v, i) => v + (b[k][i] - v) * t);
    else if (a[k] === undefined) o[k] = b[k];
  }
  return o;
}

export function jointsAt(pat, t) {
  const p = lerpPose(pat.a, pat.b, t);
  return pat.view === 'front' ? frontJoints(p, pat) : sideJoints(p);
}

const f1 = v => v.toFixed(1);
const ln = (a, b, cls = 'fg-limb') => `<line class="${cls}" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}"/>`;

function drawProps(pat, j, opts = {}) {
  let s = '';
  for (const pr of pat.props || []) {
    const [t] = pr;
    if (opts.noProps && !['line', 'rect'].includes(t)) continue;
    if (t === 'line') s += ln(pr[1], pr[2], 'fg-prop');
    else if (t === 'rect') s += `<rect class="fg-propfill" x="${pr[1]}" y="${pr[2]}" width="${pr[3]}" height="${pr[4]}" rx="1"/>`;
    else if (t === 'plate' && j[pr[1]]) { const c = j[pr[1]]; s += `<circle class="fg-plate" cx="${f1(c[0] + pr[2])}" cy="${f1(c[1] + pr[3])}" r="6.5"/><circle class="fg-hub" cx="${f1(c[0] + pr[2])}" cy="${f1(c[1] + pr[3])}" r="1.4"/>`; }
    else if (t === 'db' && j[pr[1]]) { const c = j[pr[1]]; s += `<rect class="fg-db" x="${f1(c[0] - 4)}" y="${f1(c[1] - 2.2)}" width="8" height="4.4" rx="1.6"/>`; }
    else if (t === 'cable' && j[pr[2]]) s += ln(pr[1], j[pr[2]], 'fg-cable') + `<circle class="fg-hub" cx="${pr[1][0]}" cy="${pr[1][1]}" r="1.6"/>`;
    else if (t === 'db2') for (const k of ['L', 'R']) { const c = j['wr' + k]; s += `<rect class="fg-db" x="${f1(c[0] - 2.2)}" y="${f1(c[1] - 4)}" width="4.4" height="8" rx="1.6"/>`; }
    else if (t === 'cable2') { s += ln([4, 28], j.wrL, 'fg-cable') + ln([116, 28], j.wrR, 'fg-cable'); }
  }
  return s;
}

function drawFigure(pat, j) {
  let s = '';
  if (pat.view === 'front') {
    for (const k of ['L', 'R']) s += ln(j['hip' + k], j['kn' + k]) + ln(j['kn' + k], j['an' + k]);
    s += `<path class="fg-torso" d="M${f1(j.shL[0])} ${f1(j.shL[1])} L${f1(j.shR[0])} ${f1(j.shR[1])} L${f1(j.hipR[0])} ${f1(j.hipR[1])} L${f1(j.hipL[0])} ${f1(j.hipL[1])}Z"/>`;
    for (const k of ['L', 'R']) s += ln(j['sh' + k], j['el' + k]) + ln(j['el' + k], j['wr' + k]);
    s += ln(j.neck, [j.neck[0], j.neck[1] + 3]);
    if (pat.seated) s += `<rect class="fg-propfill" x="42" y="72" width="36" height="3" rx="1"/>`;
  } else {
    if (j.kn2) s += `<g class="fg-far">${ln(j.hip, j.kn2)}${ln(j.kn2, j.an2)}${ln(j.an2, j.toe2, 'fg-limb thin')}</g>`;
    if (j.el2) s += `<g class="fg-far">${ln(j.sh, j.el2)}${ln(j.el2, j.wr2)}</g>`;
    s += ln(j.hip, j.kn) + ln(j.kn, j.an) + ln(j.an, j.toe, 'fg-limb thin');
    s += ln(j.hip, j.sh, 'fg-limb torso') + ln(j.sh, j.neck);
    s += ln(j.sh, j.el) + ln(j.el, j.wr);
    if (j.hd) s += ln(j.wr, j.hd, 'fg-limb thin');
  }
  s += `<circle class="fg-head" cx="${f1(j.head[0])}" cy="${f1(j.head[1])}" r="5.5"/>`;
  return s;
}

// Kotak tampilan otomatis supaya figur dan alat muat
function bounds(pat) {
  const pts = [];
  for (const t of [0, 0.5, 1]) {
    const j = jointsAt(pat, t);
    for (const v of Object.values(j)) pts.push(v);
  }
  for (const pr of pat.props || []) {
    if (pr[0] === 'line') pts.push(pr[1], pr[2]);
    if (pr[0] === 'rect') pts.push([pr[1], pr[2]], [pr[1] + pr[3], pr[2] + pr[4]]);
    if (pr[0] === 'cable') pts.push(pr[1]);
  }
  if (!pat.hang) pts.push([0, 95]);
  let x0 = Math.min(...pts.map(p => p[0])) - 9, x1 = Math.max(...pts.map(p => p[0])) + 9;
  let y0 = Math.min(...pts.map(p => p[1])) - 9, y1 = Math.max(...pts.map(p => p[1])) + 3;
  if (!pat.hang) y1 = Math.max(y1, 98);
  // samakan rasio 6:5
  const w = x1 - x0, h = y1 - y0, want = 1.2;
  if (w / h < want) { const nw = h * want; x0 -= (nw - w) / 2; x1 = x0 + nw; }
  else { const nh = w / want; y0 -= (nh - h); y1 = y0 + nh; }
  return [x0, y0, x1 - x0, y1 - y0];
}

export function figureSvg(key, t = 0, cls = '', opts = {}) {
  const pat = PATTERNS[key];
  if (!pat) return '';
  const [x, y, w, h] = bounds(pat);
  const j = jointsAt(pat, t);
  const floor = pat.hang ? '' : `<line class="fg-floor" x1="${f1(x)}" y1="95" x2="${f1(x + w)}" y2="95"/>`;
  return `<svg class="fig ${cls}" viewBox="${f1(x)} ${f1(y)} ${f1(w)} ${f1(h)}" role="img" aria-hidden="true">${floor}<g class="fg-body">${drawProps(pat, j, opts)}${drawFigure(pat, j)}</g></svg>`;
}

// Animasi: perbarui isi <g> tiap frame
export function animate(el, key, opts = {}, periodMs = 2600) {
  const pat = PATTERNS[key];
  if (!pat || !el) return () => { };
  const g = el.querySelector('.fg-body');
  let raf = 0, stopped = false;
  const t0 = performance.now();
  const frame = now => {
    if (stopped || !el.isConnected) return;
    const ph = ((now - t0) % periodMs) / periodMs;
    // diam sejenak di awal dan akhir, gerak halus di tengah
    const x = ph < 0.5 ? Math.min(1, Math.max(0, (ph - 0.08) / 0.34)) : Math.min(1, Math.max(0, (0.92 - ph) / 0.34));
    const t = (1 - Math.cos(Math.PI * x)) / 2;
    const j = jointsAt(pat, t);
    g.innerHTML = drawProps(pat, j, opts) + drawFigure(pat, j);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
