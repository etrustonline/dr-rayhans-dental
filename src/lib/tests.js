// Tests a dentist asks for, and how the doctor marks each result with one tap (no AI needed):
//   range  -> কম / স্বাভাবিক / বেশি
//   posneg -> নেগেটিভ / পজিটিভ
//   look   -> স্বাভাবিক / সমস্যা আছে (X-rays, ECG, urine, biopsy, culture)
//   group  -> blood group
// parts: a panel is marked value by value (CBC -> Hb, WBC, Platelet, ESR).
export const MARKS = {
  range: [['low', 'কম'], ['normal', 'স্বাভাবিক'], ['high', 'বেশি']],
  posneg: [['neg', 'নেগেটিভ'], ['pos', 'পজিটিভ']],
  look: [['normal', 'স্বাভাবিক'], ['problem', 'সমস্যা আছে']],
  group: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => [g, g]),
}
export const BAD = new Set(['low', 'high', 'pos', 'problem'])

export const TESTS = [
  { name: 'OPG X-ray', type: 'look', alias: ['opg'] },
  { name: 'IOPA X-ray', type: 'look', alias: ['iopa', 'pa x'] },
  { name: 'Bitewing X-ray', type: 'look', alias: ['bitewing'] },
  { name: 'CBCT', type: 'look', alias: ['cbct', 'ct scan'] },
  { name: 'Lateral ceph', type: 'look', alias: ['ceph'] },
  { name: 'CBC', type: 'range', parts: ['Hb', 'WBC', 'Platelet', 'ESR'], alias: ['cbc', 'blood count'] },
  { name: 'Hb%', type: 'range', alias: ['hb', 'hemoglobin', 'haemoglobin'] },
  { name: 'ESR', type: 'range', alias: ['esr'] },
  { name: 'Platelet count', type: 'range', alias: ['platelet'] },
  { name: 'RBS', type: 'range', alias: ['rbs', 'random blood sugar', 'random sugar', 'sugar', 'glucose'] },
  { name: 'FBS', type: 'range', alias: ['fbs', 'fasting'] },
  { name: '2HABF', type: 'range', alias: ['2habf', '2 hours after', 'abf'] },
  { name: 'HbA1c', type: 'range', alias: ['hba1c', 'a1c'] },
  { name: 'BT, CT', type: 'range', parts: ['BT', 'CT'], alias: ['bt', 'ct', 'bleeding time', 'clotting time'] },
  { name: 'PT / INR', type: 'range', parts: ['PT', 'INR'], alias: ['inr', 'prothrombin'] },
  { name: 'S. Creatinine', type: 'range', alias: ['creatinine'] },
  { name: 'SGPT (ALT)', type: 'range', alias: ['sgpt', 'alt'] },
  { name: 'S. Calcium', type: 'range', alias: ['calcium'] },
  { name: 'TSH', type: 'range', alias: ['tsh', 'thyroid'] },
  { name: 'HBsAg', type: 'posneg', alias: ['hbsag', 'hepatitis b'] },
  { name: 'Anti-HCV', type: 'posneg', alias: ['hcv', 'hepatitis c'] },
  { name: 'HIV', type: 'posneg', alias: ['hiv'] },
  { name: 'VDRL', type: 'posneg', alias: ['vdrl'] },
  { name: 'Blood grouping', type: 'group', alias: ['blood group', 'grouping', 'rh'] },
  { name: 'Urine R/E', type: 'look', alias: ['urine'] },
  { name: 'Chest X-ray', type: 'look', alias: ['chest'] },
  { name: 'ECG', type: 'look', alias: ['ecg'] },
  { name: 'Biopsy', type: 'look', alias: ['biopsy', 'histopath'] },
  { name: 'Pus C/S', type: 'look', alias: ['c/s', 'culture'] },
]
export const TEST_NAMES = TESTS.map((t) => t.name)

const norm = (s) => String(s || '').toLowerCase()
// Tests whose name or short name appears in what staff wrote ("CBC + RBS", "opg xray").
export function testsIn(text) {
  const s = norm(text)
  if (!s.trim()) return []
  return TESTS.filter((t) => s.includes(norm(t.name)) || (t.alias || []).some((a) => new RegExp(`(^|[^a-z])${a.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([^a-z]|$)`).test(s)))
}
// One row per value to mark: panels give one row per part.
export const rowsOf = (t) => (t.parts ? t.parts.map((p) => ({ key: p, type: t.type, label: p })) : [{ key: t.name, type: t.type, label: t.name }])
export const markLabel = (type, v) => (MARKS[type] || []).find(([k]) => k === v)?.[1] || v
