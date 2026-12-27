import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkle, PaperPlaneRight, Minus, ArrowCounterClockwise, Check, MagnifyingGlass, FileArrowUp, DownloadSimple, Path, Truck, IdentificationCard, WarningCircle, CaretRight } from '@phosphor-icons/react'
import { SpeedLimitIcon as Speedometer } from '../../ds/icons.jsx'
import { useFleet, SPEED_MIN, SPEED_MAX } from '../../data/store.jsx'
import { CARGOS, ruleMatches, ruleLabel, cargoOf, CARGO_BY_TYPE, whereKey } from '../../data/speedRules.js'
import { useLiveVehicles } from '../shared.jsx'
import { parse, hasScope, norm, TRUCK_TYPES } from './parse.js'
import { makeXlsx, readSheet, excelDate, download } from './sheet.js'

const SPEEDS = [40, 50, 60, 70, 80, 90, 100]
const MAKES = ['Mercedes-Benz', 'Volvo', 'MAN', 'Scania', 'DAF', 'Iveco']
const CITIES = ['Cairo', 'Giza', 'Alexandria', 'Suez', 'Port Said', 'Ismailia', 'Tanta', 'Mansoura', 'Assiut']
const VEH_COLS = ['Plate number', 'Vehicle type', 'Manufacturer', 'Model', 'Year', 'Cargo']
const DRV_COLS = ['Full name', 'Mobile number', 'National ID', 'License number', 'License expiry (YYYY-MM-DD)', 'City']
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const listNames = (xs, max = 4) => xs.length <= max ? xs.join(', ') : `${xs.slice(0, max).join(', ')} and ${xs.length - max} more`

let seq = 0
const msg = (from, text, card) => ({ id: `m${++seq}-${Math.random().toString(36).slice(2, 8)}`, from, text, card })

// One chat panel for both consoles. The operator one sets speed limits; the Config one imports vehicles and drivers.
export function Assistant({ area }) {
  const ops = area !== 'super'
  const { db, actions } = useFleet()
  const vehicles = useLiveVehicles()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState(() => [hello()])
  const draft = useRef(null) // the speed limit being put together
  const live = useRef({})
  live.current = { db, vehicles }
  const scroller = useRef(null)
  const inputRef = useRef(null)
  const panelId = useId()

  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' }) }, [msgs, open])
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 50) }, [open])

  function hello() {
    return msg('bot', ops
      ? 'Hi! Tell me what to limit, for example “Limit all trucks in Giza to 60”. If something is missing, I’ll ask.'
      : 'Hi! I can add vehicles and drivers from an Excel sheet. Download a template, fill it in, then upload it here.',
    { kind: 'suggest', items: suggestions() })
  }
  function suggestions() {
    return ops ? [
      { label: 'Limit speed', icon: Speedometer, run: () => say('Limit speed', () => step({ where: {}, all: false, kmh: null, road: false })) },
      { label: 'Who is speeding now?', icon: WarningCircle, run: () => say('Who is speeding now?', speeders) },
      { label: 'Hold speeders to road speed', icon: Path, run: () => say('Hold speeders to road speed', () => speeders(true)) },
      { label: 'Show group limits', icon: Truck, run: () => say('Show group limits', rules) },
    ] : [
      { label: 'Import vehicles from Excel', icon: FileArrowUp, run: () => say('Import vehicles from Excel', () => askFile('vehicles')) },
      { label: 'Import drivers from Excel', icon: FileArrowUp, run: () => say('Import drivers from Excel', () => askFile('drivers')) },
      { label: 'Vehicle template', icon: DownloadSimple, run: () => say('Download the vehicle template', () => template('vehicles')) },
      { label: 'Driver template', icon: DownloadSimple, run: () => say('Download the driver template', () => template('drivers')) },
    ]
  }

  const push = (...m) => setMsgs((x) => [...x, ...m])
  const bot = (text, card) => push(msg('bot', text, card))
  // close every question that is still open, so only the newest one can be answered
  const settle = () => setMsgs((x) => x.map((m) => m.card && !m.used && m.card.kind !== 'suggest' ? { ...m, used: 'skipped' } : m))
  const say = (text, then) => { settle(); push(msg('me', text)); setTimeout(then, 280) }
  const markUsed = (id, used) => setMsgs((x) => x.map((m) => m.id === id ? { ...m, used } : m))
  const more = () => bot('Anything else?', { kind: 'suggest', items: suggestions() })

  // ---------- speed limits ----------
  const govs = () => live.current.db.roads.filter((r) => r.level === 'gov')
  const roadById = (id) => live.current.db.roads.find((r) => r.id === id)
  const cleanWhere = (d) => Object.fromEntries(Object.entries(d.where || {}).filter(([, v]) => v?.length))
  const matching = (where) => live.current.vehicles.filter((v) => v.status !== 'inactive' && ruleMatches({ where }, v, v.live?.place))

  function step(d) {
    draft.current = d
    if (!hasScope(d)) return askScope(d)
    if (d.kmh == null && !d.road) return askSpeed(d)
    if (!d.road && (d.kmh < SPEED_MIN || d.kmh > SPEED_MAX)) {
      bot(`${d.kmh} km/h is outside what a black box can hold (${SPEED_MIN}–${SPEED_MAX} km/h).`)
      return askSpeed({ ...d, kmh: null })
    }
    confirmLimit(d)
  }

  function askScope(d) {
    const n = matching({}).length
    bot('Which trucks should I limit?', {
      kind: 'pick', single: true,
      options: [
        { value: 'all', label: 'All trucks', sub: plural(n, 'truck') },
        { value: 'gov', label: 'Trucks in a governorate', sub: 'Holds them while they are there' },
        { value: 'road', label: 'Trucks on a road', sub: 'Holds them while they are on it' },
        { value: 'type', label: 'A truck type', sub: 'Tankers, tippers…' },
        { value: 'cargo', label: 'A cargo', sub: 'Petroleum, chilled food…' },
        { value: 'trucks', label: 'Chosen trucks', sub: 'Pick plates' },
      ],
      onDone: ([k]) => k === 'all' ? step({ ...d, all: true }) : askValues(d, k),
    })
  }

  function askValues(d, kind) {
    const vs = live.current.vehicles
    const there = (fn) => vs.filter((v) => v.status === 'on_trip' && fn(v)).length
    let options, q
    if (kind === 'gov') {
      q = 'Which governorates?'
      options = govs().map((g) => ({ value: g.id, label: g.name, n: there((v) => v.live?.place?.gov === g.id) }))
        .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).map((o) => ({ ...o, sub: o.n ? `${plural(o.n, 'truck')} there now` : 'No trucks there now' }))
    } else if (kind === 'road') {
      q = 'Which roads?'
      options = live.current.db.roads.filter((r) => r.level === 'street' || r.level === 'branch')
        .map((r) => ({ value: r.id, label: r.name, n: there((v) => v.live?.place?.roads?.includes(r.id)), gov: roadById(r.id.slice(0, 5))?.name }))
        .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).map((o) => ({ ...o, sub: `${o.gov}${o.n ? ` · ${plural(o.n, 'truck')} on it now` : ''}` }))
    } else if (kind === 'type') {
      q = 'Which truck types?'
      options = TRUCK_TYPES.map((t) => ({ value: t, label: t, sub: plural(vs.filter((v) => v.type === t).length, 'truck') }))
    } else if (kind === 'cargo') {
      q = 'Which cargo?'
      options = CARGOS.map((c) => ({ value: c, label: c, sub: plural(vs.filter((v) => cargoOf(v) === c).length, 'truck') }))
    } else {
      q = 'Which trucks?'
      options = vs.filter((v) => v.status !== 'inactive').map((v) => ({ value: v.id, label: v.plate, sub: `${v.make} ${v.model}${v.live?.motion === 'moving' ? ` · ${v.live.speed} km/h` : ''}` }))
    }
    bot(q, { kind: 'pick', options, search: options.length > 8, onDone: (vals) => step({ ...d, all: false, where: { ...d.where, [kind]: vals } }) })
  }

  function askSpeed(d) {
    const fixedOnly = !d.where?.trucks?.length && !d.all && hasScope(d) // group rules hold one number
    bot('What speed?', {
      kind: 'pick', single: true, cols: 4,
      options: [{ value: 'road', label: 'Road', sub: 'speed' }, ...SPEEDS.map((k) => ({ value: k, label: `${k}`, sub: 'km/h' }))],
      note: fixedOnly ? 'Road speed is set truck by truck, for the trucks that match right now.' : null,
      onDone: ([k]) => step(k === 'road' ? { ...d, road: true, kmh: null } : { ...d, road: false, kmh: k }),
    })
  }

  function confirmLimit(d) {
    const where = d.all ? {} : cleanWhere(d)
    const trucks = matching(where)
    const label = ruleLabel({ where }, live.current.db.roads, live.current.vehicles)
    const standing = !!(where.gov?.length || where.road?.length)
    const onlyTrucks = Object.keys(where).length === 1 && where.trucks
    const old = !d.road && !onlyTrucks && live.current.db.speedRules.find((r) => whereKey(r.where) === whereKey(where))
    const speedTxt = d.road ? 'road speed' : `${d.kmh} km/h`
    const facts = [
      trucks.length ? `${plural(trucks.length, 'truck')} ${standing ? 'there now' : trucks.length === 1 ? 'matches' : 'match'}: ${listNames(trucks.map((v) => v.plate))}` : standing ? 'No trucks are there right now.' : 'No trucks match right now.',
      standing && !d.road && 'It also holds any truck that drives in later, and lets go when it leaves.',
      d.road && !onlyTrucks && 'Road speed is set on each of these trucks, so trucks that arrive later are not included.',
      old && `This replaces the current limit of ${old.kmh} km/h.`,
    ].filter(Boolean)
    bot(`Limit ${label.replace(/^All trucks/, 'all trucks')} to ${speedTxt}?`, {
      kind: 'confirm', facts,
      actions: [
        { label: `Apply ${d.road ? 'road speed' : `${d.kmh} km/h`}`, primary: true, disabled: d.road && !trucks.length, run: () => applyLimit(d, where, trucks, label) },
        { label: 'Change speed', run: () => askSpeed({ ...d, kmh: null, road: false }) },
        { label: 'Change trucks', run: () => askScope({ ...d, where: {}, all: false }) },
        { label: 'Cancel', run: () => { draft.current = null; bot('Okay, nothing changed.', { kind: 'suggest', items: suggestions() }) } },
      ],
    })
  }

  function applyLimit(d, where, trucks, label) {
    const onlyTrucks = Object.keys(where).length === 1 && where.trucks
    if (d.road) actions.bulkSetSpeedLimit(trucks.map((v) => v.id), { mode: 'road' })
    else if (onlyTrucks) actions.bulkSetSpeedLimit(where.trucks, { mode: 'fixed', kmh: d.kmh })
    else actions.saveSpeedRule({ where, kmh: d.kmh })
    draft.current = null
    bot(`Done. ${label} ${trucks.length === 1 && onlyTrucks ? 'is' : 'are'} limited to ${d.road ? 'road speed' : `${d.kmh} km/h`}. The black boxes confirm within a few seconds${onlyTrucks || d.road ? '' : ', and drivers get a notice'}.`, {
      kind: 'suggest', items: [{ label: 'Open Speed limits', icon: Speedometer, run: () => nav('/admin/speed-limits') }, ...suggestions().slice(0, 2)],
    })
  }

  function speeders(hold) {
    const list = live.current.vehicles.filter((v) => v.live?.motion === 'moving' && v.live.speed > v.live.roadLimit).sort((a, b) => (b.live.speed - b.live.roadLimit) - (a.live.speed - a.live.roadLimit))
    if (!list.length) return bot('Nobody is over the road’s limit right now.', { kind: 'suggest', items: suggestions() })
    const holdable = list.filter((v) => v.speedLimit?.mode !== 'road' || v.speedLimit?.status !== 'applied')
    const rows = list.map((v) => ({ id: v.id, plate: v.plate, speed: v.live.speed, limit: v.live.roadLimit }))
    const run = () => { actions.bulkSetSpeedLimit(holdable.map((v) => v.id), { mode: 'road' }); bot(`Done. ${plural(holdable.length, 'truck')} will follow each road’s limit once the black box confirms.`, { kind: 'suggest', items: suggestions() }) }
    if (hold) return bot(`Hold ${plural(holdable.length, 'speeding truck')} to road speed?`, { kind: 'confirm', rows, facts: ['Each truck slows down gradually to the limit of the road it is on.'], actions: [{ label: 'Hold to road speed', primary: true, run }, { label: 'Cancel', run: () => bot('Okay, nothing changed.', { kind: 'suggest', items: suggestions() }) }] })
    bot(`${plural(list.length, 'truck is', 'trucks are')} over the road’s limit right now.`, {
      kind: 'confirm', rows,
      actions: [
        { label: 'Hold all to road speed', primary: true, run },
        { label: 'Choose a speed', run: () => askSpeed({ where: { trucks: list.map((v) => v.id) }, all: false, kmh: null, road: false }) },
      ],
    })
  }

  function rules(filter) {
    const all = live.current.db.speedRules
    if (!all.length) return bot('There are no group limits yet.', { kind: 'suggest', items: suggestions() })
    const name = (r) => ruleLabel(r, live.current.db.roads, live.current.vehicles)
    if (filter === 'remove') {
      return bot('Which group limits should I remove?', {
        kind: 'pick', options: all.map((r) => ({ value: r.id, label: name(r), sub: `${r.kmh} km/h` })),
        onDone: (ids) => bot(`Remove ${plural(ids.length, 'group limit')}?`, {
          kind: 'confirm', facts: [...ids.map((id) => `${name(all.find((r) => r.id === id))} · ${all.find((r) => r.id === id).kmh} km/h`), 'Trucks it holds go back to their own limit, if they have one.'],
          actions: [{ label: `Remove ${ids.length === 1 ? 'it' : 'them'}`, primary: true, danger: true, run: () => { ids.forEach((id) => actions.removeSpeedRule(id)); bot(`Removed ${plural(ids.length, 'group limit')}.`, { kind: 'suggest', items: suggestions() }) } },
            { label: 'Cancel', run: () => bot('Okay, nothing changed.', { kind: 'suggest', items: suggestions() }) }],
        }),
      })
    }
    bot(`You have ${plural(all.length, 'group limit')}.`, {
      kind: 'confirm', facts: all.map((r) => `${name(r)} · ${r.kmh} km/h`),
      actions: [{ label: 'Add a limit', primary: true, run: () => step({ where: {}, all: false, kmh: null, road: false }) }, { label: 'Remove a limit', run: () => rules('remove') }],
    })
  }

  // ---------- Config: Excel ----------
  function template(kind) {
    const veh = kind === 'vehicles'
    download(makeXlsx(veh ? 'Vehicles' : 'Drivers', [veh ? VEH_COLS : DRV_COLS], veh ? [16, 16, 16, 18, 8, 22] : [24, 16, 16, 16, 26, 14]), `blackbox-${kind}-template.xlsx`)
    bot(`The ${veh ? 'vehicle' : 'driver'} template is downloading. Fill in one ${veh ? 'truck' : 'driver'} per row, then upload it here.`, {
      kind: 'guide', lines: veh
        ? ['Plate number: 3 letters, a space, 4 digits (QSN 4821)', `Vehicle type: ${TRUCK_TYPES.join(', ')}`, `Manufacturer: ${MAKES.join(', ')}`, 'Year and Cargo are optional']
        : ['Mobile number: an Egyptian mobile, e.g. 010 1234 5678', 'National ID: 14 digits (optional)', 'License expiry: YYYY-MM-DD (optional)', 'Each driver gets an SMS invite to finish their profile'],
      after: { label: `Upload ${kind}`, run: () => askFile(kind) },
    })
  }

  function askFile(kind) {
    bot(`Upload the ${kind === 'vehicles' ? 'vehicle' : 'driver'} sheet (.xlsx or .csv). I’ll check every row before saving anything.`, {
      kind: 'upload', fileKind: kind, onFile: (f) => readFile(kind, f), onTemplate: () => template(kind),
    })
  }

  async function readFile(kind, file) {
    push(msg('me', `📎 ${file.name}`))
    let rows
    try { rows = await readSheet(file) } catch (e) { return bot(e.message || 'I couldn’t read that file.', { kind: 'suggest', items: [{ label: 'Try another file', icon: FileArrowUp, run: () => askFile(kind) }, { label: 'Get the template', icon: DownloadSimple, run: () => template(kind) }] }) }
    const head = (rows[0] || []).map((h) => norm(h))
    const find = (...words) => head.findIndex((h) => words.some((w) => h.includes(w)))
    const veh = kind === 'vehicles'
    const map = veh
      ? { plate: find('plate'), type: find('type'), make: find('manufacturer', 'make', 'brand'), model: find('model'), year: find('year'), cargo: find('cargo', 'load') }
      : { name: find('name'), phone: find('mobile', 'phone'), nid: find('national'), lic: find('license number', 'licence number'), exp: find('expiry', 'expire'), city: find('city') }
    const must = veh ? [['plate', 'Plate number'], ['model', 'Model']] : [['name', 'Full name'], ['phone', 'Mobile number']]
    const missingCols = must.filter(([k]) => map[k] < 0).map(([, l]) => l)
    if (missingCols.length) return bot(`I couldn’t find the ${listNames(missingCols)} column${missingCols.length > 1 ? 's' : ''} in this sheet. The first row should hold the column names, like the template.`, { kind: 'suggest', items: [{ label: 'Get the template', icon: DownloadSimple, run: () => template(kind) }, { label: 'Try another file', icon: FileArrowUp, run: () => askFile(kind) }] })
    const body = rows.slice(1).map((r, i) => ({ row: i + 2, cells: r })).filter((r) => r.cells.some((c) => String(c ?? '').trim()))
    if (!body.length) return bot('The sheet has column names but no rows yet.', { kind: 'suggest', items: [{ label: 'Try another file', icon: FileArrowUp, run: () => askFile(kind) }] })
    const get = (r, k) => map[k] >= 0 ? String(r.cells[map[k]] ?? '').trim() : ''
    const recs = veh ? checkVehicles(body, get) : checkDrivers(body, get)
    fillGaps(kind, recs)
  }

  function checkVehicles(body, get) {
    const taken = new Set(live.current.db.vehicles.map((v) => v.plate)), seen = new Set()
    return body.map((r) => {
      const issues = []
      let plate = get(r, 'plate').toUpperCase().replace(/\s+/g, '').replace(/^([A-Z]{3})(\d{4})$/, '$1 $2')
      if (!/^[A-Z]{3} \d{4}$/.test(plate)) issues.push(plate ? `plate “${get(r, 'plate')}” should look like QSN 4821` : 'no plate number')
      else if (taken.has(plate)) issues.push(`${plate} is already in the fleet`)
      else if (seen.has(plate)) issues.push(`${plate} appears twice in the sheet`)
      seen.add(plate)
      const tRaw = norm(get(r, 'type')), type = tRaw ? TRUCK_TYPES.find((t) => norm(t) === tRaw || norm(t).startsWith(tRaw.replace(/s$/, ''))) || null : null
      const mRaw = norm(get(r, 'make')), make = mRaw ? MAKES.find((m) => norm(m).startsWith(mRaw.split(' ')[0])) : null
      const model = get(r, 'model')
      if (!model) issues.push('no model')
      const yRaw = get(r, 'year'), year = yRaw ? Number(yRaw) : null
      if (yRaw && !(Number.isInteger(year) && year >= 1990 && year <= new Date().getFullYear() + 1)) issues.push(`year “${yRaw}” is not a valid year`)
      const cRaw = norm(get(r, 'cargo')), cargo = cRaw ? CARGOS.find((c) => norm(c).startsWith(cRaw.split(' ')[0])) : null
      return { row: r.row, issues, data: { plate, type, make, model, year, cargo }, label: plate, unknown: { type: !type && tRaw ? get(r, 'type') : null, make: !make && mRaw ? get(r, 'make') : null } }
    })
  }

  function checkDrivers(body, get) {
    const taken = new Set(live.current.db.drivers.map((d) => d.phone.replace(/\D/g, ''))), seen = new Set()
    return body.map((r) => {
      const issues = []
      const name = get(r, 'name').replace(/\s+/g, ' ')
      if (name.length < 3) issues.push(name ? `name “${name}” is too short` : 'no name')
      let digits = get(r, 'phone').replace(/\D/g, '').replace(/^(0020|20)(?=1)/, '')
      if (/^1[0125]\d{8}$/.test(digits)) digits = `0${digits}`
      const phone = /^01[0125]\d{8}$/.test(digits) ? `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}` : null
      if (!phone) issues.push(get(r, 'phone') ? `mobile “${get(r, 'phone')}” is not an Egyptian mobile number` : 'no mobile number')
      else if (taken.has(digits)) issues.push(`${phone} already belongs to a driver`)
      else if (seen.has(digits)) issues.push(`${phone} appears twice in the sheet`)
      seen.add(digits)
      const nid = get(r, 'nid').replace(/\s/g, '')
      if (nid && !/^\d{14}$/.test(nid)) issues.push('national ID should be 14 digits')
      const exp = excelDate(map0(r, get, 'exp'))
      if (exp === 'bad') issues.push(`license expiry “${get(r, 'exp')}” should be YYYY-MM-DD`)
      const city = get(r, 'city')
      return { row: r.row, issues, data: { name, phone, nationalId: nid || null, licenseNumber: get(r, 'lic') || null, licenseExpiry: exp && exp !== 'bad' ? Date.parse(exp) : null, city: city ? (CITIES.find((c) => norm(c) === norm(city)) || city) : null }, label: name || `Row ${r.row}` }
    })
  }
  // dates come through as numbers, so read the raw cell for the expiry column
  const map0 = (r, get, k) => { const v = get(r, k); return /^\d+(\.\d+)?$/.test(v) ? Number(v) : v }

  // Ask for what is missing, one question at a time, then show the summary.
  function fillGaps(kind, recs) {
    const ok = recs.filter((r) => !r.issues.length)
    const ask = (field, q, options, extra = []) => {
      const gaps = ok.filter((r) => r.data[field] == null)
      if (!gaps.length) return false
      const unknown = [...new Set(gaps.map((r) => r.unknown?.[field]).filter(Boolean))]
      bot(`${plural(gaps.length, 'row')} ${gaps.length === 1 ? 'has' : 'have'} no ${q}${unknown.length ? ` I recognise (“${listNames(unknown, 2)}”)` : ''}: ${listNames(gaps.map((r) => `row ${r.row}`), 5)}. What should I use?`, {
        kind: 'pick', single: true, options: [...options.map((o) => ({ value: o, label: o })), ...extra],
        onDone: ([v]) => {
          gaps.forEach((r) => { if (v === '__skip') r.issues.push(`no ${q}`); else if (v !== '__empty') r.data[field] = v })
          if (v === '__empty') gaps.forEach((r) => { r.data[field] = '' })
          fillGaps(kind, recs)
        },
      })
      return true
    }
    if (kind === 'vehicles') {
      if (ask('type', 'vehicle type', TRUCK_TYPES, [{ value: '__skip', label: 'Skip these rows', sub: 'Leave them out' }])) return
      if (ask('make', 'manufacturer', MAKES, [{ value: '__skip', label: 'Skip these rows', sub: 'Leave them out' }])) return
    } else if (ask('city', 'city', CITIES, [{ value: '__empty', label: 'Leave it empty', sub: 'Drivers can add it' }])) return
    summary(kind, recs)
  }

  function summary(kind, recs) {
    const veh = kind === 'vehicles'
    const ok = recs.filter((r) => !r.issues.length), bad = recs.filter((r) => r.issues.length)
    const rows = ok.map((r) => veh
      ? { id: r.row, plate: r.data.plate, sub: `${r.data.type} · ${r.data.make} ${r.data.model}${r.data.year ? ` · ${r.data.year}` : ''}` }
      : { id: r.row, plate: r.data.name, sub: `${r.data.phone}${r.data.city ? ` · ${r.data.city}` : ''}` })
    const save = () => {
      if (veh) actions.importVehicles(ok.map((r) => ({ plate: r.data.plate, type: r.data.type, make: r.data.make, model: r.data.model, ...(r.data.year ? { year: r.data.year } : {}), cargo: r.data.cargo || CARGO_BY_TYPE[r.data.type] })))
      else actions.importDrivers(ok.map((r) => r.data))
      bot(veh ? `Saved ${plural(ok.length, 'vehicle')}. Each one needs a black box before drivers can start trips.` : `Saved ${plural(ok.length, 'driver')}. Each one gets an SMS invite to finish their profile.`, {
        kind: 'suggest', items: [{ label: veh ? 'Open vehicles' : 'Open drivers', icon: veh ? Truck : IdentificationCard, run: () => nav(veh ? '/config/vehicles' : '/config/drivers') }, ...suggestions().slice(0, 2)],
      })
    }
    if (!ok.length) return bot(`None of the ${plural(recs.length, 'row')} can be saved yet.`, { kind: 'issues', bad, actions: [{ label: 'Upload a fixed sheet', primary: true, run: () => askFile(kind) }] })
    bot(`${plural(ok.length, veh ? 'vehicle is' : 'driver is', veh ? 'vehicles are' : 'drivers are')} ready to save${bad.length ? `, and ${plural(bad.length, 'row')} need${bad.length === 1 ? 's' : ''} fixing` : ''}.`, {
      kind: 'confirm', rows, bad,
      actions: [{ label: `Save ${plural(ok.length, veh ? 'vehicle' : 'driver')}`, primary: true, run: save }, { label: 'Upload again', run: () => askFile(kind) }, { label: 'Cancel', run: () => bot('Okay, nothing was saved.', { kind: 'suggest', items: suggestions() }) }],
    })
  }

  // ---------- typing ----------
  function send(e) {
    e?.preventDefault()
    const text = input.trim()
    if (!text) return
    setInput('')
    settle()
    push(msg('me', text))
    setTimeout(() => understand(text), 280)
  }

  function understand(text) {
    const p = parse(text, live.current.db)
    if (!ops) {
      if (p.intent === 'import-vehicles') return askFile('vehicles')
      if (p.intent === 'import-drivers') return askFile('drivers')
      if (p.intent === 'template-vehicles') return template('vehicles')
      if (p.intent === 'template-drivers') return template('drivers')
      if (p.intent === 'templates') { template('vehicles'); return template('drivers') }
      if (['limit', 'speeding', 'remove', 'rules'].includes(p.intent)) return bot('Speed limits are set in the Operator console.', { kind: 'suggest', items: [{ label: 'Open Speed limits', icon: Speedometer, run: () => nav('/admin/speed-limits') }] })
      return bot('I can add vehicles and drivers from an Excel sheet, and give you empty templates.', { kind: 'suggest', items: suggestions() })
    }
    const d = draft.current
    const fill = { ...(d || { where: {}, all: false, kmh: null, road: false }) }
    const scope = hasScope(p)
    // an answer to the question that is open: "60", "Giza", "road speed"
    if (d && !p.verb && (!p.intent || p.intent === 'limit') && (scope || p.kmh != null || p.road)) {
      if (scope) { fill.where = Object.fromEntries(Object.entries(p.where).filter(([, v]) => v?.length)); fill.all = p.all && !Object.keys(fill.where).length }
      if (p.road) { fill.road = true; fill.kmh = null } else if (p.kmh != null) { fill.kmh = p.kmh; fill.road = false }
      return step(fill)
    }
    if (p.intent === 'speeding') return speeders(/road|hold/.test(norm(text)))
    if (p.intent === 'remove') return rules('remove')
    if (p.intent === 'rules') return rules()
    if (p.intent === 'limit') {
      const where = Object.fromEntries(Object.entries(p.where).filter(([, v]) => v?.length))
      return step({ where, all: p.all && !Object.keys(where).length, kmh: p.road ? null : p.kmh, road: p.road })
    }
    if (p.intent?.startsWith('import') || p.intent?.startsWith('template')) return bot('Vehicles and drivers are added in the Config console.', { kind: 'suggest', items: [{ label: 'Open Config', icon: Truck, run: () => nav('/config/vehicles') }] })
    bot('I didn’t catch that. I can limit speeds for trucks, a type, a cargo, a road or a governorate, and find who is speeding. Try “Limit tankers to 70”.', { kind: 'suggest', items: suggestions() })
  }

  const restart = () => { draft.current = null; setMsgs([hello()]) }

  return (
    <>
      <button type="button" className={`as-launch ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={panelId}>
        <Sparkle size={18} /><span>Assistant</span>
      </button>
      {open && (
        <section id={panelId} className="as-panel" role="dialog" aria-label="Assistant" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
          <header className="as-head">
            <span className="as-av"><Sparkle size={18} /></span>
            <div className="as-title"><b>Assistant</b><span>{ops ? 'Speed limits and speeders' : 'Vehicles and drivers'}</span></div>
            <button type="button" className="as-ib" onClick={restart} title="New chat" aria-label="New chat"><ArrowCounterClockwise size={17} /></button>
            <button type="button" className="as-ib" onClick={() => setOpen(false)} title="Minimise" aria-label="Minimise"><Minus size={17} /></button>
          </header>
          <div className="as-body" ref={scroller} role="log" aria-live="polite">
            {msgs.map((m) => <Bubble key={m.id} m={m} markUsed={markUsed} say={say} />)}
          </div>
          <form className="as-input" onSubmit={send}>
            <textarea ref={inputRef} rows={1} value={input} placeholder={ops ? 'e.g. Limit all trucks in Giza to 60' : 'e.g. Import drivers'} aria-label="Message"
              onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e) }} />
            <button type="submit" className="as-send" disabled={!input.trim()} aria-label="Send"><PaperPlaneRight size={17} /></button>
          </form>
        </section>
      )}
    </>
  )
}

function Bubble({ m, markUsed, say }) {
  const c = m.card
  const done = !!m.used
  return (
    <div className={`as-msg ${m.from}`}>
      {m.text && <div className="as-text">{m.text}</div>}
      {c?.kind === 'suggest' && (
        <div className="as-sugs">
          {c.items.map((s) => <button key={s.label} type="button" className="as-sug" onClick={s.run}><span className="as-sug-ic">{s.icon && <s.icon size={16} />}</span><span className="as-sug-t">{s.label}</span><CaretRight size={14} className="as-sug-go" /></button>)}
        </div>
      )}
      {c?.kind === 'pick' && <Pick c={c} done={done} used={m.used} onDone={(vals, labels) => { markUsed(m.id, labels.join(', ')); say(labels.join(', '), () => c.onDone(vals)) }} />}
      {(c?.kind === 'confirm' || c?.kind === 'issues') && (
        <div className={`as-card ${done ? 'done' : ''}`}>
          {c.rows?.length > 0 && (
            <ul className="as-rows">
              {c.rows.slice(0, 8).map((r) => <li key={r.id}><b className="tnum">{r.plate}</b>{r.speed != null ? <span className="tnum as-over">{r.speed}<small>/{r.limit}</small></span> : <span className="subtle">{r.sub}</span>}</li>)}
              {c.rows.length > 8 && <li className="subtle">and {c.rows.length - 8} more</li>}
            </ul>
          )}
          {c.facts?.length > 0 && <ul className="as-facts">{c.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>}
          {c.bad?.length > 0 && (
            <div className="as-bad">
              <div className="as-bad-h"><WarningCircle size={15} />{c.bad.length === 1 ? '1 row won’t be saved' : `${c.bad.length} rows won’t be saved`}</div>
              <ul>{c.bad.slice(0, 6).map((r) => <li key={r.row}><b>Row {r.row}</b> {r.issues.join('; ')}</li>)}{c.bad.length > 6 && <li className="subtle">and {c.bad.length - 6} more</li>}</ul>
            </div>
          )}
          {!done ? (
            <div className="as-acts">
              {c.actions.map((a) => <button key={a.label} type="button" className={`as-btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}`} disabled={a.disabled} onClick={() => { markUsed(m.id, a.label); say(a.label, a.run) }}>{a.label}</button>)}
            </div>
          ) : m.used !== 'skipped' && <div className="as-chosen"><Check size={14} />{m.used}</div>}
        </div>
      )}
      {c?.kind === 'guide' && (
        <div className="as-card">
          <ul className="as-facts">{c.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          <div className="as-acts"><button type="button" className="as-btn primary" onClick={() => say(c.after.label, c.after.run)}>{c.after.label}</button></div>
        </div>
      )}
      {c?.kind === 'upload' && <Upload c={c} done={done} onPicked={(f) => { markUsed(m.id, f.name); c.onFile(f) }} />}
    </div>
  )
}

function Pick({ c, done, used, onDone }) {
  const [sel, setSel] = useState([])
  const [q, setQ] = useState('')
  const shown = useMemo(() => {
    const n = norm(q)
    return n ? c.options.filter((o) => norm(`${o.label} ${o.sub || ''}`).includes(n)) : c.options
  }, [q, c.options])
  if (done) return used === 'skipped' ? null : <div className="as-chosen"><Check size={14} />{used}</div>
  const toggle = (v) => setSel((s) => c.single ? [v] : s.includes(v) ? s.filter((x) => x !== v) : [...s, v])
  const limit = c.search ? 30 : 99
  return (
    <div className="as-card">
      {c.search && (
        <label className="as-search"><MagnifyingGlass size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search options" /></label>
      )}
      <div className={`as-opts ${c.cols === 4 ? 'four' : ''}`} role={c.single ? 'radiogroup' : 'group'}>
        {shown.slice(0, limit).map((o) => {
          const on = sel.includes(o.value)
          return (
            <button key={o.value} type="button" role={c.single ? 'radio' : 'checkbox'} aria-checked={on} className={`as-opt ${on ? 'on' : ''} ${o.wide ? 'wide' : ''}`} onClick={() => toggle(o.value)}>
              <span className="as-box">{on && <Check size={12} weight="bold" />}</span>
              <span className="as-opt-t"><b>{o.label}</b>{o.sub && <small>{o.sub}</small>}</span>
            </button>
          )
        })}
        {!shown.length && <div className="subtle as-none">No matches</div>}
      </div>
      {shown.length > limit && <div className="subtle as-more">Showing {limit} of {shown.length}. Search to narrow down.</div>}
      {c.note && <div className="as-note">{c.note}</div>}
      <div className="as-acts">
        <button type="button" className="as-btn primary" disabled={!sel.length} onClick={() => onDone(sel, sel.map((v) => c.options.find((o) => o.value === v)?.label))}>
          {sel.length > 1 ? `Continue with ${sel.length}` : 'Continue'}
        </button>
      </div>
    </div>
  )
}

function Upload({ c, done, onPicked }) {
  const [over, setOver] = useState(false)
  const id = useId()
  if (done) return null
  const pick = (f) => f && onPicked(f)
  return (
    <div className="as-card">
      <label htmlFor={id} className={`as-drop ${over ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]) }}>
        <FileArrowUp size={26} />
        <b>Drop the sheet here or choose a file</b>
        <small>.xlsx or .csv · first row holds the column names</small>
        <input id={id} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <div className="as-acts"><button type="button" className="as-btn" onClick={c.onTemplate}><DownloadSimple size={15} />Download the template</button></div>
    </div>
  )
}
