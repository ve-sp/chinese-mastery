// Bundles official data (data/official), derived data (data/build) and supplementary
// content (data/content) into static JSON files served from public/data/.
// Run: npm run data:build   (after scripts/pipeline/*.py have produced data/build)
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const OUT = path.join(ROOT, 'public/data')
const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const exists = (p) => fs.existsSync(path.join(ROOT, p))
const write = (name, obj) => {
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(obj))
  console.log('wrote', name, (fs.statSync(path.join(OUT, name)).size / 1024).toFixed(0) + ' KB')
}
fs.mkdirSync(OUT, { recursive: true })

// CC-CEDICT cross-references are written "traditional|simplified[pinyin]".
// The platform is simplified-only, so keep just the simplified form.
// Any segment still containing a traditional-only character (Taiwan notes, etc.) is dropped.
const TRAD_ONLY = (() => {
  const simp = new Set(), trad = new Set()
  for (const line of fs.readFileSync(path.join(ROOT, 'data/raw/cedict.txt'), 'utf8').split('\n')) {
    if (line.startsWith('#')) continue
    const [t, s] = line.split(' ')
    if (!s) continue
    for (const c of s) simp.add(c)
    for (const c of t) trad.add(c)
  }
  return new Set([...trad].filter((c) => !simp.has(c)))
})()
const hasTrad = (s) => [...s].some((c) => TRAD_ONLY.has(c))
const simplifiedOnly = (s) =>
  s
    .replace(/[^\s|\[\],;:()/]+\|([^\s|\[\],;:()/]+)/g, '$1')
    .split('; ')
    .filter((seg) => !hasTrad(seg))
    .join('; ')
const cleanHint = (s) => (s && hasTrad(s) ? s.split(/;\s*/).filter((seg) => !hasTrad(seg)).join('; ') : s)

// ---------- vocabulary ----------
const enriched = rd('data/build/hsk_enriched.json').words
const es = {}
for (const f of ['hsk1', 'hsk2', 'hsk3', 'hsk4_part1', 'hsk4_part2']) {
  const p = `data/content/vocab_es/${f}.json`
  if (exists(p)) for (const w of rd(p)) es[w.seq] = w
}
const toWord = (w) => {
  const e = es[w.seq]
  return {
    id: `h${w.seq}`,
    seq: w.seq,
    h: w.hanzi,
    p: w.pinyin,
    pn: w.pinyinNum,
    pos: w.pos,
    lvl: w.level,
    xl: w.extraLevels,
    sense: w.sense,
    en: simplifiedOnly(w.en.slice(0, 6).join('; ')),
    es: e?.es ?? '',
    esAlt: e?.esAlt ?? [],
    th: e?.theme ?? '',
    ex: e?.examples ?? [],
    mn: e?.mnemonic ?? '',
    fr: w.freqRank,
    z: w.zipf,
  }
}
const core = enriched.filter((w) => ['1', '2', '3', '4'].includes(w.level)).map(toWord)
const adv = enriched.filter((w) => !['1', '2', '3', '4'].includes(w.level)).map(toWord)
write('hsk-core.json', core)
write('hsk-advanced.json', adv)

// ---------- dictionary (CC-CEDICT, simplified only) ----------
const dict = rd('data/build/dictionary.json')
for (const e of dict.entries) e[3] = simplifiedOnly(e[3])
write('dictionary.json', dict)

// ---------- characters ----------
const chars = rd('data/build/characters.json')
const official = rd('data/official/hsk_characters.json')
const recogLevel = {}
for (const [lv, list] of Object.entries(official.recognition)) for (const c of list) recogLevel[c] ??= lv
const writeLevel = {}
for (const [lv, list] of Object.entries(official.writing)) for (const c of list) writeLevel[c] ??= lv
const require = createRequire(import.meta.url)
const hwDir = path.dirname(require.resolve('hanzi-writer-data/package.json'))
const hzOut = path.join(OUT, 'hanzi')
fs.mkdirSync(hzOut, { recursive: true })
const wanted = new Set([...Object.keys(recogLevel), ...Object.keys(writeLevel)])
for (const w of [...core, ...adv]) for (const c of w.h) wanted.add(c)
const charOut = {}
let copied = 0
for (const c of wanted) {
  const info = chars[c]
  const src = path.join(hwDir, `${c}.json`)
  let strokes = 0
  if (fs.existsSync(src)) {
    const data = JSON.parse(fs.readFileSync(src, 'utf8'))
    strokes = data.strokes.length
    fs.copyFileSync(src, path.join(hzOut, `${c}.json`))
    copied++
  }
  if (!info && !strokes) continue
  charOut[c] = {
    c,
    def: cleanHint(info?.def ?? ''),
    py: info?.py ?? [],
    dec: info?.dec ?? '',
    rad: info?.rad ?? '',
    ety: cleanHint(info?.ety ?? ''),
    etyType: info?.etyType ?? '',
    fr: info?.freqRank ?? 0,
    sc: strokes,
    rl: recogLevel[c] ?? '',
    wl: writeLevel[c] ?? '',
  }
}
// Radicals/components referenced in decompositions also get entries (for component pages)
for (const v of Object.values(charOut)) {
  for (const comp of (v.dec || '').replace(/[⿰-⿻？]/g, '')) {
    if (!charOut[comp] && chars[comp]) {
      const i = chars[comp]
      charOut[comp] = { c: comp, def: cleanHint(i.def), py: i.py, dec: i.dec, rad: i.rad, ety: cleanHint(i.ety), etyType: i.etyType, fr: i.freqRank, sc: 0, rl: '', wl: '' }
    }
  }
}
write('characters.json', charOut)
console.log('hanzi-writer stroke files copied:', copied)
write('hsk-characters.json', { recognition: official.recognition, writing: official.writing })

// ---------- grammar ----------
const grammar = []
const lessonFiles = ['hsk1', 'hsk2', 'hsk3', 'hsk4_part1', 'hsk4_part2', 'hsk4_part3']
const lessons = {}
for (const f of lessonFiles) {
  const p = `data/content/grammar/${f}.json`
  if (exists(p)) for (const l of rd(p)) lessons[l.id] = l
}
for (const lv of ['1', '2', '3', '4']) {
  const p = `data/official/hsk${lv}_grammar_index.json`
  if (!exists(p)) continue
  for (const it of rd(p).items) grammar.push({ ...it, level: lv, lesson: lessons[it.id] ?? null })
}
// HSK 5–9: official items only (one per content line of the official table)
const raw = rd('data/official/hsk_grammar_raw.json').levels
for (const lv of ['5', '6', '7-9']) {
  let n = 0
  let cat = ''
  for (const line of raw[lv] ?? []) {
    const t = line.trim()
    if (!t || t.startsWith('类别')) continue
    if (/^[一-鿿“”"]{1,8}$/.test(t)) {
      cat = t
      continue
    }
    n++
    grammar.push({ id: `g${lv === '7-9' ? '7' : lv}-${String(n).padStart(3, '0')}`, level: lv, category: cat, subcategory: '', item: '', official: t, lesson: null })
  }
}
write('grammar.json', grammar)

// ---------- course ----------
const units = rd('data/content/course/hsk4_units.json').units
write('course.json', { units })

// ---------- stories & dialogues ----------
const stories = []
for (const f of ['library', 'units_01_10', 'units_11_20']) {
  const p = `data/content/stories/${f}.json`
  if (exists(p)) stories.push(...rd(p))
}
write('stories.json', stories)
const dialogues = []
for (const f of ['units_01_10', 'units_11_20']) {
  const p = `data/content/dialogues/${f}.json`
  if (exists(p)) dialogues.push(...rd(p))
}
write('dialogues.json', dialogues)

// ---------- placement, listening, writing ----------
write('placement.json', rd('data/content/placement/placement_items.json'))
write('pronunciation.json', rd('data/content/listening/pronunciation.json'))
write('writing.json', rd('data/content/writing/prompts.json'))
const topics = rd('data/official/hsk_topics.json')
const tasks = rd('data/official/hsk_tasks.json')
write('syllabus.json', { topics: topics.levels, tasks: tasks.levels, meta: topics.meta })

// ---------- provenance ----------
const cedictHeader = fs.readFileSync(path.join(ROOT, 'data/raw/cedict.txt'), 'utf8').split('\n').filter((l) => l.startsWith('#!'))
const cedictDate = (cedictHeader.find((l) => l.includes('date=')) || '').split('=')[1] || ''
const provenance = {
  generatedAt: new Date().toISOString(),
  datasets: [
    { id: 'hsk-syllabus', name: 'HSK 考试大纲 (HSK 3.0)', kind: 'oficial', version: '2025-11 (vigente desde 2026-07)', license: 'Documento oficial del 中外语言交流合作中心; uso de referencia/estudio personal', source: 'https://www.chinesetest.cn/syllabus', importDate: fs.statSync(path.join(ROOT, 'data/official/hsk_vocabulary.json')).mtime.toISOString().slice(0, 10), used: 'Vocabulario 1–9, caracteres (lectura y escritura), gramática, temas, tareas' },
    { id: 'cc-cedict', name: 'CC-CEDICT', kind: 'diccionario', version: cedictDate, license: 'CC BY-SA 4.0', source: 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict', importDate: cedictDate.slice(0, 10), used: 'Entradas del diccionario (solo forma simplificada), pinyin y definiciones en inglés' },
    { id: 'makemeahanzi', name: 'Make Me a Hanzi', kind: 'caracteres', version: 'master', license: 'LGPL-3.0 (datos) / Arphic Public License (trazos)', source: 'https://github.com/skishore/makemeahanzi', importDate: '', used: 'Descomposición, radical, pista etimológica' },
    { id: 'hanzi-writer-data', name: 'hanzi-writer-data', kind: 'trazos', version: require('hanzi-writer-data/package.json').version, license: 'Arphic Public License', source: 'https://github.com/chanind/hanzi-writer-data', importDate: '', used: 'Orden y dirección de trazos, número de trazos, animaciones' },
    { id: 'wordfreq', name: 'wordfreq (zh)', kind: 'frecuencia', version: '3.1.1', license: 'Datos CC BY-SA 4.0; código Apache-2.0', source: 'https://github.com/rspeer/wordfreq', importDate: '', used: 'Rango y puntuación Zipf de frecuencia, independiente del nivel HSK' },
    { id: 'es-content', name: 'Contenido educativo complementario', kind: 'complementario', version: '1.0', license: 'Original de Chinese Mastery', source: 'data/content/', importDate: '', used: 'Traducciones al español (generadas por IA y revisables), ejemplos, lecciones de gramática, historias, diálogos, test de nivel. Separado de los datos oficiales.' },
  ],
}
write('provenance.json', provenance)
