// Every answerable input type with markup and a way to answer it, plus a showcase form built from them.
import '../../tangy-form.js'
import '../../input/tangy-input.js'
import '../../input/tangy-checkbox.js'
import '../../input/tangy-checkboxes.js'
import '../../input/tangy-rank.js'
import '../../input/tangy-radio-buttons.js'
import '../../input/tangy-radio-blocks.js'
import '../../input/tangy-select.js'
import '../../input/tangy-toggle.js'
import '../../input/tangy-partial-date.js'
import '../../input/tangy-ethio-date.js'
import '../../input/tangy-location.js'
import '../../input/tangy-gps.js'
import '../../input/tangy-signature.js'
import '../../input/tangy-photo-capture.js'
import '../../input/tangy-audio-recording.js'
import '../../input/tangy-video-capture.js'
import '../../input/tangy-qr.js'
import '../../input/tangy-keyboard-input.js'
import '../../input/tangy-consent.js'
import '../../input/tangy-timed.js'
import '../../input/tangy-untimed-grid.js'
import '../../input/tangy-eftouch.js'
import '../../input/tangy-gate.js'

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const OPTIONS = '<option value="1">One</option><option value="2">Two</option><option value="3">Three</option>'
const GRID = '<option value="a">a</option><option value="b">b</option><option value="c">c</option><option value="d">d</option>'
const PICTURES = '<option width=30 height=50 src="/base/test/assets/images/cat.png" value="cat"></option><option width=30 height=50 src="/base/test/assets/images/dog.png" value="dog"></option>'

/**
 * Turns on the first option of a radio or checkbox group.
 * @param {HTMLElement} el the group input
 */
const pickFirst = async el => {
  el.value = el.value.map((option, i) => ({ ...option, value: i === 0 ? 'on' : '' }))
  await wait(50)
}

/**
 * Marks the third grid item as last attempted.
 * @param {HTMLElement} el a timed or untimed grid
 */
const markLastAttempted = async el => {
  const names = [...el.querySelectorAll('option')].map(option => option.value)
  el.value = names.map((name, i) => ({ name, value: i === 0 ? 'on' : '', highlighted: i === 2 }))
  await wait(20)
}

/**
 * Chooses the first entry at each level of a tangy-location.
 * @param {HTMLElement} el the location input
 */
const pickLocation = async el => {
  for (let i = 0; i < 40 && !el.locationListLoaded; i++) await wait(50)
  const levels = el.shadowRoot.querySelectorAll('select').length
  for (let level = 0; level < levels; level++) {
    const select = el.shadowRoot.querySelectorAll('select')[level]
    select.value = [...select.options].find(o => o.value).value
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await wait(50)
  }
}

/**
 * One row per input type.
 * markup(attrs) returns the element named "q" with extra attributes; answer(el) gives it a valid answer.
 * ownTimes: the input stores response times inside its value.
 */
export const TYPES = [
  { tag: 'tangy-input', page: 'Text and dates', markup: a => `<tangy-input name="q" label="Name" ${a}></tangy-input>`, answer: async el => { el.value = 'Amina' } },
  { tag: 'tangy-input', variant: 'number', page: 'Text and dates', markup: a => `<tangy-input name="q" type="number" label="Age" ${a}></tangy-input>`, answer: async el => { el.value = '7' } },
  { tag: 'tangy-partial-date', page: 'Text and dates', markup: a => `<tangy-partial-date name="q" label="Birth date" ${a}></tangy-partial-date>`, answer: async el => { el.value = '2013-09-23' } },
  { tag: 'tangy-ethio-date', page: 'Text and dates', markup: a => `<tangy-ethio-date name="q" label="Ethiopian date" ${a}></tangy-ethio-date>`, answer: async el => { el.value = '2013-09-23' } },
  { tag: 'tangy-radio-buttons', page: 'Choices', markup: a => `<tangy-radio-buttons name="q" label="Pick one" ${a}>${OPTIONS}</tangy-radio-buttons>`, answer: pickFirst },
  { tag: 'tangy-radio-blocks', page: 'Choices', markup: a => `<tangy-radio-blocks name="q" label="Pick a block" ${a}>${OPTIONS}</tangy-radio-blocks>`, answer: pickFirst },
  { tag: 'tangy-checkboxes', page: 'Choices', markup: a => `<tangy-checkboxes name="q" label="Pick any" ${a}>${OPTIONS}</tangy-checkboxes>`, answer: pickFirst },
  { tag: 'tangy-rank', page: 'Choices', markup: a => `<tangy-rank name="q" label="Rank them" ${a}>${OPTIONS}</tangy-rank>`, answer: async el => { el.shadowRoot.querySelectorAll('.rank-option').forEach(b => b.click()); await wait(50) } },
  { tag: 'tangy-checkbox', page: 'Choices', markup: a => `<tangy-checkbox name="q" ${a}>I agree</tangy-checkbox>`, answer: async el => { el.value = 'on' } },
  { tag: 'tangy-toggle', page: 'Choices', markup: a => `<tangy-toggle name="q" ${a}>Switch</tangy-toggle>`, answer: async el => { el.value = 'on' } },
  { tag: 'tangy-select', page: 'Choices', markup: a => `<tangy-select name="q" label="Choose" ${a}>${OPTIONS}</tangy-select>`, answer: async el => { el.value = '2' } },
  { tag: 'tangy-gps', page: 'Capture', markup: a => `<tangy-gps name="q" ${a}></tangy-gps>`, answer: async el => { el.value = { latitude: -1.28, longitude: 36.82, accuracy: 12 } } },
  { tag: 'tangy-signature', page: 'Capture', markup: a => `<tangy-signature name="q" ${a}></tangy-signature>`, answer: async el => { el.value = IMAGE } },
  { tag: 'tangy-photo-capture', page: 'Capture', markup: a => `<tangy-photo-capture name="q" ${a}></tangy-photo-capture>`, answer: async el => { el.value = IMAGE } },
  { tag: 'tangy-audio-recording', page: 'Capture', markup: a => `<tangy-audio-recording name="q" ${a}></tangy-audio-recording>`, answer: async el => { el.value = 'blob:https://example.test/audio'; el.durationSeconds = 5 } },
  { tag: 'tangy-video-capture', page: 'Capture', markup: a => `<tangy-video-capture name="q" ${a}></tangy-video-capture>`, answer: async el => { el.value = 'blob:https://example.test/video' } },
  { tag: 'tangy-qr', page: 'Capture', markup: a => `<tangy-qr name="q" ${a}></tangy-qr>`, answer: async el => { el.value = 'STUDENT-42' } },
  { tag: 'tangy-keyboard-input', page: 'Assessment', markup: a => `<tangy-keyboard-input name="q" keys="a b c" ${a}></tangy-keyboard-input>`, answer: async el => { el.value = 'ab' } },
  { tag: 'tangy-eftouch', page: 'Assessment', ownTimes: true, markup: a => `<tangy-eftouch name="q" label="Pick the cat" ${a}>${PICTURES}</tangy-eftouch>`, answer: async el => { el.value = { selection: ['cat'], correct: true } } },
  { tag: 'tangy-timed', page: 'Assessment', markup: a => `<tangy-timed name="q" columns="2" duration="60" ${a}>${GRID}</tangy-timed>`, answer: markLastAttempted },
  { tag: 'tangy-untimed-grid', page: 'Assessment', markup: a => `<tangy-untimed-grid name="q" columns="2" ${a}>${GRID}</tangy-untimed-grid>`, answer: markLastAttempted },
  { tag: 'tangy-gate', page: 'Assessment', markup: a => `<tangy-gate name="q" inquiry="Ready?" ${a}></tangy-gate>`, answer: async el => { el.value = true } },
  { tag: 'tangy-location', page: 'Location', markup: a => `<tangy-location name="q" location-src="/base/test/location-list.json" ${a}></tangy-location>`, answer: pickLocation },
  { tag: 'tangy-consent', page: 'Consent', markup: a => `<tangy-consent name="q" prompt="Do you agree to take part?" ${a}></tangy-consent>`, answer: async el => { el.value = 'yes' } }
]

/**
 * Display name of a row, e.g. "tangy-input (number)".
 * @param {object} type a TYPES row
 * @returns {string}
 */
export const typeName = type => type.variant ? `${type.tag} (${type.variant})` : type.tag

/** Input name used for a row inside the showcase form. */
export const showcaseName = type => typeName(type).replace(/[^a-z0-9]+/g, '_')

const PAGES = [...new Set(TYPES.map(type => type.page))]

/**
 * The showcase form: one page per group, every input required, plus a logic page.
 * all-inputs.spec.js fills it page by page and checks the saved response.
 */
export const SHOWCASE_FORM = `
<tangy-form id="all-inputs-showcase" title="All inputs showcase" record-response-times>
  ${PAGES.map((page, i) => `
  <tangy-form-item id="page${i + 1}" title="${page}">
    ${TYPES.filter(type => type.page === page)
      .map(type => type.markup('required').replace('name="q"', `name="${showcaseName(type)}"`)).join('\n    ')}
  </tangy-form-item>`).join('')}
  <tangy-form-item id="logic" title="Logic">
    <tangy-checkbox name="show_more">Show the follow-up question</tangy-checkbox>
    <tangy-input name="follow_up" label="Follow-up" required show-if="getValue('show_more') === 'on'"></tangy-input>
    <tangy-input name="locked" label="Locked when the box is ticked" required disable-if="getValue('show_more') === 'on'"></tangy-input>
    <tangy-input name="skipped_q" label="Skipped when the box is ticked" required skip-if="getValue('show_more') === 'on'"></tangy-input>
    <tangy-input name="score" type="number" label="Score 0-10" valid-if="input.value >= 0 && input.value <= 10"></tangy-input>
    <tangy-input name="warned" label="Warns on x" warn-if="input.value === 'x'"></tangy-input>
    <tangy-input name="discrepant" label="Discrepancy on d" discrepancy-if="input.value === 'd'"></tangy-input>
  </tangy-form-item>
  <tangy-form-item id="end" title="End">Done.</tangy-form-item>
</tangy-form>`
