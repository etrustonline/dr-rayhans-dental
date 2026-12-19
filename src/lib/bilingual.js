// "পরামর্শ" and "যা করা হয়েছে" are stored as "বাংলা\n[EN] English".
// The Bangla part always prints; the English part prints only when the prescription has print_en
// (or when there is no Bangla at all, so nothing the doctor wrote is ever left off the sheet).
export const EN_MARK = '\n[EN] '
export function splitBilingual(text = '') {
  const s = String(text || '')
  const i = s.indexOf(EN_MARK)
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + EN_MARK.length)]
}
export const joinBilingual = (bn, en) => (String(en || '').trim() ? `${bn}${EN_MARK}${en}` : bn)
export function printedParts(text, printEn) {
  const [bn, en] = splitBilingual(text)
  const hasBn = bn.trim() !== ''
  return { bn: bn.trim(), en: printEn || !hasBn ? en.trim() : '' }
}
