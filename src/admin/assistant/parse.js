// Understands short requests such as "limit all trucks in Giza to 60" or "tankers on the ring road to road speed".
// It runs in the browser with fixed rules, so the same words always give the same result.
import { CARGOS } from '../../data/speedRules.js'

const AR_DIGITS = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 }
export const norm = (s) => String(s || '').replace(/[٠-٩]/g, (d) => AR_DIGITS[d]).toLowerCase().replace(/[–—‑-]/g, ' ').replace(/[^\p{L}\p{N}\s/]/gu, ' ').replace(/\s+/g, ' ').trim()
const has = (t, words) => words.some((w) => new RegExp(`(^|\\s)${w}(\\s|$)`).test(t))
const includesPhrase = (t, p) => p && (` ${t} `).includes(` ${p} `)

export const TRUCK_TYPES = ['Tractor unit', 'Tanker', 'Flatbed', 'Refrigerated', 'Box truck', 'Tipper']
const TYPE_WORDS = {
  'Tractor unit': ['tractor', 'tractors', 'tractor unit', 'tractor units', 'trailer', 'trailers'],
  Tanker: ['tanker', 'tankers', 'صهريج', 'صهاريج'],
  Flatbed: ['flatbed', 'flatbeds', 'flat bed'],
  Refrigerated: ['refrigerated', 'reefer', 'reefers', 'fridge', 'مبرد', 'مبردة'],
  'Box truck': ['box truck', 'box trucks', 'box'],
  Tipper: ['tipper', 'tippers', 'dump truck', 'dump trucks', 'قلاب'],
}
const CARGO_WORDS = {
  Petroleum: ['petroleum', 'petrol', 'fuel', 'oil', 'gas', 'diesel', 'بترول', 'وقود'],
  'Chilled food': ['chilled', 'chilled food', 'food', 'frozen', 'cold'],
  'Construction materials': ['construction', 'construction materials', 'cement', 'sand', 'gravel'],
  Containers: ['container', 'containers', 'حاويات'],
  'General goods': ['general goods', 'general', 'goods'],
}
const GOV_ALIASES = { alex: 'alexandria', 'alex.': 'alexandria', 'red sea': 'red sea', sharqia: 'sharqia', sharkia: 'sharqia', menofia: 'monufia', menoufia: 'monufia', '6th october': 'giza', october: 'giza' }

// Words that mean "every truck".
const ALL = ['all', 'every', 'everything', 'everyone', 'fleet', 'whole fleet', 'كل', 'جميع']

export function parse(text, { roads, vehicles }) {
  const t = norm(text)
  const out = { intent: null, where: {}, all: false, kmh: null, road: false, plates: [], verb: false }
  if (!t) return out

  // ---- speed ----
  if (/road speed|road limit|posted limit|speed of the road|سرعة الطريق/.test(t)) out.road = true
  const plateDigits = new Set()
  const plateRe = /\b([a-z]{3}) ?(\d{4})\b/g
  for (let m; (m = plateRe.exec(t));) {
    const plate = `${m[1]} ${m[2]}`.toUpperCase()
    const v = vehicles.find((x) => x.plate === plate)
    if (v) { out.plates.push(v.id); plateDigits.add(m[2]) }
  }
  const nums = [...t.matchAll(/\b(\d{2,3})\b/g)].map((m) => +m[1]).filter((n) => n >= 10 && n <= 140)
  if (nums.length) out.kmh = nums[nums.length - 1]

  // ---- which trucks ----
  if (has(t, ALL) || /all (the )?(trucks|vehicles|cars)/.test(t)) out.all = true
  const govs = roads.filter((r) => r.level === 'gov')
  const gov = []
  for (const g of govs) {
    const names = [norm(g.name), norm(g.nameAr)]
    if (names.some((n) => includesPhrase(t, n))) gov.push(g.id)
  }
  for (const [alias, name] of Object.entries(GOV_ALIASES)) {
    const g = govs.find((x) => norm(x.name) === name)
    if (g && includesPhrase(t, alias) && !gov.includes(g.id)) gov.push(g.id)
  }
  const road = []
  for (const r of roads.filter((x) => x.level === 'street' || x.level === 'branch')) {
    const n = norm(r.name), short = n.replace(/ (road|street|corniche)$/, '')
    if (includesPhrase(t, n) || (short.split(' ').length > 1 && includesPhrase(t, short)) || includesPhrase(t, norm(r.nameAr))) road.push(r.id)
  }
  // A road named after a governorate ("Cairo–Alex road") should not also pick the governorate.
  const govFromRoad = gov.filter((gid) => road.some((rid) => rid.startsWith(gid)) && !/governorate|محافظة/.test(t))
  out.where.gov = gov.filter((g) => !govFromRoad.includes(g) || !road.length)
  out.where.road = road
  out.where.type = TRUCK_TYPES.filter((ty) => TYPE_WORDS[ty].some((w) => includesPhrase(t, w)))
  out.where.cargo = CARGOS.filter((c) => CARGO_WORDS[c].some((w) => includesPhrase(t, w)))
  if (out.plates.length) out.where.trucks = out.plates

  // ---- what to do ----
  const scope = Object.values(out.where).some((x) => x?.length) || out.all
  if (/(who|which|any|show|list).*(speeding|fast|over)|speeding now|over the limit|مسرع/.test(t)) out.intent = 'speeding'
  else if (/\b(remove|lift|cancel|delete|clear|unlimit|drop|stop limiting|الغ|احذف)/.test(t)) out.intent = 'remove'
  else if (/\b(limit|cap|slow|restrict|max|maximum|lock|hold|speed)\b/.test(t) || /حدد|حد السرعة|سرعة/.test(t)) { out.intent = 'limit'; out.verb = true }
  else if ((out.kmh || out.road) && scope) out.intent = 'limit'
  else if (/\b(group limits?|rules?)\b/.test(t)) out.intent = 'rules'
  else if (/\b(import|upload|add)\b.*\b(vehicle|vehicles|truck|trucks)\b/.test(t)) out.intent = 'import-vehicles'
  else if (/\b(import|upload|add)\b.*\b(driver|drivers)\b/.test(t)) out.intent = 'import-drivers'
  else if (/\btemplate/.test(t)) out.intent = /driver/.test(t) ? 'template-drivers' : /vehicle|truck/.test(t) ? 'template-vehicles' : 'templates'
  else if (scope) out.intent = 'limit'
  // "import vehicles" beats "limit" when the speed words are missing
  if (out.intent === 'limit' && /\b(import|upload)\b/.test(t)) out.intent = /driver/.test(t) ? 'import-drivers' : 'import-vehicles'
  return out
}

export const hasScope = (d) => d.all || Object.values(d.where || {}).some((x) => x?.length)
