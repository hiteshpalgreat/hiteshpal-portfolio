import './klockin.css'
import { mountHowItWorks, type HiwEvent, type Person } from './howItWorks'

/**
 * Klockin case study. Light on purpose: no framework and no 3D library. The product screens are small
 * WebP files in /public, loaded lazily. The one moving piece is "How it works", a Hairline drawing pinned
 * on screen while its section scrolls past; the scroll picks the step, and the cards beside it follow
 * what happens in the drawing.
 */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- reveal on scroll ----------
const rio = new IntersectionObserver(
  (entries) => {
    for (const e of entries)
      if (e.isIntersecting) {
        e.target.classList.add('in')
        rio.unobserve(e.target)
      }
  },
  { rootMargin: '0px 0px -8% 0px' },
)
document.querySelectorAll('.rv').forEach((el) => rio.observe(el))

// ---------- palette: click a swatch to copy its hex ----------
document.querySelectorAll<HTMLButtonElement>('.sw').forEach((b) =>
  b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.hex!)
      b.classList.add('copied')
      window.setTimeout(() => b.classList.remove('copied'), 1200)
    } catch {
      /* clipboard blocked */
    }
  }),
)

// ---------- hero parallax: the banner art drifts slower than the page, and leans toward the pointer ----------
if (!reduced) {
  const card = document.querySelector<HTMLElement>('.hero-card')
  const media = document.querySelector<HTMLElement>('.hero-media')
  if (card && media) {
    let mx = 0, my = 0, tx = 0, ty = 0, visible = true
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(card)
    if (window.matchMedia('(pointer: fine)').matches) {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect()
        tx = (e.clientX - r.left) / r.width - 0.5
        ty = (e.clientY - r.top) / r.height - 0.5
      })
      card.addEventListener('pointerleave', () => (tx = ty = 0))
    }
    const tick = () => {
      if (visible) {
        mx += (tx - mx) * 0.08
        my += (ty - my) * 0.08
        const r = card.getBoundingClientRect()
        const off = (window.innerHeight / 2 - (r.top + r.height / 2)) * 0.22
        media.style.transform = `translate3d(${mx * -18}px, ${(my * -12 + off).toFixed(1)}px, 0)`
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }
}


// ---------- personas: tabs, one panel at a time ----------
{
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('.pt')]
  const panels = [...document.querySelectorAll<HTMLElement>('.pp')]
  const show = (i: number, focus = false) => {
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i))
      t.tabIndex = k === i ? 0 : -1
    })
    panels.forEach((p, k) => {
      p.hidden = k !== i
      p.classList.toggle('on', k === i)
    })
    if (focus) tabs[i].focus()
    tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(i))
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
      if (d) {
        e.preventDefault()
        show((i + d + tabs.length) % tabs.length, true)
      }
    })
  })
  if (tabs.length) tabs.forEach((t, k) => (t.tabIndex = k === 0 ? 0 : -1))
}

// ---------- icons: filter by group ----------
{
  const cells = [...document.querySelectorAll<HTMLLIElement>('.ic-grid li')]
  cells.forEach((li, i) => li.style.setProperty('--n', String(i)))
  document.querySelectorAll<HTMLLIElement>('.subj-grid li').forEach((li, i) => li.style.setProperty('--n', String(i % 9)))
  const btns = [...document.querySelectorAll<HTMLButtonElement>('.ic-filter button')]
  btns.forEach((b) =>
    b.addEventListener('click', () => {
      btns.forEach((x) => x.classList.toggle('on', x === b))
      const g = b.dataset.g
      cells.forEach((li) => li.classList.toggle('off', g !== 'all' && li.dataset.g !== g))
    }),
  )
}


// ---------- vision: pinned while you scroll; each third of the scroll is one tab, and the row snaps to its panels ----------
{
  const pin = document.querySelector<HTMLElement>('.vis-pin')
  const track = document.querySelector<HTMLElement>('.vis-track')
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('.vt')]
  const panels = [...document.querySelectorAll<HTMLElement>('.vp')]
  if (pin && track && tabs.length && panels.length) {
    const n = tabs.length
    let active = -1
    let at = -1
    // on a phone only one panel fits, so every panel gets its own step; wider screens step a tab at a time
    const narrow = () => window.innerWidth <= 760
    const slideTo = (el: HTMLElement) => {
      const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0
      const max = Math.max(0, track.scrollWidth - track.clientWidth)
      const x = Math.min(max, Math.max(0, el.offsetLeft - pad))
      track.style.setProperty('--tx', `${-x}px`)
    }
    const counts = tabs.map((_, g) => panels.filter((p) => p.dataset.g === String(g)).length)
    const span = () => pin.offsetHeight - window.innerHeight
    const update = (force = false) => {
      const r = pin.getBoundingClientRect()
      const p = Math.min(0.9999, Math.max(0, -r.top / Math.max(1, span())))
      let g: number, local: number, target: HTMLElement
      if (narrow()) {
        const i = Math.floor(p * panels.length)
        target = panels[i]
        g = Number(target.dataset.g)
        const first = panels.indexOf(panels.find((q) => q.dataset.g === String(g))!)
        local = (p * panels.length - first) / counts[g]
      } else {
        g = Math.min(n - 1, Math.floor(p * n))
        target = panels.find((q) => q.dataset.g === String(g))!
        local = p * n - g
      }
      const key = panels.indexOf(target)
      if (key !== at || force) {
        at = key
        slideTo(target)
      }
      if (g !== active) {
        active = g
        tabs.forEach((t, i) => {
          t.classList.toggle('on', i === g)
          t.setAttribute('aria-selected', String(i === g))
        })
      }
      tabs[g].style.setProperty('--local', Math.min(1, local).toFixed(3))
    }
    window.addEventListener('scroll', () => update(), { passive: true })
    window.addEventListener('resize', () => update(true))
    update(true)

    // a tab click scrolls the page to the start of its stretch
    tabs.forEach((t, i) =>
      t.addEventListener('click', () => {
        const before = counts.slice(0, i).reduce((a, c) => a + c, 0)
        const f = narrow() ? (before + 0.1) / panels.length : (i + 0.04) / n
        const top = pin.getBoundingClientRect().top + window.scrollY + span() * f
        window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
      }),
    )
    tabs.forEach((t, i) =>
      t.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (d) {
          e.preventDefault()
          const k = (i + d + n) % n
          tabs[k].focus()
          tabs[k].click()
        }
      }),
    )
  }
}

// ============================================================
// How it works
// ============================================================
const stage = document.getElementById('hiw-stage')
const track = document.querySelector<HTMLElement>('.hiw-track')
const cardEl = document.getElementById('hiw-card')
const hint = document.getElementById('hiw-hint')
const steps = [...document.querySelectorAll<HTMLLIElement>('#hiw-steps li')]

if (stage && track && cardEl && hint) {
  const HINTS = [
    'Click the door to send someone in',
    'Click the door to send someone in',
    'Click anyone seated to make them step out',
    'Click anyone to review their record',
  ]
  const log: HiwEvent[] = []
  let lastMatch: HiwEvent | null = null
  let selected: Person | null = null
  let step = -1
  let matchTimer = 0

  const initials = (n: string) => n.split(' ').map((w) => w[0]).join('').slice(0, 2)
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

  const hiw = mountHowItWorks(stage, {
    event: (e) => {
      log.unshift(e)
      if (log.length > 30) log.pop()
      if (e.kind === 'in') {
        lastMatch = e
        window.clearTimeout(matchTimer)
        matchTimer = window.setTimeout(render, 600) // let the frame and "scanning" play before the match lands
      }
      render()
    },
    select: (p) => {
      selected = p
      if (step === 3) render()
    },
    tick: () => {
      if (step === 1 || step === 2) render()
      if (step === 3 && selected) hiw.select(selected.id)
    },
  })

  // the cards, one per step
  function render() {
    if (!cardEl) return
    const people = hiw.people()
    const inRoom = people.filter((p) => p.state === 'seated')
    if (step <= 0) {
      const m = lastMatch
      cardEl.innerHTML = `
        <div class="hc-head"><span>Camera 01 · Main door</span><span class="hc-live">Live</span></div>
        ${
          m
            ? `<div class="hc-person"><span class="hc-avatar">${initials(m.name)}</span><div><div class="hc-name">${esc(m.name)}</div><div class="hc-sub">Recognised at ${m.time}</div></div></div>
               <div class="hc-match"><span class="hc-big">${m.match.toFixed(1)}%</span><span class="hc-sub">face match</span></div>
               <div class="hc-row"><span>Enrolled photos compared</span><span>3 angles</span></div>
               <div class="hc-row"><span>Status</span><span style="color:#a6e07e">Marked IN</span></div>`
            : `<p class="hc-empty">Waiting for someone at the door…</p><div class="hc-scan"><i></i></div>`
        }`
    } else if (step === 1) {
      cardEl.innerHTML = `
        <div class="hc-head"><span>Room 204 · Session 10:00 to 11:00</span><span class="hc-live">${hiw.clock()}</span></div>
        <div class="hc-match"><span class="hc-big">${inRoom.length}<span style="opacity:.4">/9</span></span><span class="hc-sub">seated now</span></div>
        <div class="hc-seats">${Array.from({ length: 9 }, (_, i) => `<span class="${inRoom.some((p) => p.seat === i) ? 'on' : ''}"></span>`).join('')}</div>
        <div class="hc-row"><span>Presence threshold</span><span>75% of the session</span></div>
        <div class="hc-row"><span>Counted by</span><span>Time in the room, not one sighting</span></div>`
    } else if (step === 2) {
      const rows = log.slice(0, 6)
      cardEl.innerHTML = `
        <div class="hc-head"><span>Attendance log · Room 204</span><span class="hc-live">${hiw.clock()}</span></div>
        ${
          rows.length
            ? `<ul class="hc-log">${rows
                .map((e) => `<li><time>${e.time}</time><span>${esc(e.name)}</span><span class="${e.kind === 'in' ? 'chip-in' : 'chip-out'}">${e.kind.toUpperCase()}</span></li>`)
                .join('')}</ul>`
            : '<p class="hc-empty">Waiting for the first movement…</p>'
        }`
    } else {
      const p = selected
      if (!p) {
        cardEl.innerHTML = `<div class="hc-head"><span>Review</span></div><p class="hc-empty">Click anyone in the room to open their record.</p>`
        return
      }
      const pct = Math.round((p.minutes / 60) * 100)
      const ok = pct >= 75
      const status =
        p.status === 'approved'
          ? '<p class="hc-status ok">Approved. This record goes to reports.</p>'
          : p.status === 'rejected'
            ? '<p class="hc-status bad">Rejected. Flagged for a manual check.</p>'
            : ''
      cardEl.innerHTML = `
        <div class="hc-head"><span>Attendance record</span><span>${hiw.clock()}</span></div>
        <div class="hc-person"><span class="hc-avatar" style="background:#ffc300">${initials(p.name)}</span><div><div class="hc-name">${esc(p.name)}</div><div class="hc-sub">${p.state === 'seated' ? 'In the room now' : 'Out of the room'}</div></div></div>
        <div class="hc-row" style="margin-top:12px"><span>Time in this session</span><span>${Math.round(p.minutes)} of 60 min</span></div>
        <div class="hc-bar"><i class="${ok ? '' : 'low'}" style="width:${Math.min(100, pct)}%"></i><b style="left:75%"></b></div>
        <div class="hc-row"><span>Threshold 75%</span><span style="color:${ok ? '#a6e07e' : '#ffd84d'}">${ok ? 'Met' : 'Below threshold'} · ${pct}%</span></div>
        <div class="hc-row"><span>Entries today</span><span>${Math.max(1, p.entries)}</span></div>
        <div class="hc-actions"><button class="hc-approve" data-ok="1">Approve</button><button class="hc-reject" data-ok="0">Reject</button></div>
        ${status}`
      cardEl.querySelectorAll<HTMLButtonElement>('.hc-actions button').forEach((b) =>
        b.addEventListener('click', () => hiw.review(p.id, b.dataset.ok === '1')),
      )
    }
  }

  function setStep(n: number) {
    if (n === step) return
    step = n
    hiw.setStep(n)
    steps.forEach((li, i) => {
      li.classList.toggle('on', i === n)
      li.classList.toggle('done', i < n)
    })
    hint!.textContent = HINTS[n]
    render()
  }

  // the scroll picks the step: the pinned stretch is split into four equal parts
  function onScroll() {
    const r = track!.getBoundingClientRect()
    const span = r.height - window.innerHeight
    const t = Math.min(0.999, Math.max(0, -r.top / span))
    setStep(Math.floor(t * 4))
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
  onScroll()

  // clicking a step jumps the page to it
  steps.forEach((li, i) =>
    li.querySelector('button')!.addEventListener('click', () => {
      const r = track.getBoundingClientRect()
      const span = r.height - window.innerHeight
      window.scrollTo({ top: window.scrollY + r.top + span * ((i + 0.5) / 4), behavior: reduced ? 'auto' : 'smooth' })
    }),
  )
}
