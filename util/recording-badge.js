import { t } from './t.js'

// One "Recording" badge for the whole page while any BACKGROUND recording runs. It lives on
// document.body because a fixed overlay cannot live inside a section that scrolls or is not
// rendered: the background input's own indicator is gone on every other section.
// Hosts place it below their header with --tangy-recording-badge-top (default 64px).
const live = new Set()
let badge = null
let clock = null

const STYLE = `
.tangy-recording-badge {
  position: fixed;
  top: var(--tangy-recording-badge-top, 64px);
  left: 12px;
  z-index: 1000001;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: #fff;
  border: 1px solid #EF4B28;
  border-radius: 16px;
  color: #000;
  font: 14px/1.4 Roboto, "Helvetica Neue", Arial, sans-serif;
  box-shadow: 0 1px 4px rgba(0, 0, 0, .2);
  pointer-events: none;
}
html[dir=rtl] .tangy-recording-badge { left: auto; right: 12px; }
.tangy-recording-badge .dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #EF4B28;
  animation: tangy-rec-blink 1s step-end infinite;
}
@keyframes tangy-rec-blink { 50% { opacity: .25; } }
@media (prefers-reduced-motion: reduce) { .tangy-recording-badge .dot { animation: none; } }
`

// t-select fires 'lang-ready' on <body> after a language switch.
function relabel() {
  if (badge) badge.querySelector('.label').textContent = t('Recording')
}

const pad = (n) => String(Math.floor(n)).padStart(2, '0')

function tick() {
  const session = live.values().next().value
  if (!badge || !session || !session.startTime) return
  const seconds = (session.previousSeconds || 0) + (Date.now() - session.startTime) / 1000
  badge.querySelector('.time').textContent = `${pad(seconds / 60)}:${pad(seconds % 60)}`
}

export function showRecordingBadge(session) {
  live.add(session)
  if (!document.getElementById('tangy-recording-badge-style')) {
    const style = document.createElement('style')
    style.id = 'tangy-recording-badge-style'
    style.textContent = STYLE
    document.head.appendChild(style)
  }
  if (!badge) {
    badge = document.createElement('div')
    badge.className = 'tangy-recording-badge'
    badge.setAttribute('role', 'status')
    badge.setAttribute('aria-live', 'polite')
    badge.innerHTML = `<span class="dot"></span><span class="label"></span><span class="time" aria-hidden="true"></span>`
    relabel()
    document.body.addEventListener('lang-ready', relabel)
    document.body.appendChild(badge)
    document.documentElement.classList.add('tangy-recording-active')
    clock = setInterval(tick, 1000)
  }
  tick()
}

export function hideRecordingBadge(session) {
  live.delete(session)
  if (live.size || !badge) return
  clearInterval(clock)
  document.body.removeEventListener('lang-ready', relabel)
  badge.remove()
  badge = null
  document.documentElement.classList.remove('tangy-recording-active')
}

// How far from the top of the viewport a pinned grid bar must sit to stay clear of the badge.
export function recordingBadgeClearance() {
  return badge ? Math.ceil(badge.getBoundingClientRect().bottom) + 4 : 0
}
