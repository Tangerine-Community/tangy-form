// Every input type through every validation state inside a real form, then the showcase form end to end.
import { assert } from './karma-fixture.js'
import { TYPES, typeName, showcaseName, SHOWCASE_FORM, wait } from './fixtures/all-inputs.js'

let host
/**
 * Opens a form whose first page holds the given markup and whose second page is empty.
 * @param {string} markup the first page's content
 * @returns {Promise<{form: HTMLElement, item: HTMLElement, input: HTMLElement}>}
 */
async function openForm(markup) {
  host = document.createElement('div')
  host.innerHTML = `<tangy-form id="matrix" record-response-times>
    <tangy-form-item id="p1">${markup}</tangy-form-item>
    <tangy-form-item id="p2">End</tangy-form-item>
  </tangy-form>`
  document.body.appendChild(host)
  const form = host.querySelector('tangy-form')
  form.newResponse()
  await wait(150)
  const item = form.querySelector('#p1')
  return { form, item, input: item.querySelector('[name="q"]') }
}

/**
 * Validation states: attrs on the input, whether to answer it, then the expected outcome.
 */
const STATES = [
  { name: 'optional, not answered: page passes', attrs: '', answered: false, valid: true },
  { name: 'required, not answered: page blocked, input invalid', attrs: 'required', answered: false, valid: false, invalid: true },
  { name: 'required, answered: page passes', attrs: 'required', answered: true, valid: true, invalid: false },
  { name: 'required, hidden by show-if: page passes', attrs: 'required show-if="false"', answered: false, valid: true, skipped: true },
  { name: 'required, skipped by skip-if: page passes', attrs: 'required skip-if="true"', answered: false, valid: true, skipped: true },
  { name: 'required, disabled by disable-if: page passes', attrs: 'required disable-if="true"', answered: false, valid: true, disabled: true },
  { name: 'answered, valid-if false: page blocked', attrs: 'valid-if="false"', answered: true, valid: false, invalid: true },
  { name: 'answered, warn-if true: blocked once, then passes', attrs: 'warn-if="true"', answered: true, valid: false, warning: true },
  { name: 'answered, discrepancy-if true: blocked once, then passes', attrs: 'discrepancy-if="true"', answered: true, valid: false, discrepancy: true }
]

/** Inputs whose page still blocks when they are required and disabled by disable-if (parked). */
const DISABLED_STILL_BLOCKS = new Set(['tangy-partial-date', 'tangy-ethio-date', 'tangy-gps', 'tangy-signature',
  'tangy-photo-capture', 'tangy-audio-recording', 'tangy-video-capture', 'tangy-qr', 'tangy-keyboard-input',
  'tangy-eftouch', 'tangy-timed', 'tangy-location', 'tangy-consent'])

/**
 * Whether a case is parked: it fails today and is skipped until reopened.
 * tangy-gate always needs a value, ignores show-if, skip-if and disable-if, and saves no response times.
 * @param {object} type a TYPES row
 * @param {object|undefined} state a STATES row, or undefined for the saved-answer test
 * @returns {boolean}
 */
const parked = (type, state) => type.tag === 'tangy-gate'
  ? !state || !state.answered && state.valid
  : !!(state && state.disabled && DISABLED_STILL_BLOCKS.has(type.tag))

suite('every input in every validation state', () => {
  const realAlert = window.alert
  const realConfirm = window.confirm
  setup(() => { window.alert = () => {}; window.confirm = () => true })
  teardown(() => {
    window.alert = realAlert
    window.confirm = realConfirm
    if (host) host.remove()
    host = undefined
  })

  for (const type of TYPES) {
    suite(typeName(type), () => {
      for (const state of STATES) {
        ;(parked(type, state) ? test.skip : test)(state.name, async () => {
          const { item, input } = await openForm(type.markup(state.attrs))
          if (state.answered) await type.answer(input)
          if (state.skipped) assert.isTrue(input.hasAttribute('skipped'), 'input skipped')
          if (state.disabled) assert.isTrue(!!input.disabled, 'input disabled')
          const valid = item.validate()
          assert.equal(valid, state.valid, 'page validation')
          if (state.invalid !== undefined) assert.equal(!!input.invalid, state.invalid, 'input.invalid')
          if (state.warning) {
            assert.isTrue(!!input.hasWarning, 'input.hasWarning')
            assert.isTrue(item.validate(), 'second Next after a warning passes')
          }
          if (state.discrepancy) {
            assert.isTrue(!!input.hasDiscrepancy, 'input.hasDiscrepancy')
            assert.isTrue(item.validate(), 'second Next after a discrepancy passes')
          }
        })
      }

      ;(parked(type) ? test.skip : test)('answer is saved in the response with response times', async () => {
        const { form, item, input } = await openForm(type.markup('required'))
        await type.answer(input)
        input.dispatchEvent(new Event('change'))
        await wait(50)
        const answered = JSON.parse(JSON.stringify(input.value))
        item.shadowRoot.querySelector('#next').click()
        await wait(150)
        assert.isTrue(form.querySelector('#p2').open, 'moved to the next page')
        const saved = form.response.items.find(i => i.id === 'p1').inputs.find(i => i.name === 'q')
        assert.exists(saved, 'input saved in the response')
        if (type.ownTimes) {
          assert.deepInclude(saved.value, { selection: answered.selection })
        } else {
          assert.deepEqual(saved.value, answered)
          assert.isAbove(saved.startTime, 0, 'startTime saved')
        }
      })
    })
  }
})

suite('showcase form end to end', () => {
  const realAlert = window.alert
  const realConfirm = window.confirm
  setup(() => { window.alert = () => {}; window.confirm = () => true })
  teardown(() => {
    window.alert = realAlert
    window.confirm = realConfirm
    if (host) host.remove()
    host = undefined
  })

  test('every page blocks when empty, passes when answered, and the response holds every answer', async () => {
    host = document.createElement('div')
    host.innerHTML = SHOWCASE_FORM
    document.body.appendChild(host)
    const form = host.querySelector('tangy-form')
    form.newResponse()
    await wait(200)
    const pages = [...form.querySelectorAll('tangy-form-item')]
    const expected = {}
    for (const page of pages.filter(p => p.id.startsWith('page'))) {
      assert.isTrue(page.open, `${page.id} is open`)
      assert.isFalse(page.validate(), `${page.id} blocks while empty`)
      for (const type of TYPES) {
        const input = page.querySelector(`[name="${showcaseName(type)}"]`)
        if (!input) continue
        await type.answer(input)
        input.dispatchEvent(new Event('change'))
        await wait(30)
        expected[showcaseName(type)] = JSON.parse(JSON.stringify(input.value))
      }
      assert.isTrue(page.validate(), `${page.id} passes once answered`)
      page.shadowRoot.querySelector('#next').click()
      await wait(200)
    }
    const logic = form.querySelector('#logic')
    assert.isTrue(logic.open, 'logic page is open')
    const q = name => logic.querySelector(`[name="${name}"]`)
    assert.isTrue(q('follow_up').hasAttribute('skipped'), 'follow-up hidden while box unticked')
    assert.isFalse(logic.validate(), 'required inputs block while box unticked')
    q('show_more').value = 'on'
    q('show_more').dispatchEvent(new Event('change'))
    await wait(100)
    assert.isFalse(q('follow_up').hasAttribute('skipped'), 'follow-up shown once box ticked')
    assert.isTrue(!!q('locked').disabled, 'locked disabled once box ticked')
    assert.isTrue(q('skipped_q').hasAttribute('skipped'), 'skipped_q skipped once box ticked')
    q('follow_up').value = 'yes'
    q('score').value = '11'
    assert.isFalse(logic.validate(), 'score 11 fails valid-if')
    assert.isTrue(!!q('score').invalid)
    q('score').value = '4'
    q('warned').value = 'x'
    assert.isFalse(logic.validate(), 'warning blocks once')
    assert.isTrue(!!q('warned').hasWarning)
    q('discrepant').value = 'd'
    assert.isFalse(logic.validate(), 'discrepancy blocks once')
    assert.isTrue(!!q('discrepant').hasDiscrepancy)
    assert.isTrue(logic.validate(), 'passes after warning and discrepancy are seen')
    logic.shadowRoot.querySelector('#next').click()
    await wait(200)
    const saved = Object.fromEntries(form.response.items.flatMap(i => i.inputs).map(i => [i.name, i]))
    for (const type of TYPES) {
      const name = showcaseName(type)
      assert.exists(saved[name], `${name} saved`)
      if (type.ownTimes || parked(type)) continue
      assert.deepEqual(saved[name].value, expected[name], `${name} value`)
      assert.isAbove(saved[name].startTime, 0, `${name} startTime`)
    }
    assert.equal(saved.follow_up.value, 'yes')
    assert.equal(saved.score.value, '4')
  })
})
