// Daftar otot dan gerakan bawaan LiftLife.
export const MUSCLES = [
  'Dada', 'Punggung', 'Trapezius', 'Bahu depan', 'Bahu samping', 'Bahu belakang',
  'Bisep', 'Trisep', 'Lengan bawah', 'Perut', 'Punggung bawah', 'Bokong',
  'Paha depan', 'Paha belakang', 'Adduktor', 'Betis', 'Lainnya'
];

// jenis: beban | bb (berat badan, kg = beban tambahan) | bantu (kg = bantuan) | durasi
export const TYPES = {
  beban: 'Beban (kg x repetisi)',
  bb: 'Berat badan (+ beban tambahan)',
  bantu: 'Berat badan dibantu (- bantuan)',
  durasi: 'Durasi (detik)'
};

// [nama, otot utama, otot pendukung, jenis, istirahat detik]
const RAW = [
  ['Bench Press (barbel)', 'Dada', ['Trisep', 'Bahu depan'], 'beban', 150],
  ['Incline Bench Press (barbel)', 'Dada', ['Bahu depan', 'Trisep'], 'beban', 150],
  ['Bench Press (dumbel)', 'Dada', ['Trisep', 'Bahu depan'], 'beban', 120],
  ['Incline Press (dumbel)', 'Dada', ['Bahu depan', 'Trisep'], 'beban', 120],
  ['Chest Press (mesin)', 'Dada', ['Trisep', 'Bahu depan'], 'beban', 90],
  ['Chest Fly (kabel)', 'Dada', ['Bahu depan'], 'beban', 75],
  ['Pec Deck (mesin)', 'Dada', ['Bahu depan'], 'beban', 75],
  ['Push-up', 'Dada', ['Trisep', 'Bahu depan'], 'bb', 90],
  ['Dips', 'Dada', ['Trisep', 'Bahu depan'], 'bb', 120],
  ['Deadlift (barbel)', 'Punggung bawah', ['Paha belakang', 'Bokong', 'Punggung', 'Trapezius', 'Lengan bawah'], 'beban', 180],
  ['Romanian Deadlift (barbel)', 'Paha belakang', ['Bokong', 'Punggung bawah'], 'beban', 150],
  ['Pull-up', 'Punggung', ['Bisep', 'Bahu belakang'], 'bb', 150],
  ['Chin-up', 'Punggung', ['Bisep'], 'bb', 150],
  ['Pull-up dibantu (mesin)', 'Punggung', ['Bisep', 'Bahu belakang'], 'bantu', 120],
  ['Lat Pulldown (kabel)', 'Punggung', ['Bisep', 'Bahu belakang'], 'beban', 120],
  ['Barbell Row', 'Punggung', ['Bahu belakang', 'Bisep', 'Punggung bawah'], 'beban', 120],
  ['Dumbbell Row (satu tangan)', 'Punggung', ['Bahu belakang', 'Bisep'], 'beban', 90],
  ['Seated Cable Row', 'Punggung', ['Bahu belakang', 'Bisep'], 'beban', 90],
  ['T-Bar Row', 'Punggung', ['Bahu belakang', 'Bisep'], 'beban', 120],
  ['Face Pull (kabel)', 'Bahu belakang', ['Trapezius'], 'beban', 60],
  ['Shrug (dumbel)', 'Trapezius', ['Lengan bawah'], 'beban', 75],
  ['Back Extension', 'Punggung bawah', ['Bokong', 'Paha belakang'], 'bb', 75],
  ['Overhead Press (barbel)', 'Bahu depan', ['Trisep', 'Bahu samping'], 'beban', 150],
  ['Shoulder Press (dumbel)', 'Bahu depan', ['Trisep', 'Bahu samping'], 'beban', 120],
  ['Shoulder Press (mesin)', 'Bahu depan', ['Trisep', 'Bahu samping'], 'beban', 90],
  ['Lateral Raise (dumbel)', 'Bahu samping', [], 'beban', 60],
  ['Lateral Raise (kabel)', 'Bahu samping', [], 'beban', 60],
  ['Rear Delt Fly (dumbel)', 'Bahu belakang', [], 'beban', 60],
  ['Reverse Pec Deck (mesin)', 'Bahu belakang', [], 'beban', 60],
  ['Barbell Curl', 'Bisep', ['Lengan bawah'], 'beban', 75],
  ['Dumbbell Curl', 'Bisep', ['Lengan bawah'], 'beban', 75],
  ['Hammer Curl (dumbel)', 'Bisep', ['Lengan bawah'], 'beban', 75],
  ['Preacher Curl', 'Bisep', [], 'beban', 75],
  ['Cable Curl', 'Bisep', [], 'beban', 60],
  ['Triceps Pushdown (kabel)', 'Trisep', [], 'beban', 60],
  ['Overhead Triceps Extension (kabel)', 'Trisep', [], 'beban', 75],
  ['Skull Crusher (barbel EZ)', 'Trisep', [], 'beban', 75],
  ['Close-Grip Bench Press', 'Trisep', ['Dada', 'Bahu depan'], 'beban', 120],
  ['Wrist Curl', 'Lengan bawah', [], 'beban', 60],
  ['Back Squat (barbel)', 'Paha depan', ['Bokong', 'Adduktor', 'Punggung bawah'], 'beban', 180],
  ['Front Squat (barbel)', 'Paha depan', ['Bokong', 'Perut'], 'beban', 180],
  ['Goblet Squat (dumbel)', 'Paha depan', ['Bokong'], 'beban', 90],
  ['Hack Squat (mesin)', 'Paha depan', ['Bokong'], 'beban', 120],
  ['Leg Press (mesin)', 'Paha depan', ['Bokong', 'Adduktor'], 'beban', 120],
  ['Bulgarian Split Squat (dumbel)', 'Paha depan', ['Bokong', 'Adduktor'], 'beban', 90],
  ['Lunge (dumbel)', 'Paha depan', ['Bokong'], 'beban', 90],
  ['Squat berat badan', 'Paha depan', ['Bokong'], 'bb', 60],
  ['Leg Extension (mesin)', 'Paha depan', [], 'beban', 75],
  ['Lying Leg Curl (mesin)', 'Paha belakang', [], 'beban', 75],
  ['Seated Leg Curl (mesin)', 'Paha belakang', [], 'beban', 75],
  ['Hip Thrust (barbel)', 'Bokong', ['Paha belakang'], 'beban', 120],
  ['Adductor (mesin)', 'Adduktor', [], 'beban', 60],
  ['Abductor (mesin)', 'Bokong', [], 'beban', 60],
  ['Standing Calf Raise', 'Betis', [], 'beban', 60],
  ['Seated Calf Raise', 'Betis', [], 'beban', 60],
  ['Plank', 'Perut', [], 'durasi', 60],
  ['Crunch', 'Perut', [], 'bb', 60],
  ['Hanging Leg Raise', 'Perut', ['Lengan bawah'], 'bb', 75],
  ['Cable Crunch', 'Perut', [], 'beban', 60],
  ["Farmer's Walk (dumbel)", 'Lengan bawah', ['Trapezius', 'Perut'], 'durasi', 90],
  // ---- Kalistenik tambahan (b061 dst.) ----
  ['Inverted Row', 'Punggung', ['Bisep', 'Bahu belakang'], 'bb', 90],
  ['Incline Push-up', 'Dada', ['Trisep', 'Bahu depan'], 'bb', 60],
  ['Decline Push-up', 'Dada', ['Bahu depan', 'Trisep'], 'bb', 75],
  ['Diamond Push-up', 'Trisep', ['Dada', 'Bahu depan'], 'bb', 75],
  ['Pike Push-up', 'Bahu depan', ['Trisep'], 'bb', 90],
  ['Handstand Push-up (dinding)', 'Bahu depan', ['Trisep', 'Trapezius'], 'bb', 120],
  ['Archer Push-up', 'Dada', ['Trisep', 'Bahu depan'], 'bb', 90],
  ['Bench Dips', 'Trisep', ['Dada', 'Bahu depan'], 'bb', 75],
  ['Muscle-up', 'Punggung', ['Dada', 'Trisep', 'Bisep'], 'bb', 150],
  ['Dead Hang', 'Lengan bawah', ['Punggung'], 'durasi', 60],
  ['Hanging Knee Raise', 'Perut', ['Lengan bawah'], 'bb', 60],
  ['L-sit', 'Perut', ['Trisep', 'Paha depan'], 'durasi', 75],
  ['Hollow Body Hold', 'Perut', [], 'durasi', 60],
  ['Side Plank', 'Perut', ['Bokong'], 'durasi', 45],
  ['Pistol Squat', 'Paha depan', ['Bokong'], 'bb', 90],
  ['Jump Squat', 'Paha depan', ['Bokong', 'Betis'], 'bb', 75],
  ['Glute Bridge', 'Bokong', ['Paha belakang'], 'bb', 60],
  ['Nordic Curl', 'Paha belakang', [], 'bb', 120],
  ['Burpee', 'Paha depan', ['Dada', 'Bahu depan'], 'bb', 60],
  ['Mountain Climber', 'Perut', ['Bahu depan', 'Paha depan'], 'durasi', 45],
  ['Wall Sit', 'Paha depan', ['Bokong'], 'durasi', 60],
  ['Superman', 'Punggung bawah', ['Bokong'], 'bb', 45],
  ['Lunge berat badan', 'Paha depan', ['Bokong'], 'bb', 60]
];

// Gerakan kalistenik (berat badan): yang lama dan yang baru
const CAL_OLD = ['b008', 'b009', 'b012', 'b013', 'b022', 'b047', 'b056', 'b057', 'b058'];
export const SEED_VERSION = 2;

export const SEED_EXERCISES = RAW.map(([name, primary, secondary, type, rest], i) => {
  const id = 'b' + String(i + 1).padStart(3, '0');
  return { id, name, primary, secondary, type, rest, custom: false, archived: false, seedVer: i >= 60 ? 2 : 1 };
});
export const CAL_IDS = new Set([...CAL_OLD, ...SEED_EXERCISES.filter(e => e.seedVer === 2).map(e => e.id)]);
export const isCal = ex => !!ex && (CAL_IDS.has(ex.id) || !!ex.cal);

export const DEFAULT_SITES = ['Leher', 'Dada', 'Lengan kanan', 'Lengan kiri', 'Pinggang', 'Pinggul', 'Paha kanan', 'Paha kiri', 'Betis kanan', 'Betis kiri'];

export const DEFAULT_SETTINGS = {
  theme: 'auto',      // auto | light | dark
  step: 2.5,          // kenaikan beban per ketukan
  rest: 120,          // istirahat bawaan, detik
  sites: DEFAULT_SITES,
  lastExport: 0,
  seeded: false,
  seedVersion: 0,
  targets: {}        // target harian yang diisi sendiri: sleepH, waterMl, proteinG, kcal, steps
};
