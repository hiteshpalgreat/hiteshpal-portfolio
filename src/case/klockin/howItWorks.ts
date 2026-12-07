import kernelSrc from '../../sections/process/figures/kernel.js?raw'

/**
 * "How Klockin works" as one living Hairline drawing (isometric line art on the portfolio's Hairline
 * kernel). A classroom with a door and a CCTV camera above it. The page's scroll moves it through four
 * beats, and the drawing keeps living in each:
 *
 *   0  Detect   close on the door: people walk in, the camera turns to follow each one, frames the
 *               face and matches it
 *   1  Seat     the view pulls back, the room's desks rise, and people walk to their seats
 *   2  Log      people come and go; every pass under the camera becomes a timestamped IN or OUT
 *   3  Review   pick anyone to see their time in the room against the session's threshold, then
 *               approve or reject the record
 *
 * The drawing only draws. Every event (a match, an IN, an OUT, a selection) is reported to the page,
 * which shows it in the cards beside the drawing.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type HLT = any
type Pt = [number, number]

let HL: HLT = null
function kernel(): HLT {
  if (!HL) {
    HL = new Function(`${kernelSrc}\n;return HL;`)()
    HL.inject(document)
  }
  return HL
}

// ---------- the world, in floor units: x to the right-down, y to the left-down, z up ----------
const W = 120, D = 100, WALL = 30
const DOOR0 = 14, DOOR1 = 28, DOOR_H = 21, DX = (DOOR0 + DOOR1) / 2
const LENS: [number, number, number] = [DX, 2.5, WALL - 3]
const COLS = [48, 74, 100], ROWS = [36, 60, 84]
const SEATS = ROWS.flatMap((y, r) => COLS.map((x, c) => ({ x, y: y - 11, dx: x, dy: y, i: r * 3 + c })))
const LANE_X = 34
const corridor = (seatY: number) => seatY - 6.5

const NAMES = ['Aditi Sharma', 'Karan Verma', 'Neha Rao', 'Arjun Pillai', 'Sara Khan', 'Rahul Mehta', 'Meera Joshi', 'Vikram Das', 'Ishita Roy', 'Dev Malhotra', 'Ananya Iyer']

// framing: close on the door, and the whole room
const BOX_DOOR = [[2, -2, 0], [46, -2, 0], [2, 34, 0], [46, 34, 0], [DX, 0, WALL + 2]]
const BOX_ROOM = [[-2, -2, 0], [W + 2, -2, 0], [-2, D + 2, 0], [W + 2, D + 2, 0], [0, 0, WALL + 2]]
const S_DOOR = 3.1, S_ROOM = 2.3

export type HiwEvent = { kind: 'in' | 'out'; id: number; name: string; time: string; match: number }
export type Person = {
  id: number
  name: string
  x: number
  y: number
  path: Pt[]
  state: 'out' | 'walking' | 'seated' | 'passing'
  seat: number
  alpha: number
  h: HLT // shoulder height spring (standing / seated)
  base: number // minutes already in the room before the demo began
  inSince: number // sim minute the current stay began (-1 when outside)
  minutes: number // total minutes in the room this session
  entries: number
  status: 'pending' | 'approved' | 'rejected'
  wasInside: boolean
  // drawing
  body: HLT
  head: SVGEllipseElement
  screen: Pt
}

export type HowItWorks = {
  setStep: (n: number) => void
  select: (id: number) => void
  review: (id: number, ok: boolean) => void
  sendIn: () => void
  people: () => Person[]
  clock: () => string
  destroy: () => void
}

export function mountHowItWorks(
  stage: HTMLElement,
  on: {
    event: (e: HiwEvent) => void
    select: (p: Person | null) => void
    tick?: () => void
  },
): HowItWorks {
  const hl = kernel()
  stage.setAttribute('data-hairline', 'klockin')
  const svg = hl.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage) as SVGSVGElement
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // layers, back to front
  const gFloor = hl.mk('g', {}, svg)
  const gWalls = hl.mk('g', {}, svg)
  const gScene = hl.mk('g', {}, svg) // desks, chairs and people, kept in depth order
  const gOver = hl.mk('g', {}, svg) // camera, its view, face frames and tags

  const floor = hl.mk('path', { class: 'floor' }, gFloor)
  const grid = hl.mk('path', { class: 'lo nf grid' }, gFloor)
  const wallBack = hl.mk('path', { class: 'wall' }, gWalls)
  const wallLeft = hl.mk('path', { class: 'wall' }, gWalls)
  const wallTop = hl.mk('path', { class: 'sil nf' }, gWalls)
  const door = hl.mk('path', { class: 'doorway' }, gWalls)
  const doorFrame = hl.mk('path', { class: 'hi nf' }, gWalls)
  // a whiteboard on the side wall, so the room reads as a classroom
  const board = hl.mk('path', { class: 'board' }, gWalls)
  const boardLines = hl.mk('path', { class: 'lo nf' }, gWalls)

  const coneFill = hl.mk('path', { class: 'cone' }, gOver)
  const cone = hl.mk('path', { class: 'cone-line nf' }, gOver)
  const spot = hl.mk('path', { class: 'spot nf' }, gOver)
  const cam = hl.solid(gOver)
  cam.g.classList.add('cam')
  const lens = hl.mk('circle', { r: 2, class: 'lens' }, gOver)
  const rec = hl.mk('circle', { r: 1.2, class: 'rec' }, gOver)
  const frame = hl.mk('path', { class: 'frame nf' }, gOver)
  const scanLine = hl.mk('path', { class: 'scanline nf' }, gOver)
  const tag = hl.mk('g', { class: 'tag' }, gOver)
  const tagBox = hl.mk('rect', { rx: 4, ry: 4, height: 13 }, tag)
  const tagText = hl.mk('text', { y: 9 }, tag) as SVGTextElement
  const hoverTag = hl.mk('g', { class: 'tag soft' }, gOver)
  const hoverBox = hl.mk('rect', { rx: 4, ry: 4, height: 13 }, hoverTag)
  const hoverText = hl.mk('text', { y: 9 }, hoverTag) as SVGTextElement
  const doorHint = hl.mk('path', { class: 'door-hint nf' }, gWalls)

  // desks and chairs
  type Furn = { seat: (typeof SEATS)[number]; desk: HLT; chair: HLT; back: HLT }
  const furn: Furn[] = SEATS.map((seat) => ({ seat, desk: hl.solid(gScene), chair: hl.solid(gScene), back: hl.solid(gScene) }))
  furn.forEach((f) => {
    f.desk.g.classList.add('desk')
    f.chair.g.classList.add('chair')
    f.back.g.classList.add('chair')
  })

  // ---------- people ----------
  let nextId = 0
  const people: Person[] = []
  function person(name: string): Person {
    const body = hl.solid(gScene)
    const head = hl.mk('ellipse', { class: 'sil head' }, gScene) as SVGEllipseElement
    const p: Person = {
      id: nextId++, name, x: DX, y: -3, path: [], state: 'out', seat: -1, alpha: 0,
      h: hl.spring(17, { k: 120, c: 16 }), base: 18 + Math.round(Math.random() * 22), inSince: -1, minutes: 0, entries: 0,
      status: 'pending', wasInside: false, body, head, screen: [0, 0],
    }
    people.push(p)
    return p
  }
  NAMES.forEach((n) => person(n))

  // ---------- clock: one real second is one minute of the session, from 10:00 ----------
  const t0 = performance.now()
  const simMin = () => (performance.now() - t0) / 1000
  const clock = () => {
    const m = 10 * 60 + Math.floor(simMin())
    return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  }
  function settleMinutes(p: Person) {
    const live = p.inSince >= 0 ? simMin() - p.inSince : 0
    p.minutes = Math.min(60, p.base + live)
  }

  // ---------- routes ----------
  const inside = (p: Person) => p.state === 'walking' || p.state === 'seated' || p.state === 'passing'
  function routeIn(seat: number): Pt[] {
    const s = SEATS[seat], cy = corridor(s.y)
    return [[DX, 6], [DX, 13], [LANE_X, Math.min(13, cy)], [LANE_X, cy], [s.x, cy], [s.x, s.y]]
  }
  function routeOut(seat: number): Pt[] {
    return routeIn(seat).reverse().slice(1).concat([[DX, -4]])
  }
  const freeSeats = () => SEATS.map((s) => s.i).filter((i) => !people.some((p) => inside(p) && p.seat === i))
  const outsiders = () => people.filter((p) => p.state === 'out')

  function enter(p: Person, seat: number) {
    p.seat = seat
    p.x = DX
    p.y = -4
    p.path = routeIn(seat)
    p.state = 'walking'
    p.h.t = 17
  }
  function pass(p: Person) {
    // step 0: walk in under the camera, across the front of the room and out of the frame
    p.seat = -1
    p.x = DX
    p.y = -4
    p.path = [[DX, 6], [DX, 14], [44, 18], [70, 18]]
    p.state = 'passing'
    p.h.t = 17
  }
  function leave(p: Person) {
    if (p.state !== 'seated') return
    p.path = routeOut(p.seat)
    p.state = 'walking'
    p.h.t = 17
  }

  // ---------- recognition at the door ----------
  let scan: { p: Person; t: number } | null = null
  function crossed(p: Person, dir: 'in' | 'out') {
    const match = 96 + Math.round(Math.random() * 35) / 10
    if (dir === 'in') {
      p.entries++
      p.inSince = simMin()
      p.wasInside = true
    } else {
      settleMinutes(p)
      p.base = p.minutes
      p.inSince = -1
    }
    scan = { p, t: performance.now() }
    on.event({ kind: dir, id: p.id, name: p.name, time: clock(), match })
  }

  // ---------- step logic ----------
  let step = 0
  let nextAuto = performance.now() + 600
  let selected: Person | null = null
  const zoom = hl.spring(0, { k: 26, c: 10 })
  const rise = hl.spring(0, { k: 60, c: 12 })

  function setStep(n: number) {
    if (n === step) return
    step = n
    zoom.t = n === 0 ? 0 : 1
    rise.t = n === 0 ? 0 : 1
    nextAuto = performance.now() + 400
    if (n === 3 && !selected) {
      const first = people.find((p) => p.state === 'seated')
      if (first) select(first.id)
    }
    if (n !== 3) setSelected(null)
    B.wake()
  }

  function setSelected(p: Person | null) {
    selected = p
    on.select(p)
  }
  function select(id: number) {
    const p = people.find((q) => q.id === id) || null
    if (p) settleMinutes(p)
    setSelected(p)
  }
  function review(id: number, ok: boolean) {
    const p = people.find((q) => q.id === id)
    if (!p) return
    p.status = ok ? 'approved' : 'rejected'
    on.select(p)
  }
  function sendIn() {
    const o = outsiders()
    if (!o.length) return
    const p = o[Math.floor(Math.random() * o.length)]
    if (step === 0) pass(p)
    else {
      const f = freeSeats()
      if (f.length) enter(p, f[Math.floor(Math.random() * f.length)])
    }
  }

  function auto(now: number) {
    if (reduced || now < nextAuto) return
    const seated = people.filter((p) => p.state === 'seated')
    const busy = people.some((p) => p.state === 'walking' || p.state === 'passing')
    if (step === 0) {
      if (!people.some((p) => p.state === 'passing')) sendIn()
      nextAuto = now + 3200
    } else if (step === 1) {
      if (seated.length + people.filter((p) => p.state === 'walking').length < 7) sendIn()
      nextAuto = now + 1300
    } else if (step === 2) {
      if (!busy || Math.random() < 0.4) {
        if (seated.length > 4 && Math.random() < 0.55) leave(seated[Math.floor(Math.random() * seated.length)])
        else sendIn()
      }
      nextAuto = now + 2300
    } else {
      if (seated.length < 5) sendIn()
      else if (Math.random() < 0.5) {
        const others = seated.filter((p) => p !== selected)
        if (others.length > 4) leave(others[Math.floor(Math.random() * others.length)])
        else sendIn()
      }
      nextAuto = now + 4200
    }
  }

  // ---------- motion ----------
  const SPEED = 24
  function walk(p: Person, dt: number) {
    if (p.state === 'out' || p.state === 'seated') {
      p.alpha += ((p.state === 'out' ? 0 : 1) - p.alpha) * Math.min(1, dt * 8)
      return
    }
    let budget = SPEED * dt
    const yBefore = p.y
    while (budget > 0 && p.path.length) {
      const [tx, ty] = p.path[0]
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy)
      if (d <= budget) {
        p.x = tx
        p.y = ty
        budget -= d
        p.path.shift()
      } else {
        p.x += (dx / d) * budget
        p.y += (dy / d) * budget
        budget = 0
      }
    }
    // the camera line: just inside the door
    if (yBefore < 3 && p.y >= 3) crossed(p, 'in')
    if (yBefore >= 3 && p.y < 3) crossed(p, 'out')
    // fade in through the door, out when leaving through it (or past the frame in step 0)
    const target = p.y < 1 ? 0 : p.state === 'passing' && p.x > 58 ? 0 : 1
    p.alpha += (target - p.alpha) * Math.min(1, dt * 7)
    if (!p.path.length) {
      if (p.state === 'passing' || p.y < 0) {
        if (p.state === 'passing') crossedOutQuietly(p)
        p.state = 'out'
        p.seat = -1
        p.alpha = 0
      } else {
        p.state = 'seated'
        p.h.t = 8.5
      }
    }
  }
  // step 0's passers walk on out of the frame: they are still inside, just not drawn
  function crossedOutQuietly(p: Person) {
    settleMinutes(p)
    p.base = p.minutes
    p.inSince = -1
  }

  // ---------- drawing ----------
  const unit = hl.circ(1, 28)
  const ringAt = (r: HLT[], x: number, y: number) => r.map((q: HLT) => ({ ...q, u: q.u + x, v: q.v + y }))
  const FOOT = hl.circ(3.3, 14), SHOULDER = hl.circ(2.6, 14)
  const lerpBox = (t: number) => BOX_DOOR.map((a, i) => a.map((v, k) => v + (BOX_ROOM[i][k] - v) * t))

  let P: (x: number, y: number, z: number) => Pt = () => [0, 0]
  let C: HLT = null
  let front: HLT = null

  function camera() {
    const t = zoom.x
    C = hl.Cam(45, 0.5, S_DOOR + (S_ROOM - S_DOOR) * t)
    hl.fit(C, lerpBox(t), 200, 168 + 6 * t)
    P = hl.proj(C)
    front = hl.facing(C)
  }

  function drawRoom() {
    floor.setAttribute('d', hl.poly([P(0, 0, 0), P(W, 0, 0), P(W, D, 0), P(0, D, 0)]))
    let gd = ''
    for (let x = 20; x < W; x += 20) gd += hl.seg(P(x, 0, 0), P(x, D, 0))
    for (let y = 20; y < D; y += 20) gd += hl.seg(P(0, y, 0), P(W, y, 0))
    grid.setAttribute('d', gd)
    wallBack.setAttribute('d', hl.poly([P(0, 0, 0), P(W, 0, 0), P(W, 0, WALL), P(0, 0, WALL)]))
    wallLeft.setAttribute('d', hl.poly([P(0, 0, 0), P(0, D, 0), P(0, D, WALL), P(0, 0, WALL)]))
    wallTop.setAttribute('d', hl.open([P(0, D, WALL), P(0, 0, WALL), P(W, 0, WALL)]))
    const dp = [P(DOOR0, 0, 0), P(DOOR1, 0, 0), P(DOOR1, 0, DOOR_H), P(DOOR0, 0, DOOR_H)]
    door.setAttribute('d', hl.poly(dp))
    doorFrame.setAttribute('d', hl.open([dp[0], dp[3], dp[2], dp[1]]))
    board.setAttribute('d', hl.poly([P(0.2, 34, 9), P(0.2, 78, 9), P(0.2, 78, 24), P(0.2, 34, 24)]))
    let bl = ''
    for (const [y0, y1, z] of [[39, 62, 20], [39, 70, 16.5], [39, 55, 13]] as const) bl += hl.seg(P(0.3, y0, z), P(0.3, y1, z))
    boardLines.setAttribute('d', bl)
  }

  function drawFurniture() {
    const r = rise.x
    for (const f of furn) {
      const { x, y, dx, dy, i } = f.seat
      const k = Math.max(0, Math.min(1, r * 1.6 - (i % 3) * 0.12 - Math.floor(i / 3) * 0.16))
      const show = k > 0.02
      f.desk.g.style.display = f.chair.g.style.display = f.back.g.style.display = show ? '' : 'none'
      if (!show) continue
      const [dr, di] = hl.rings(dx - 8, dy - 5, dx + 8, dy + 5, 2, 1.2)
      hl.put(f.desk, hl.prism(P, front, dr, di, 0, 9 * k))
      const [cr, ci] = hl.rings(x - 3.4, y - 3.4, x + 3.4, y + 3.4, 1.4, 0.8)
      hl.put(f.chair, hl.prism(P, front, cr, ci, 0, 5 * k))
      const [br] = hl.rings(x - 3.4, y - 4.4, x + 3.4, y - 3.2, 0.5, 0.2)
      hl.put(f.back, hl.prism(P, front, br, null, 5 * k, 12 * k))
    }
  }

  function drawPerson(p: Person) {
    const show = p.alpha > 0.03
    p.body.g.style.display = p.head.style.display = show ? '' : 'none'
    if (!show) return
    const seated = p.state === 'seated'
    const z0 = seated ? 5 : 0
    const h = p.h.x
    const foot = ringAt(FOOT, p.x, p.y), sh = ringAt(SHOULDER, p.x, p.y)
    hl.put(p.body, { sil: hl.poly(hl.hull(hl.ringAt(P, foot, z0).concat(hl.ringAt(P, sh, z0 + h)))), crease: '' })
    const q = P(p.x, p.y, z0 + h + 3.2)
    const r = 2.3 * C.S
    p.head.setAttribute('cx', String(q[0]))
    p.head.setAttribute('cy', String(q[1]))
    p.head.setAttribute('rx', String(r))
    p.head.setAttribute('ry', String(r))
    p.screen = q
    p.body.g.style.opacity = p.head.style.opacity = String(Math.min(1, p.alpha))
    const scanned = scan && scan.p === p && performance.now() - scan.t < 1500
    const cls = scanned ? 'acc' : p === selected ? 'sel' : p.status === 'approved' ? 'ok' : p.status === 'rejected' ? 'bad' : ''
    p.body.g.setAttribute('class', `body ${cls}`)
    p.head.setAttribute('class', `sil head ${cls}`)
  }

  function depthOrder() {
    const items: { el: Element; d: number }[] = []
    for (const f of furn) {
      items.push({ el: f.back.g, d: f.seat.x + f.seat.y - 4.6 })
      items.push({ el: f.chair.g, d: f.seat.x + f.seat.y - 0.2 })
      items.push({ el: f.desk.g, d: f.seat.dx + f.seat.dy })
    }
    for (const p of people) {
      const d = p.x + p.y + (p.state === 'seated' ? 0.1 : 0)
      items.push({ el: p.body.g, d })
      items.push({ el: p.head, d: d + 0.01 })
    }
    items.sort((a, b) => a.d - b.d)
    let prev: ChildNode | null = null
    for (const it of items) {
      const want = prev ? prev.nextSibling : gScene.firstChild
      if (want !== it.el) gScene.insertBefore(it.el, want)
      prev = it.el as ChildNode
    }
  }

  // the camera: a small housing over the door that turns to whoever it is watching
  let aim: Pt = [DX, 14]
  function drawCamera(now: number, dt: number) {
    const [lx, ly, lz] = LENS
    const [hr, hi] = hl.rings(lx - 3, ly - 2.5, lx + 3, ly + 2.5, 1.2, 0.6)
    hl.put(cam, hl.prism(P, front, hr, hi, lz, lz + 3.5))
    const L = P(lx, ly + 2.5, lz + 1.4)
    lens.setAttribute('cx', String(L[0]))
    lens.setAttribute('cy', String(L[1]))
    lens.setAttribute('r', String(0.75 * C.S))
    const R = P(lx + 2, ly, lz + 3.5)
    rec.setAttribute('cx', String(R[0]))
    rec.setAttribute('cy', String(R[1]))
    rec.style.opacity = String(0.4 + 0.6 * ((Math.sin(now / 260) + 1) / 2))

    // who is it watching? the one just scanned, else whoever is nearest the door, else a slow sweep
    let target: Pt | null = null
    if (scan && now - scan.t < 1500 && scan.p.alpha > 0.1) target = [scan.p.x, scan.p.y]
    else {
      let best = 40
      for (const p of people) {
        if (p.alpha < 0.2 || p.state === 'seated') continue
        const d = Math.hypot(p.x - DX, p.y)
        if (d < best) {
          best = d
          target = [p.x, p.y]
        }
      }
    }
    if (!target) target = [DX + Math.sin(now / 1400) * 9, 15 + Math.cos(now / 1900) * 4]
    const k = Math.min(1, dt * 6)
    aim = [aim[0] + (target[0] - aim[0]) * k, aim[1] + (target[1] - aim[1]) * k]
    const ring = ringAt(unit.map((q: HLT) => ({ ...q, u: q.u * 6.5, v: q.v * 6.5 })), aim[0], aim[1])
    const pts = hl.ringAt(P, ring, 0.2)
    spot.setAttribute('d', hl.poly(pts))
    // the view: from the lens to the left and right edges of the spot on the floor
    let a = pts[0], b = pts[0]
    for (const q of pts) {
      if (q[0] < a[0]) a = q
      if (q[0] > b[0]) b = q
    }
    cone.setAttribute('d', hl.seg(L, a) + hl.seg(L, b))
    coneFill.setAttribute('d', hl.poly([L, a, ...pts.filter((q: Pt) => q[1] >= Math.min(a[1], b[1])), b]))
  }

  // the face frame and name tag over the person being matched
  function drawScan(now: number) {
    const on = scan && now - scan.t < 1500 && scan.p.alpha > 0.15
    frame.style.display = scanLine.style.display = tag.style.display = on ? '' : 'none'
    if (!on || !scan) return
    const t = (now - scan.t) / 1500
    const [hx, hy] = scan.p.screen
    const s = 2.3 * C.S + 4 - Math.min(1, t * 4) * 1.5
    const c = s * 0.45
    frame.setAttribute(
      'd',
      `M${hx - s} ${hy - s + c}V${hy - s}H${hx - s + c}M${hx + s - c} ${hy - s}H${hx + s}V${hy - s + c}` +
        `M${hx + s} ${hy + s - c}V${hy + s}H${hx + s - c}M${hx - s + c} ${hy + s}H${hx - s}V${hy + s - c}`,
    )
    const ly = hy - s + ((t * 3) % 1) * 2 * s
    scanLine.setAttribute('d', `M${hx - s + 1} ${ly}H${hx + s - 1}`)
    scanLine.style.opacity = t < 0.5 ? '1' : '0'
    const label = t < 0.4 ? 'Scanning…' : `${scan.p.name.split(' ')[0]} · matched`
    placeTag(tag, tagBox, tagText, label, hx, hy - s - 16)
  }

  function placeTag(g: Element, box: Element, text: SVGTextElement, label: string, x: number, y: number) {
    if (text.textContent !== label) text.textContent = label
    const w = label.length * 4.3 + 12
    box.setAttribute('width', String(w))
    box.setAttribute('x', String(-w / 2))
    text.setAttribute('x', '0')
    g.setAttribute('transform', `translate(${Math.max(w / 2 + 2, Math.min(400 - w / 2 - 2, x))} ${Math.max(4, y)})`)
  }

  // ---------- pointer ----------
  let hover: Person | null = null
  let overDoor = false
  const nearest = (pt: Pt) => {
    let best: Person | null = null, bd = 14
    for (const p of people) {
      if (p.alpha < 0.4) continue
      const d = Math.hypot(p.screen[0] - pt[0], p.screen[1] - pt[1] - 6)
      if (d < bd) {
        bd = d
        best = p
      }
    }
    return best
  }
  const isDoor = (pt: Pt) => {
    const w = hl.unproj(C, pt[0], pt[1], 0)
    // the door is a vertical opening: test its screen box instead of the floor
    const a = P(DOOR0, 0, 0), b = P(DOOR1, 0, DOOR_H)
    const x0 = Math.min(a[0], b[0]) - 6, x1 = Math.max(a[0], b[0]) + 6
    const y0 = Math.min(a[1], b[1]) - 6, y1 = Math.max(a[1], b[1]) + 6
    return (pt[0] > x0 && pt[0] < x1 && pt[1] > y0 && pt[1] < y1) || (w[1] < 6 && w[0] > DOOR0 - 4 && w[0] < DOOR1 + 4)
  }
  const offPointer = hl.pointer(stage, {
    move: (pt: Pt) => {
      hover = nearest(pt)
      overDoor = !hover && isDoor(pt)
      stage.style.cursor = hover || overDoor ? 'pointer' : ''
      B.wake()
    },
    down: (pt: Pt) => {
      const p = nearest(pt)
      if (p) {
        if (step === 2 && p.state === 'seated') leave(p)
        else if (step === 3) select(p.id)
      } else if (isDoor(pt)) sendIn()
      B.wake()
    },
    leave: () => {
      hover = null
      overDoor = false
      stage.style.cursor = ''
    },
  })

  // ---------- the loop ----------
  let lastTick = 0
  const B = hl.register(stage, (dt: number, now: number) => {
    dt = Math.min(dt, 0.05)
    hl.stepS(zoom, dt)
    hl.stepS(rise, dt)
    auto(now)
    for (const p of people) {
      walk(p, dt)
      hl.stepS(p.h, dt)
    }
    camera()
    drawRoom()
    drawFurniture()
    for (const p of people) drawPerson(p)
    depthOrder()
    drawCamera(now, dt)
    drawScan(now)
    // the door glows when it can be clicked
    const dp = [P(DOOR0, 0, 0), P(DOOR1, 0, 0), P(DOOR1, 0, DOOR_H), P(DOOR0, 0, DOOR_H)]
    doorHint.setAttribute('d', hl.poly(dp))
    doorHint.style.opacity = overDoor ? '1' : String(0.25 + 0.2 * Math.sin(now / 500))
    // hover tag
    const hp = hover && hover.alpha > 0.4 && !(scan && scan.p === hover && now - scan.t < 1500) ? hover : null
    hoverTag.style.display = hp ? '' : 'none'
    if (hp) {
      const hint = step === 2 && hp.state === 'seated' ? ' · click: step out' : step === 3 ? ' · click: review' : ''
      placeTag(hoverTag, hoverBox, hoverText, hp.name.split(' ')[0] + hint, hp.screen[0], hp.screen[1] - 2.3 * C.S - 14)
    }
    if (on.tick && now - lastTick > 500) {
      lastTick = now
      on.tick()
    }
    return true
  })

  return {
    setStep,
    select,
    review,
    sendIn: () => (sendIn(), B.wake()),
    people: () => people,
    clock,
    destroy: () => {
      B.unregister()
      offPointer()
      svg.remove()
    },
  }
}
