import { useEffect, useState } from 'react'
import {
  CaretLeft, Eye, EyeSlash, WarningCircle, QrCode, Flashlight, CheckCircle, XCircle, Truck, Clock, Path, MapPin, Phone, Warning, Siren,
  Wrench, FirstAidKit, ShieldWarning, DotsThreeCircle, House, ListBullets, Bell, User, Camera, IdentificationCard, CarSimple, WifiSlash,
  Lifebuoy, SignOut, Translate, CaretRight, CircleNotch, Lock, Cpu, Hourglass, ArrowClockwise, Info, NavigationArrow, Prohibit, MapPinSimpleArea, FlagCheckered as Flag,
} from '@phosphor-icons/react'
import FleetMap from '../ds/FleetMap.jsx'
import { QrArt } from '../admin/pages/VehicleProfile.jsx'
import { CITIES, along } from '../data/geo.js'
import { ROUTES } from '../data/seed.js'
import { tripProgress, useNow } from '../data/store.jsx'
import { localNum } from './i18n.js'

// ---------- primitives ----------
export function Btn({ kind = 'primary', xl, icon: Icon, children, ...rest }) {
  return <button type="button" className={`dbtn ${kind} ${xl ? 'xl' : ''}`} {...rest}>{Icon && <Icon size={xl ? 28 : 24} weight="bold" />}{children}</button>
}
export function Head({ title, onBack, right }) {
  return (
    <div className="d-head">
      {onBack ? <button className="d-back" onClick={onBack} aria-label="Back"><CaretLeft size={26} weight="bold" className="flip" /></button> : <span style={{ width: 48 }} />}
      <h2>{title}</h2>
      {right || <span style={{ width: 48 }} />}
    </div>
  )
}
function Pill({ tone, children, icon: Icon }) { return <span className={`dpill tone-${tone}`}>{Icon && <Icon size={17} weight="fill" />}{children}</span> }
function KVs({ items }) { return <div>{items.filter(Boolean).map(([k, v]) => <div className="dkv" key={k}><span>{k}</span><b>{v}</b></div>)}</div> }
function StateScreen({ tone = 'critical', icon: Icon = WarningCircle, title, sub, children, actions, extra }) {
  return (
    <>
      <div className="d-body">
        <div className="dcenter-state">
          <div className={`dicon tone-${tone}`}><Icon size={46} weight="duotone" /></div>
          <div className="d-title" style={{ fontSize: 26 }}>{title}</div>
          <div className="d-sub">{sub}</div>
          {extra}
        </div>
        {children}
      </div>
      {actions && <div className="d-foot">{actions}</div>}
    </>
  )
}

const fmtClock = (ts, lang) => new Date(ts).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' })
const fmtDay = (ts, lang) => new Date(ts).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' })
function dur(ms, c) {
  const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60)
  return localNum(c.lang, h ? `${h} ${c.t('h')} ${m % 60} ${c.t('min')}` : `${m} ${c.t('min')}`)
}
const cityName = (k, lang) => (lang === 'ar' ? CITIES[k].ar : CITIES[k].name)

// ---------- 1. Login ----------
export function Login(c) {
  const [phone, setPhone] = useState(c.driver.phone)
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = () => {
    if (pw.length < 6) { setErr(true); return }
    setBusy(true); setTimeout(() => { setBusy(false); c.login() }, 700)
  }
  return (
    <>
      <div className="d-body" style={{ paddingTop: 28 }}>
        <div className="dicon" style={{ background: 'linear-gradient(160deg,#3d6ff0,#1c3f9c)', color: '#fff', width: 76, height: 76, borderRadius: 24, margin: 0 }}><Truck size={40} weight="fill" /></div>
        <div className="col" style={{ gap: 6 }}><div className="d-title">{c.t('loginTitle')}</div><div className="d-sub">{c.t('loginSub')}</div></div>
        <div className="dfield"><label htmlFor="d-phone">{c.t('phone')}</label><input id="d-phone" className="dinput ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ fontFamily: 'var(--font)' }} /></div>
        <div className="dfield">
          <label htmlFor="d-pw">{c.t('password')}</label>
          <div style={{ position: 'relative' }}>
            <input id="d-pw" className={`dinput ${err ? 'err' : ''}`} type={show ? 'text' : 'password'} value={pw} onChange={(e) => { setPw(e.target.value); setErr(false) }} onKeyDown={(e) => e.key === 'Enter' && submit()} style={{ paddingInlineEnd: 60 }} />
            <button className="d-back" style={{ position: 'absolute', insetInlineEnd: 5, top: 5 }} onClick={() => setShow((s) => !s)} aria-label={show ? c.t('hidePw') : c.t('showPw')}>{show ? <EyeSlash size={24} /> : <Eye size={24} />}</button>
          </div>
          {err ? <span className="derr" role="alert"><WarningCircle size={18} weight="fill" />{c.t('wrongPw')}</span> : <span className="dhint">{c.t('simNote')}</span>}
        </div>
        <button className="dbtn ghost" style={{ width: 'auto', alignSelf: 'flex-start', padding: 0 }} onClick={() => c.go('forgot')}>{c.t('forgot')}</button>
      </div>
      <div className="d-foot"><Btn onClick={submit} disabled={busy}>{busy ? <><CircleNotch size={22} className="spin" /> {c.t('signingIn')}</> : c.t('login')}</Btn></div>
    </>
  )
}

// ---------- 2. Forgot password ----------
export function Forgot(c) {
  const [sent, setSent] = useState(false)
  if (sent) return <StateScreen tone="good" icon={CheckCircle} title={c.t('smsSent')} sub={c.t('smsSentSub')} actions={<Btn onClick={() => c.go('login')}>{c.t('backToLogin')}</Btn>} />
  return (
    <>
      <Head title={c.t('forgotTitle')} onBack={() => c.go('login')} />
      <div className="d-body">
        <div className="d-sub">{c.t('forgotSub')}</div>
        <div className="dfield"><label htmlFor="f-phone">{c.t('phone')}</label><input id="f-phone" className="dinput ltr" defaultValue={c.driver.phone} /></div>
      </div>
      <div className="d-foot"><Btn onClick={() => setSent(true)}>{c.t('sendSms')}</Btn></div>
    </>
  )
}

// ---------- 3/4. Profile completion (step-by-step) ----------
export function Onboarding(c) {
  const d = c.driver
  const startStep = c.params?.step || 1
  const [step, setStep] = useState(startStep)
  const [f, setF] = useState({ name: d.status === 'invited' ? d.name : d.name, nid: d.nationalId || '', front: !!d.docs.idFront && d.identity !== 'rejected', back: !!d.docs.idBack && d.identity !== 'rejected', lic: d.licenseNumber || '', exp: '', licPhoto: d.license === 'valid' })
  const [touched, setTouched] = useState(false)
  const [cam, setCam] = useState(null)
  const T = 4
  const errs = {
    1: { name: f.name.trim().split(' ').length < 2 && c.t('nameInvalid'), nid: !/^\d{14}$/.test(f.nid) && c.t('idInvalid') },
    2: { front: !f.front && c.t('required'), back: !f.back && c.t('required') },
    3: { lic: f.lic.trim().length < 4 && c.t('required'), exp: !f.exp && c.t('required'), licPhoto: !f.licPhoto && c.t('required') },
    4: {},
  }[step]
  const ok = !Object.values(errs).some(Boolean)
  const next = () => {
    setTouched(true)
    if (!ok) return
    setTouched(false)
    if (step < T) setStep(step + 1)
    else c.submitProfile(f)
  }
  const title = [c.t('s1'), c.t('s2'), c.t('s3'), c.t('s4')][step - 1]
  return (
    <>
      <Head title={c.t('completeProfile')} onBack={step > 1 ? () => setStep(step - 1) : null} />
      <div className="d-body">
        <div className="col" style={{ gap: 8 }}>
          <div className="progress-steps" aria-hidden>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
          <span className="dhint" style={{ fontWeight: 650 }}>{c.t('step', { n: localNum(c.lang, step), t: localNum(c.lang, T) })}</span>
          <div className="d-title" style={{ fontSize: 26 }}>{title}</div>
        </div>
        {step === 1 && (
          <>
            <div className="dfield"><label htmlFor="o-name">{c.t('fullName')}</label><input id="o-name" className={`dinput ${touched && errs.name ? 'err' : ''}`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />{touched && errs.name && <span className="derr"><WarningCircle size={18} weight="fill" />{errs.name}</span>}</div>
            <div className="dfield"><label htmlFor="o-ph">{c.t('phone')}</label><input id="o-ph" className="dinput ltr" value={d.phone} readOnly style={{ background: 'var(--n-50)', color: 'var(--text-2)' }} /></div>
            <div className="dfield"><label htmlFor="o-nid">{c.t('nationalId')}</label><input id="o-nid" className={`dinput ltr ${touched && errs.nid ? 'err' : ''}`} inputMode="numeric" maxLength={14} value={f.nid} onChange={(e) => setF({ ...f, nid: e.target.value.replace(/\D/g, '') })} placeholder="29001011234567" style={{ letterSpacing: '.06em' }} />
              {touched && errs.nid ? <span className="derr"><WarningCircle size={18} weight="fill" />{errs.nid}</span> : <span className="dhint">{c.t('nationalIdHint')}</span>}</div>
          </>
        )}
        {step === 2 && (
          <>
            <div className="dbanner tone-info"><Info size={20} weight="fill" style={{ flex: 'none' }} />{c.t('photoTip')}</div>
            {[['front', 'idFront'], ['back', 'idBack']].map(([k, l]) => (
              <div key={k} className="dfield">
                <label>{c.t(l)}</label>
                <button className={`uploader ${f[k] ? 'done' : ''}`} onClick={() => setCam(k)} style={touched && errs[k] ? { borderColor: 'var(--critical)' } : undefined}>
                  {f[k] ? <><CheckCircle size={36} weight="fill" />{c.t('uploaded')} · {c.t('retake')}</> : <><Camera size={36} weight="duotone" />{c.t('takePhoto')}</>}
                </button>
              </div>
            ))}
          </>
        )}
        {step === 3 && (
          <>
            <div className="dfield"><label htmlFor="o-lic">{c.t('licenseNo')}</label><input id="o-lic" className={`dinput ltr ${touched && errs.lic ? 'err' : ''}`} value={f.lic} onChange={(e) => setF({ ...f, lic: e.target.value })} placeholder="HV-123456" /></div>
            <div className="dfield"><label htmlFor="o-exp">{c.t('licenseExpiry')}</label><input id="o-exp" type="date" className={`dinput ${touched && errs.exp ? 'err' : ''}`} value={f.exp} onChange={(e) => setF({ ...f, exp: e.target.value })} />{touched && errs.exp && <span className="derr"><WarningCircle size={18} weight="fill" />{errs.exp}</span>}</div>
            <div className="dfield"><label>{c.t('licensePhoto')}</label>
              <button className={`uploader ${f.licPhoto ? 'done' : ''}`} onClick={() => setCam('licPhoto')} style={touched && errs.licPhoto ? { borderColor: 'var(--critical)' } : undefined}>
                {f.licPhoto ? <><CheckCircle size={36} weight="fill" />{c.t('uploaded')}</> : <><Camera size={36} weight="duotone" />{c.t('takePhoto')}</>}
              </button>
            </div>
          </>
        )}
        {step === 4 && (
          <>
            <div className="dcard"><KVs items={[[c.t('fullName'), f.name], [c.t('phone'), <span className="ltr">{d.phone}</span>], [c.t('nationalId'), <span className="ltr">{f.nid}</span>], [c.t('idFront'), <CheckCircle size={22} weight="fill" color="var(--good)" />], [c.t('idBack'), <CheckCircle size={22} weight="fill" color="var(--good)" />], [c.t('licenseNo'), <span className="ltr">{f.lic}</span>], [c.t('licenseExpiry'), f.exp]]} /></div>
            <div className="dbanner tone-info"><Hourglass size={20} weight="fill" style={{ flex: 'none' }} />{c.t('reviewNote')}</div>
          </>
        )}
      </div>
      <div className="d-foot"><Btn onClick={next}>{step < T ? c.t('next') : c.t('submit')}</Btn></div>
      {cam && <CameraSheet c={c} label={cam === 'licPhoto' ? c.t('licensePhoto') : cam === 'front' ? c.t('idFront') : c.t('idBack')} onDone={() => { setF({ ...f, [cam]: true }); setCam(null) }} onClose={() => setCam(null)} />}
    </>
  )
}

function CameraSheet({ c, label, onDone, onClose }) {
  const [snap, setSnap] = useState(false)
  return (
    <div className="scanner" style={{ zIndex: 25 }}>
      <div className="cam"><div className="dash" /></div>
      <div className="scan-top"><button className="d-back" onClick={onClose} aria-label={c.t('cancel')}><CaretLeft size={26} weight="bold" className="flip" /></button><b style={{ fontSize: 18 }}>{label}</b></div>
      <div style={{ position: 'absolute', top: '28%', left: 24, right: 24, height: 210, borderRadius: 18, border: '4px solid rgba(255,255,255,.9)', display: 'grid', placeItems: 'center', zIndex: 2 }}>
        <div className="idcard" style={{ width: 250, height: 156, borderRadius: 12, background: 'linear-gradient(135deg,#e6efe9,#f6efe0)', display: 'grid', gridTemplateColumns: '60px 1fr', gap: 12, padding: 14, opacity: snap ? 1 : 0.85, filter: snap ? 'none' : 'blur(.4px)' }}>
          <div style={{ background: '#c9cfd8', borderRadius: 6 }} /><div>{[90, 70, 80, 50, 60].map((w, i) => <div key={i} style={{ height: 8, width: `${w}%`, background: '#b9bfc8', borderRadius: 4, marginBottom: 9 }} />)}</div>
        </div>
      </div>
      <div className="scan-msg" style={{ marginTop: 'auto', position: 'absolute', bottom: 150, left: 0, right: 0 }}>{c.t('photoTip')}</div>
      <div className="scan-bottom">
        {!snap ? <button className="torch" style={{ width: 76, height: 76, background: '#fff', color: '#111' }} onClick={() => setSnap(true)} aria-label={c.t('takePhoto')}><Camera size={34} weight="fill" /></button>
          : <div className="row" style={{ gap: 10 }}><Btn kind="secondary" onClick={() => setSnap(false)}>{c.t('retake')}</Btn><Btn onClick={onDone}>{c.t('ok')}</Btn></div>}
      </div>
    </div>
  )
}

// ---------- 5. Verification pending ----------
export function Pending(c) {
  const d = c.driver
  const st = (s) => <Pill tone={s === 'verified' || s === 'valid' ? 'good' : s === 'pending' ? 'serious' : s === 'incomplete' ? 'neutral' : 'critical'} icon={s === 'verified' || s === 'valid' ? CheckCircle : s === 'pending' ? Hourglass : XCircle}>{c.t(`st_${s}`)}</Pill>
  return (
    <StateScreen tone="serious" icon={Hourglass} title={c.t('pendingTitle')} sub={c.t('pendingSub')}
      extra={<div className="dcard" style={{ textAlign: 'start', marginTop: 6 }}>
        <div className="dkv"><span className="drow"><IdentificationCard size={22} /> {c.t('idCheck')}</span>{st(d.identity)}</div>
        <div className="dkv"><span className="drow"><CarSimple size={22} /> {c.t('licCheck')}</span>{st(d.license)}</div>
      </div>}
      actions={<><Btn kind="secondary" icon={ArrowClockwise} onClick={c.refreshRoute}>{c.t('refresh')}</Btn><Btn kind="ghost" icon={Phone} onClick={() => c.go('help')}>{c.t('callSupervisor')}</Btn></>} />
  )
}

// ---------- 6. Verification rejected / license expired ----------
export function Rejected(c) {
  const d = c.driver
  const expired = d.license === 'expired'
  return (
    <StateScreen tone="critical" icon={expired ? CarSimple : XCircle} title={expired ? c.t('expiredTitle') : c.t('rejectedTitle')} sub={expired ? c.t('expiredSub') : c.t('rejectedSub')}
      extra={!expired && d.rejectionReason ? <div className="dbanner tone-critical" style={{ textAlign: 'start' }}><WarningCircle size={22} weight="fill" style={{ flex: 'none' }} /><div><b>{c.t('reason')}:</b> {d.rejectionReason}</div></div> : null}
      actions={<><Btn icon={Camera} onClick={() => c.go('onboarding', { step: expired ? 3 : 2 })}>{c.t('fixNow')}</Btn><Btn kind="ghost" icon={Phone} onClick={() => c.go('help')}>{c.t('callSupervisor')}</Btn></>} />
  )
}

// ---------- 7. Home (no active trip) ----------
export function Home(c) {
  const d = c.driver
  const recent = c.myTrips.filter((t) => t.status !== 'active').slice(0, 2)
  const unread = c.myNotifs.filter((n) => !n.read)
  return (
    <div className="d-body">
      <div className="drow between" style={{ justifyContent: 'space-between' }}>
        <div className="col" style={{ gap: 4 }}>
          <div className="d-title" style={{ fontSize: 26 }}>{c.t('hello', { name: (c.lang === 'ar' ? d.nameAr : d.name).split(' ')[0] })}</div>
          <Pill tone="good" icon={CheckCircle}>{c.t('ready')}</Pill>
        </div>
        <button className="d-back" onClick={() => c.go('notifications')} aria-label={c.t('notifications')} style={{ position: 'relative', background: '#fff', border: '1px solid var(--n-150)' }}>
          <Bell size={24} />{unread.length > 0 && <span style={{ position: 'absolute', top: 8, insetInlineEnd: 9, width: 10, height: 10, borderRadius: 5, background: 'var(--critical)', border: '2px solid #fff' }} />}
        </button>
      </div>
      <button className="start-hero" onClick={c.startTrip}>
        <span className="ring"><QrCode size={54} weight="bold" /></span>
        <span className="big">{c.t('startTrip')}</span>
        <span className="small">{c.t('startHint')}</span>
      </button>
      {unread[0] && (
        <button className="trip-li" onClick={() => c.go('notifications')} style={{ background: unread[0].kind === 'warning' ? 'var(--warning-bg)' : '#fff' }}>
          <span className={`dicon sm tone-${unread[0].kind === 'warning' ? 'warning' : 'info'}`} style={{ margin: 0 }}>{unread[0].kind === 'warning' ? <Warning size={26} weight="fill" /> : <Bell size={26} weight="fill" />}</span>
          <div className="col grow" style={{ gap: 2 }}><b>{c.lang === 'ar' ? unread[0].titleAr : unread[0].title}</b><span className="dhint">{c.lang === 'ar' ? unread[0].bodyAr : unread[0].body}</span></div>
        </button>
      )}
      <div className="col" style={{ gap: 10 }}>
        <div className="drow" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 19 }}>{c.t('recentTrips')}</b>{recent.length > 0 && <button className="dbtn ghost" style={{ width: 'auto', minHeight: 40, padding: 0, fontSize: 16 }} onClick={() => c.go('trips')}>{c.t('seeAll')}</button>}</div>
        {recent.length === 0 ? <div className="dcard" style={{ textAlign: 'center', color: 'var(--text-2)' }}><b>{c.t('noTrips')}</b><div className="dhint">{c.t('noTripsSub')}</div></div> : recent.map((t) => <TripItem key={t.id} c={c} t={t} />)}
      </div>
    </div>
  )
}

function TripItem({ c, t }) {
  const v = c.db.vehicles.find((x) => x.id === t.vehicleId)
  const tone = t.status === 'completed' ? 'good' : t.status === 'active' ? 'info' : t.status === 'cancelled' ? 'neutral' : 'serious'
  return (
    <button className="trip-li" onClick={() => c.go('tripDetail', { tripId: t.id })}>
      <span className={`dicon sm tone-${tone}`} style={{ margin: 0 }}><Path size={26} weight="duotone" /></span>
      <div className="col grow" style={{ gap: 2, minWidth: 0 }}>
        <b style={{ fontSize: 16.5 }}>{cityName(t.from, c.lang)} {c.lang === 'ar' ? '←' : '→'} {cityName(t.to, c.lang)}</b>
        <span className="dhint"><span className="ltr" style={{ fontFamily: 'var(--font)' }}>{v.plate}</span> · {fmtDay(t.start, c.lang)} · {t.km != null ? `${localNum(c.lang, t.km)} ${c.t('km')}` : c.t('activeL')}</span>
      </div>
      <CaretRight size={22} className="flip" color="var(--text-3)" />
    </button>
  )
}

// ---------- 8. QR scanner ----------
export function Scanner(c) {
  const [light, setLight] = useState(false)
  const [found, setFound] = useState(null)
  const pick = (opt) => {
    setFound(opt)
    setTimeout(() => c.onScanned(opt), opt.key === 'unreadable' ? 1600 : 900)
  }
  return (
    <div className="scanner">
      <div className={`cam ${light ? 'lit' : ''}`}><div className="dash" /></div>
      <div className="scan-top"><button className="d-back" onClick={() => c.home()} aria-label={c.t('back')}><CaretLeft size={26} weight="bold" className="flip" /></button><b style={{ fontSize: 19 }}>{c.t('scanTitle')}</b></div>
      <div className="scan-msg">{c.t('scanSub')}</div>
      <div className={`viewfinder ${found && found.key !== 'unreadable' ? 'found' : ''}`}>
        <span className="c tl" /><span className="c tr" /><span className="c bl" /><span className="c br" />
        {found ? (
          <div className={`sticker ${found.key === 'unreadable' ? 'blur' : ''}`}>
            {found.key === 'foreign' ? <QrArt code="https://promo.example/qr" size={120} /> : <QrArt code={found.code || 'XX'} size={120} />}
            <div style={{ marginTop: 4 }}>{found.key === 'foreign' ? 'WIFI • CAFE' : 'BLACKBOX • SCAN TO START'}</div>
          </div>
        ) : <span className="laser" />}
      </div>
      <div className="scan-bottom">
        <div style={{ textAlign: 'center', fontWeight: 650 }}>{found ? (found.key === 'unreadable' ? c.t('scanning') : <span className="drow" style={{ justifyContent: 'center' }}><CheckCircle size={22} weight="fill" color="#4ade80" /> {c.t('found')}</span>) : c.t('scanning')}</div>
        <button className="torch" aria-pressed={light} onClick={() => setLight((l) => !l)} aria-label={c.t('light')}><Flashlight size={30} weight={light ? 'fill' : 'regular'} /></button>
        {!found && (
          <div className="demo-tray">
            <div className="lbl">{c.t('demoPick')}</div>
            <div className="opts">{c.scanOptions.map((o) => <button key={o.key} onClick={() => pick(o)}>{o.label}</button>)}</div>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------- 9. QR scan error ----------
export function ScanError(c) {
  return <StateScreen tone="warning" icon={QrCode} title={c.t('scanErrTitle')} sub={c.t('scanErrSub')} actions={<><Btn icon={QrCode} onClick={c.startTrip}>{c.t('tryAgain')}</Btn><Btn kind="ghost" onClick={() => c.go('help')}>{c.t('getHelp')}</Btn></>} />
}

// ---------- 10. Vehicle validation ----------
export function Validating(c) {
  const steps = ['vQr', 'vReg', 'vFree', 'vBox', 'vNear', 'vYou']
  const { failAt, onDone } = c.params
  const [i, setI] = useState(0)
  useEffect(() => {
    if (failAt != null && i === failAt) { const tm = setTimeout(onDone, 900); return () => clearTimeout(tm) }
    if (i >= steps.length) { const tm = setTimeout(onDone, 350); return () => clearTimeout(tm) }
    const tm = setTimeout(() => setI(i + 1), 420)
    return () => clearTimeout(tm)
  }, [i]) // eslint-disable-line
  return (
    <>
      <Head title={c.t('checking')} />
      <div className="d-body">
        <div className="dicon tone-info" style={{ marginTop: 10 }}><Truck size={46} weight="duotone" /></div>
        {c.params.plate && <div style={{ textAlign: 'center', fontSize: 28, fontWeight: 800, direction: 'ltr' }}>{c.params.plate}</div>}
        <div className="vlist" role="status" aria-live="polite">
          {steps.map((s, k) => {
            const state = failAt === k && i >= k ? 'fail' : k < i ? 'done' : ''
            return (
              <div key={s} className={`vitem ${state}`}>
                <span className="vi">{state === 'done' ? <CheckCircle size={20} weight="fill" /> : state === 'fail' ? <XCircle size={20} weight="fill" /> : k === i ? <CircleNotch size={18} className="spin" /> : null}</span>
                {c.t(s)}
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}

// ---------- 11. Confirm vehicle ----------
export function Confirm(c) {
  const v = c.db.vehicles.find((x) => x.id === c.params.vehicleId)
  const [busy, setBusy] = useState(false)
  return (
    <>
      <Head title={c.t('isThisYours')} onBack={c.startTrip} />
      <div className="d-body">
        <div className="dcard" style={{ textAlign: 'center', padding: 22 }}>
          <div className="dicon tone-info" style={{ width: 72, height: 72, borderRadius: 22 }}><Truck size={40} weight="duotone" /></div>
          <div style={{ fontSize: 38, fontWeight: 800, letterSpacing: '.03em', marginTop: 12, direction: 'ltr' }}>{v.plate}</div>
          <div className="dhint" style={{ fontSize: 16 }}>{v.make} {v.model}</div>
        </div>
        <div className="dcard" style={{ paddingBlock: 4 }}>
          <KVs items={[[c.t('model'), `${v.make} ${v.model}`], [c.t('type'), v.type], [c.t('blackBox'), <Pill tone="good" icon={Cpu}>{c.t('connected')}</Pill>], [c.t('availability'), <Pill tone="good" icon={CheckCircle}>{c.t('available')}</Pill>]]} />
        </div>
        <div className="dhint drow" style={{ gap: 6 }}><MapPinSimpleArea size={18} /> {c.t('phoneNear', { m: localNum(c.lang, c.params.meters) })}</div>
      </div>
      <div className="d-foot">
        <Btn xl disabled={busy} onClick={() => { setBusy(true); setTimeout(() => c.confirmStart(v.id), 650) }}>{busy ? <CircleNotch size={28} className="spin" /> : <CheckCircle size={28} weight="fill" />}{c.t('confirmStart')}</Btn>
        <Btn kind="secondary" icon={QrCode} onClick={c.startTrip}>{c.t('scanAgain')}</Btn>
      </div>
    </>
  )
}

// ---------- 12/13 + edge-case failures ----------
export function Failure(c) {
  const { kind, plate, km } = c.params
  const F = {
    unavailable: { icon: Truck, tone: 'serious', title: c.t('unavailTitle'), sub: c.t('unavailSub', { plate }) },
    maintenance: { icon: Wrench, tone: 'serious', title: c.t('maintTitle'), sub: c.t('maintSub', { plate }) },
    deactivated: { icon: Prohibit, tone: 'critical', title: c.t('deactTitle'), sub: c.t('deactSub') },
    invalid: { icon: QrCode, tone: 'critical', title: c.t('invalidTitle'), sub: c.t('invalidSub') },
    deviceOffline: { icon: Cpu, tone: 'critical', title: c.t('offlineTitle'), sub: c.t('offlineSub', { plate }) },
    tooFar: { icon: MapPin, tone: 'warning', title: c.t('farTitle'), sub: c.t('farSub', { km: localNum(c.lang, km), plate }) },
    gps: { icon: NavigationArrow, tone: 'warning', title: c.t('gpsTitle'), sub: c.t('gpsSub') },
    busy: { icon: Path, tone: 'info', title: c.t('busyTitle'), sub: c.t('busySub') },
    startFail: { icon: WarningCircle, tone: 'critical', title: c.t('startFailTitle'), sub: c.t('startFailSub') },
  }[kind]
  const actions = {
    gps: <><Btn icon={NavigationArrow} onClick={() => { c.setSim({ gps: true }); c.startTrip() }}>{c.t('openSettings')}</Btn><Btn kind="ghost" onClick={c.home}>{c.t('backHome')}</Btn></>,
    busy: <Btn onClick={() => c.go('active')}>{c.t('goToTrip')}</Btn>,
    startFail: <><Btn icon={ArrowClockwise} onClick={() => c.confirmStart(c.params.vehicleId)}>{c.t('tryAgain')}</Btn><Btn kind="ghost" onClick={c.home}>{c.t('backHome')}</Btn></>,
    deviceOffline: <><Btn icon={ArrowClockwise} onClick={c.startTrip}>{c.t('tryAgain')}</Btn><Btn kind="ghost" icon={Phone} onClick={() => c.go('help')}>{c.t('callSupervisor')}</Btn></>,
  }[kind] || <><Btn icon={QrCode} onClick={c.startTrip}>{c.t('scanAgain')}</Btn><Btn kind="ghost" icon={Phone} onClick={() => c.go('help')}>{c.t('callSupervisor')}</Btn></>
  return <StateScreen tone={F.tone} icon={F.icon} title={F.title} sub={F.sub} actions={actions} />
}

// ---------- 14. Trip started ----------
export function Started(c) {
  useEffect(() => { const tm = setTimeout(() => c.go('active'), 2600); return () => clearTimeout(tm) }, []) // eslint-disable-line
  return <StateScreen tone="good" icon={CheckCircle} title={c.t('started')} sub={c.t('startedSub')} actions={<Btn onClick={() => c.go('active')}>{c.t('goTrip')}</Btn>} />
}

// ---------- 15. Active trip ----------
export function Active(c) {
  const now = useNow(1000)
  const t = c.myTrips.find((x) => x.status === 'active')
  if (!t) return <Home {...c} />
  const v = c.db.vehicles.find((x) => x.id === t.vehicleId)
  const route = ROUTES[t.routeKey]
  const p = tripProgress(t, now)
  const pos = along(route.path, p)
  const near = Object.values(CITIES).reduce((best, city) => { const dd = Math.hypot(city.at[0] - pos.at[0], city.at[1] - pos.at[1]); return !best || dd < best.d ? { city, d: dd } : best }, null)
  return (
    <>
      <div className="d-body">
        {!c.sim.online && <div className="dbanner tone-warning"><WifiSlash size={22} weight="bold" style={{ flex: 'none' }} />{c.t('offlineBanner')}</div>}
        {c.params?.reopened && <div className="dbanner tone-info"><Info size={22} weight="fill" style={{ flex: 'none' }} />{c.t('stillRunning')}</div>}
        <div className="trip-banner">
          <span className="live"><i />{c.t('tripActive')}</span>
          <div className="plate">{v.plate}</div>
          <div style={{ opacity: 0.9, fontSize: 16 }}>{v.make} {v.model} · {c.t('since', { t: fmtClock(t.start, c.lang) })}</div>
        </div>
        <div className="stat3">
          <div><div className="l">{c.t('duration')}</div><div className="v">{dur(now - t.start, c)}</div></div>
          <div><div className="l">{c.t('distance')}</div><div className="v">{localNum(c.lang, Math.round(route.km * p))} <span style={{ fontSize: 14 }}>{c.t('km')}</span></div></div>
          <div><div className="l">{c.t('location')}</div><div className="v" style={{ fontSize: 15, lineHeight: 1.25 }}>{c.lang === 'ar' ? near.city.ar : near.city.name}</div></div>
        </div>
        <div className="mini-map"><FleetMap compact legend={false} labels={false} height="100%" fit={route.path} vehicles={[{ id: v.id, plate: v.plate, live: { at: pos.at, heading: pos.heading, motion: 'moving' } }]} selectedId={v.id} routes={[{ path: route.path, travelled: route.path.slice(0, pos.segment + 1).concat([pos.at]) }]} /></div>
        <div className="row" style={{ gap: 10 }}>
          <Btn kind="secondary" icon={Warning} onClick={() => c.sheet('report')}>{c.t('report')}</Btn>
          <Btn kind="secondary" icon={Phone} onClick={() => c.go('help')}>{c.t('support')}</Btn>
        </div>
      </div>
      <div className="d-foot"><Btn kind="danger" xl icon={Flag} onClick={() => c.requestEnd(t.id)}>{c.t('endTrip')}</Btn></div>
    </>
  )
}

// ---------- 17. Trip completed ----------
export function Completed(c) {
  const t = c.db.trips.find((x) => x.id === c.params.tripId)
  return (
    <StateScreen tone="good" icon={CheckCircle} title={c.t('completed')} sub={c.t('completedSub')}
      extra={t && <div className="stat3" style={{ marginTop: 8 }}>
        <div><div className="l">{c.t('duration')}</div><div className="v" style={{ fontSize: 18 }}>{dur(t.end - t.start, c)}</div></div>
        <div><div className="l">{c.t('distance')}</div><div className="v" style={{ fontSize: 18 }}>{localNum(c.lang, t.km)} {c.t('km')}</div></div>
        <div><div className="l">{c.t('alertsOnTrip')}</div><div className="v" style={{ fontSize: 18 }}>{localNum(c.lang, t.events.length)}</div></div>
      </div>}
      actions={<><Btn onClick={() => c.go('summary', { tripId: t.id })}>{c.t('viewSummary')}</Btn><Btn kind="ghost" onClick={c.home}>{c.t('backHome')}</Btn></>} />
  )
}

// ---------- 18/20. Trip summary & details ----------
export function Summary(c, detail = false) {
  const t = c.db.trips.find((x) => x.id === c.params.tripId)
  if (!t) return null
  const v = c.db.vehicles.find((x) => x.id === t.vehicleId)
  const route = ROUTES[t.routeKey]
  const st = { completed: ['good', c.t('completedL')], interrupted: ['serious', c.t('interruptedL')], cancelled: ['neutral', c.t('cancelledL')], active: ['info', c.t('activeL')] }[t.status]
  const endCity = !t.end ? '—' : t.endCity ? cityName(t.endCity, c.lang) : t.status === 'completed' ? cityName(t.to, c.lang) : cityName(t.from, c.lang)
  return (
    <>
      <Head title={detail ? c.t('tripDetails') : c.t('summary')} onBack={detail ? () => c.go('trips') : null} />
      <div className="d-body">
        <div className="drow" style={{ justifyContent: 'space-between' }}><b className="ltr" style={{ fontFamily: 'var(--font)', fontSize: 20 }}>{t.id}</b><Pill tone={st[0]}>{st[1]}</Pill></div>
        <div className="mini-map" style={{ height: 170 }}><FleetMap compact legend={false} labels={false} height="100%" fit={route.path} routes={[{ path: route.path, travelled: t.status === 'completed' ? route.path : undefined }]} /></div>
        <div className="dcard" style={{ paddingBlock: 4 }}>
          <KVs items={[[c.t('ref'), <span className="ltr">{t.id}</span>], [c.t('vehicle'), <span className="ltr">{v.plate}</span>], [c.t('from'), cityName(t.from, c.lang)], [c.t('to'), endCity],
            [c.t('startTime'), `${fmtDay(t.start, c.lang)} · ${fmtClock(t.start, c.lang)}`], [c.t('endTime'), t.end ? `${fmtDay(t.end, c.lang)} · ${fmtClock(t.end, c.lang)}` : '—'],
            [c.t('totalDist'), t.km != null ? `${localNum(c.lang, t.km)} ${c.t('km')}` : '—'], [c.t('totalTime'), t.end ? dur(t.end - t.start, c) : '—']]} />
        </div>
        <div className="dcard">
          <b style={{ fontSize: 17 }}>{c.t('alertsOnTrip')}</b>
          {t.events.length === 0 ? <div className="drow" style={{ marginTop: 8, color: 'var(--good-ink)', fontWeight: 600 }}><CheckCircle size={22} weight="fill" /> {c.t('noAlerts')}</div> :
            t.events.map((e, i) => <div key={i} className="dkv"><span className="drow" style={{ gap: 8 }}><Warning size={20} color="var(--serious-ink)" weight="fill" />{c.evLabel(e.type)}</span><b>{fmtClock(e.at, c.lang)}</b></div>)}
        </div>
      </div>
      {!detail && <div className="d-foot"><Btn onClick={c.home}>{c.t('backHome')}</Btn></div>}
    </>
  )
}

// ---------- 19. My trips ----------
export function Trips(c) {
  return (
    <>
      <Head title={c.t('myTrips')} />
      <div className="d-body">
        {c.myTrips.length === 0 ? <div className="dcenter-state"><div className="dicon tone-neutral"><Path size={44} /></div><b>{c.t('noTrips')}</b><span className="d-sub">{c.t('noTripsSub')}</span></div>
          : c.myTrips.map((t) => <TripItem key={t.id} c={c} t={t} />)}
      </div>
    </>
  )
}

// ---------- 21. Notifications ----------
export function Notifications(c) {
  useEffect(() => { const tm = setTimeout(c.markRead, 1500); return () => clearTimeout(tm) }, []) // eslint-disable-line
  return (
    <>
      <Head title={c.t('notifications')} />
      <div className="d-body">
        {c.myNotifs.length === 0 ? <div className="dcenter-state"><div className="dicon tone-neutral"><Bell size={44} /></div><b>{c.t('noNotif')}</b></div> : c.myNotifs.map((n) => (
          <div key={n.id} className="dcard drow" style={{ alignItems: 'flex-start', borderColor: n.read ? 'var(--n-150)' : 'var(--brand-200)' }}>
            <span className={`dicon sm tone-${n.kind === 'warning' ? 'warning' : n.kind === 'success' ? 'good' : 'info'}`} style={{ margin: 0 }}>{n.kind === 'warning' ? <Warning size={26} weight="fill" /> : n.kind === 'success' ? <CheckCircle size={26} weight="fill" /> : <Bell size={26} weight="fill" />}</span>
            <div className="col grow" style={{ gap: 2 }}><b>{c.lang === 'ar' ? n.titleAr : n.title}</b><span style={{ color: 'var(--text-2)' }}>{c.lang === 'ar' ? n.bodyAr : n.body}</span><span className="dhint">{fmtDay(n.at, c.lang)} · {fmtClock(n.at, c.lang)}</span></div>
            {!n.read && <span style={{ width: 10, height: 10, borderRadius: 5, background: 'var(--brand-500)', flex: 'none', marginTop: 6 }} />}
          </div>
        ))}
      </div>
    </>
  )
}

// ---------- 22. My profile ----------
export function Me(c) {
  const d = c.driver
  return (
    <>
      <Head title={c.t('profile')} />
      <div className="d-body">
        <div className="dcard" style={{ textAlign: 'center' }}>
          <div className="avatar" style={{ width: 76, height: 76, fontSize: 26, margin: '0 auto' }}>{d.name.split(' ').slice(0, 2).map((x) => x[0]).join('')}</div>
          <div style={{ fontSize: 22, fontWeight: 750, marginTop: 10 }}>{c.lang === 'ar' ? d.nameAr : d.name}</div>
          <div className="dhint ltr" style={{ fontFamily: 'var(--font)' }}>{d.phone}</div>
          <div style={{ marginTop: 8 }}><Pill tone="good" icon={CheckCircle}>{c.t('verifiedL')}</Pill></div>
        </div>
        <div className="dcard" style={{ paddingBlock: 4 }}>
          <KVs items={[[c.t('idCheck'), <Pill tone={d.identity === 'verified' ? 'good' : 'serious'}>{c.t(`st_${d.identity}`)}</Pill>], [c.t('licCheck'), <Pill tone={d.license === 'valid' ? 'good' : 'critical'}>{c.t(`st_${d.license}`)}</Pill>], [c.t('licenseExpiry'), d.licenseExpiry ? fmtDay(d.licenseExpiry, c.lang) + ' ' + new Date(d.licenseExpiry).getFullYear() : '—']]} />
        </div>
        <div className="dcard" style={{ padding: 6 }}>
          <button className="trip-li" style={{ border: 0 }} onClick={() => c.setLang(c.lang === 'ar' ? 'en' : 'ar')}><span className="dicon sm tone-info" style={{ margin: 0 }}><Translate size={26} /></span><b className="grow" style={{ textAlign: 'start' }}>{c.t('language')}</b><span className="dhint">{c.lang === 'ar' ? 'English' : 'العربية'}</span></button>
          <button className="trip-li" style={{ border: 0 }} onClick={() => c.go('help')}><span className="dicon sm tone-info" style={{ margin: 0 }}><Lifebuoy size={26} /></span><b className="grow" style={{ textAlign: 'start' }}>{c.t('help')}</b><CaretRight size={22} className="flip" /></button>
          <button className="trip-li" style={{ border: 0 }} onClick={() => c.sheet('logout')}><span className="dicon sm tone-critical" style={{ margin: 0 }}><SignOut size={26} /></span><b className="grow" style={{ textAlign: 'start', color: 'var(--critical-ink)' }}>{c.t('logout')}</b></button>
        </div>
      </div>
    </>
  )
}

// ---------- 23. Help ----------
export function Help(c) {
  const [open, setOpen] = useState(null)
  return (
    <>
      <Head title={c.t('help')} onBack={c.back} />
      <div className="d-body">
        <a href="tel:+20226147711" className="dbtn primary xl" style={{ textDecoration: 'none' }}><Phone size={28} weight="fill" />{c.t('callNow')}</a>
        <div className="dhint" style={{ textAlign: 'center', marginTop: -6 }}>{c.t('callSub')} · <span className="ltr">+20 2 2614 7711</span></div>
        <b style={{ fontSize: 19, marginTop: 6 }}>{c.t('faq')}</b>
        {[1, 2, 3].map((i) => (
          <div key={i} className="dcard" style={{ padding: 0 }}>
            <button className="trip-li" style={{ border: 0 }} onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}><b className="grow" style={{ textAlign: 'start' }}>{c.t(`q${i}`)}</b><CaretRight size={20} style={{ transform: open === i ? 'rotate(90deg)' : undefined }} className={open === i ? '' : 'flip'} /></button>
            {open === i && <div style={{ padding: '0 16px 16px', color: 'var(--text-2)' }}>{c.t(`a${i}`)}</div>}
          </div>
        ))}
      </div>
    </>
  )
}

// ---------- 24. No internet ----------
export function NoInternet(c) {
  return <StateScreen tone="neutral" icon={WifiSlash} title={c.t('noNet')} sub={c.t('noNetSub')} actions={<Btn icon={ArrowClockwise} onClick={c.retryNet}>{c.t('retry')}</Btn>} />
}

// ---------- 25. Session expired / suspended ----------
export function Blocked(c) {
  const susp = c.params?.kind !== 'expired'
  return <StateScreen tone={susp ? 'critical' : 'neutral'} icon={susp ? Lock : Clock} title={susp ? c.t('suspended') : c.t('expired')} sub={susp ? c.t('suspendedSub') : c.t('expiredSub')}
    actions={susp ? <><Btn kind="secondary" icon={Phone} onClick={() => c.go('help')}>{c.t('callSupervisor')}</Btn><Btn kind="ghost" onClick={c.logout}>{c.t('logout')}</Btn></> : <Btn onClick={c.logout}>{c.t('login')}</Btn>} />
}

// ---------- Sheets ----------
export function Sheets(c) {
  const [kind, setKind] = useState(null)
  const [note, setNote] = useState('')
  const [ending, setEnding] = useState(false)
  if (!c.sheetName) return null
  const close = () => { c.sheet(null); setKind(null); setNote('') }
  if (c.sheetName === 'end') return (
    <div className="dsheet-bg center" role="dialog" aria-modal="true" aria-label={c.t('endQ')}>
      <div className="dsheet">
        <div className={`dicon tone-critical`} style={{ width: 72, height: 72 }}><Flag size={38} weight="fill" /></div>
        <div style={{ fontSize: 23, fontWeight: 750, textAlign: 'center', lineHeight: 1.25 }}>{c.t('endQ')}</div>
        <div className="d-sub" style={{ textAlign: 'center' }}>{c.t('endQSub')}</div>
        <Btn kind="primary" autoFocus onClick={close}>{c.t('continueTrip')}</Btn>
        <Btn kind="danger" disabled={ending} onClick={() => { setEnding(true); setTimeout(() => { setEnding(false); c.confirmEnd() }, 800) }}>{ending ? <><CircleNotch size={22} className="spin" /> {c.t('ending')}</> : c.t('endConfirm')}</Btn>
      </div>
    </div>
  )
  if (c.sheetName === 'moving') return (
    <div className="dsheet-bg" role="dialog" aria-modal="true" aria-label={c.t('movingTitle')} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="dsheet"><div className="grab" />
        <div className="dicon tone-warning" style={{ width: 72, height: 72 }}><Truck size={38} weight="fill" /></div>
        <div style={{ fontSize: 23, fontWeight: 750, textAlign: 'center' }}>{c.t('movingTitle')}</div>
        <div className="d-sub" style={{ textAlign: 'center' }}>{c.t('movingSub')}</div>
        <Btn onClick={close}>{c.t('ok')}</Btn>
      </div>
    </div>
  )
  if (c.sheetName === 'endFail') return (
    <div className="dsheet-bg" role="alertdialog" aria-modal="true" aria-label={c.t('endFailTitle')}>
      <div className="dsheet"><div className="grab" />
        <div className="dicon tone-critical" style={{ width: 72, height: 72 }}><WifiSlash size={38} weight="bold" /></div>
        <div style={{ fontSize: 23, fontWeight: 750, textAlign: 'center' }}>{c.t('endFailTitle')}</div>
        <div className="d-sub" style={{ textAlign: 'center' }}>{c.t('endFailSub')}</div>
        <Btn icon={ArrowClockwise} onClick={() => c.sheet('end')}>{c.t('tryAgain')}</Btn>
        <Btn kind="ghost" onClick={close}>{c.t('continueTrip')}</Btn>
      </div>
    </div>
  )
  if (c.sheetName === 'logout') return (
    <div className="dsheet-bg center" role="dialog" aria-modal="true">
      <div className="dsheet">
        <div style={{ fontSize: 23, fontWeight: 750, textAlign: 'center' }}>{c.t('logoutQ')}</div>
        <div className="d-sub" style={{ textAlign: 'center' }}>{c.t('logoutSub')}</div>
        <Btn kind="secondary" onClick={close}>{c.t('cancel')}</Btn>
        <Btn kind="danger" onClick={() => { close(); c.logout() }}>{c.t('logout')}</Btn>
      </div>
    </div>
  )
  if (c.sheetName === 'reportSent') return (
    <div className="dsheet-bg" role="dialog" aria-modal="true"><div className="dsheet"><div className="grab" />
      <div className="dicon tone-good" style={{ width: 72, height: 72 }}><CheckCircle size={40} weight="fill" /></div>
      <div style={{ fontSize: 23, fontWeight: 750, textAlign: 'center' }}>{c.t('reportSent')}</div>
      <div className="d-sub" style={{ textAlign: 'center' }}>{c.t('reportSentSub')}</div>
      <Btn onClick={close}>{c.t('ok')}</Btn>
    </div></div>
  )
  // report
  const opts = [['breakdown', 'rBreakdown', Wrench], ['accident', 'rAccident', Siren], ['security', 'rSecurity', ShieldWarning], ['health', 'rHealth', FirstAidKit], ['other', 'rOther', DotsThreeCircle]]
  return (
    <div className="dsheet-bg" role="dialog" aria-modal="true" aria-label={c.t('reportTitle')} onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="dsheet"><div className="grab" />
        <div style={{ fontSize: 23, fontWeight: 750 }}>{c.t('reportTitle')}</div>
        <div className="tile-grid">
          {opts.map(([k, l, Icon]) => <button key={k} className={`tile ${k === 'security' || k === 'accident' ? 'danger' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)} style={k === 'other' ? { gridColumn: 'span 2', minHeight: 64, flexDirection: 'row' } : undefined}><Icon size={32} weight="duotone" color={k === 'security' || k === 'accident' ? 'var(--critical)' : 'var(--brand-500)'} />{c.t(l)}</button>)}
        </div>
        {kind && <textarea className="dinput" style={{ height: 84, paddingTop: 12 }} placeholder={c.t('addNote')} value={note} onChange={(e) => setNote(e.target.value)} />}
        <Btn kind={kind === 'security' || kind === 'accident' ? 'danger' : 'primary'} disabled={!kind} onClick={() => { c.report(kind, note); setKind(null); setNote(''); c.sheet('reportSent') }}>{c.t('send')}</Btn>
        <Btn kind="ghost" onClick={close}>{c.t('cancel')}</Btn>
      </div>
    </div>
  )
}

// ---------- Bottom nav ----------
export function BottomNav(c) {
  const items = [['home', House, 'tHome'], ['trips', ListBullets, 'tTrips'], ['notifications', Bell, 'tNotif'], ['me', User, 'tProfile']]
  const unread = c.myNotifs.filter((n) => !n.read).length
  const cur = ['home', 'active'].includes(c.screen) ? 'home' : c.screen === 'tripDetail' ? 'trips' : c.screen
  return (
    <nav className="dnav" aria-label="Main">
      {items.map(([k, Icon, l]) => (
        <button key={k} aria-current={cur === k ? 'page' : undefined} onClick={() => (k === 'home' ? c.home() : c.go(k))}>
          <Icon size={28} weight={cur === k ? 'fill' : 'regular'} />{c.t(l)}
          {k === 'notifications' && unread > 0 && <span className="badge-n">{localNum(c.lang, unread)}</span>}
        </button>
      ))}
    </nav>
  )
}
