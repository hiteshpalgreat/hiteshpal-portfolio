import './bingo.css'
import { vid, img, UI_ASSETS } from './media'

/**
 * Bingo Champions case study. Kept light on purpose: no framework, no 3D. Images load lazily from
 * Framer's CDN at about the size they are shown, and every video loads only when it is about to
 * come on screen, plays while visible and pauses when it leaves.
 */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- UI asset library ----------
const assets = document.getElementById('assets')
if (assets)
  assets.innerHTML = UI_ASSETS.map(
    ([label, id]) =>
      `<li><img src="${img(id, 240)}" alt="" width="120" height="120" loading="lazy" decoding="async"><span>${label}</span></li>`,
  ).join('')

// ---------- videos ----------
const videos = [...document.querySelectorAll<HTMLVideoElement>('video[data-vid]')]
const vio = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const v = e.target as HTMLVideoElement
      if (e.isIntersecting) {
        if (!v.dataset.loaded) {
          v.dataset.loaded = '1'
          const path = v.dataset.vid!
          // WebM first (keeps transparency where a clip has it), MP4 for Safari
          for (const ext of ['webm', 'mp4'] as const) {
            if (ext === 'webm' && !path.endsWith('.webm')) continue
            const s = document.createElement('source')
            s.src = vid(path, ext)
            s.type = `video/${ext}`
            v.append(s)
          }
          v.load()
        }
        if (!reduced) v.play().catch(() => {})
      } else if (v.dataset.loaded) v.pause()
    }
  },
  { rootMargin: '300px 0px', threshold: 0.01 },
)
videos.forEach((v) => vio.observe(v))
if (reduced) videos.forEach((v) => (v.controls = true))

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

// ---------- parallax ----------
// Each [data-parallax] layer moves by speed x its section's distance from the middle of the screen,
// so the banner art drifts slower than the page. The hero also leans a little toward the pointer.
// Transforms only, one frame at a time, and only while the layer is near the screen.
if (!reduced) {
  const layers = [...document.querySelectorAll<HTMLElement>('[data-parallax]')].map((el) => ({
    el,
    speed: Number(el.dataset.parallax),
    box: el.parentElement as HTMLElement,
    visible: true,
  }))
  const near = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      const l = layers.find((x) => x.box === e.target)
      if (l) l.visible = e.isIntersecting
    }),
    { rootMargin: '200px 0px' },
  )
  layers.forEach((l) => near.observe(l.box))

  const heroCard = document.querySelector<HTMLElement>('.hero-card')
  let mx = 0, my = 0, tx = 0, ty = 0
  const fine = window.matchMedia('(pointer: fine)').matches
  if (heroCard && fine) {
    heroCard.addEventListener('pointermove', (e) => {
      const r = heroCard.getBoundingClientRect()
      tx = (e.clientX - r.left) / r.width - 0.5
      ty = (e.clientY - r.top) / r.height - 0.5
    })
    heroCard.addEventListener('pointerleave', () => (tx = ty = 0))
  }

  const tick = () => {
    mx += (tx - mx) * 0.08
    my += (ty - my) * 0.08
    const vh = window.innerHeight
    for (const l of layers) {
      if (!l.visible) continue
      const r = l.box.getBoundingClientRect()
      // scrolling down, a positive speed lags behind the page and a negative one runs ahead
      const off = (vh / 2 - (r.top + r.height / 2)) * l.speed
      const lean = l.box === heroCard ? `translate3d(${mx * -18}px, ${my * -12}px, 0) ` : ''
      l.el.style.transform = `${lean}translate3d(0, ${off.toFixed(1)}px, 0)`
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
