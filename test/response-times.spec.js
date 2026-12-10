import { assert } from './karma-fixture.js';
import '../tangy-form.js'
import '../input/tangy-input.js'
import '../input/tangy-radio-buttons.js'
import '../input/tangy-checkboxes.js'
import '../input/tangy-select.js'
import '../input/tangy-keyboard-input.js'
import '../input/tangy-signature.js'
import '../input/tangy-consent.js'
import '../input/tangy-eftouch.js'
import '../input/tangy-timed.js'

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const TIMES = ['startTime', 'firstSelectionTime', 'selectionTime']

/**
 * Mounts markup inside a container, optionally opted into response times.
 * @param {string} markup the inputs to mount
 * @param {boolean} recordTimes whether the container carries record-response-times
 * @returns {Promise<HTMLElement>} the container
 */
async function mount(markup, recordTimes = true) {
  const host = document.createElement('div')
  if (recordTimes) host.setAttribute('record-response-times', '')
  host.innerHTML = markup
  document.body.appendChild(host)
  await wait(100)
  return host
}

const CHANGE_INPUTS = {
  'tangy-input': '<tangy-input name="a" label="A"></tangy-input>',
  'tangy-radio-buttons': '<tangy-radio-buttons name="a"><option value="1">1</option></tangy-radio-buttons>',
  'tangy-checkboxes': '<tangy-checkboxes name="a"><option value="1">1</option></tangy-checkboxes>',
  'tangy-select': '<tangy-select name="a"><option value="1">1</option></tangy-select>'
}

suite('response times', () => {
  let host
  const realConfirm = window.confirm
  setup(() => { window.confirm = () => true })
  teardown(() => {
    window.confirm = realConfirm
    if (host) host.remove()
    host = undefined
  })

  for (const [tag, markup] of Object.entries(CHANGE_INPUTS)) {
    test(`${tag}: start on show, first and latest answer on change`, async () => {
      host = await mount(markup)
      const input = host.querySelector(tag)
      assert.isAbove(input.getProps().startTime, 0)
      input.dispatchEvent(new Event('change'))
      const first = input.getProps().firstSelectionTime
      assert.isAbove(first, 0)
      await wait(20)
      input.dispatchEvent(new Event('change'))
      const props = input.getProps()
      assert.equal(props.firstSelectionTime, first)
      assert.isAbove(props.selectionTime, first)
    })
  }

  test('a form without record-response-times saves no times', async () => {
    host = await mount(CHANGE_INPUTS['tangy-input'], false)
    const input = host.querySelector('tangy-input')
    input.dispatchEvent(new Event('change'))
    for (const key of TIMES) assert.notProperty(input.getProps(), key)
  })

  test('a resumed response keeps its times', async () => {
    host = await mount(CHANGE_INPUTS['tangy-input'])
    const input = host.querySelector('tangy-input')
    input.setProps({ value: 'x', startTime: 11, firstSelectionTime: 22, selectionTime: 33 })
    const props = input.getProps()
    assert.deepEqual([props.startTime, props.firstSelectionTime, props.selectionTime], [11, 22, 33])
  })

  test('tangy-keyboard-input records times on key taps', async () => {
    host = await mount('<tangy-keyboard-input name="k" keys="a b"></tangy-keyboard-input>')
    const input = host.querySelector('tangy-keyboard-input')
    await input.updateComplete
    assert.isAbove(input.getProps().startTime, 0)
    input.onKeyClick('a')
    const first = input.getProps().firstSelectionTime
    assert.isAbove(first, 0)
    await wait(20)
    input.onErasureKeyClick()
    assert.equal(input.getProps().firstSelectionTime, first)
    assert.isAbove(input.getProps().selectionTime, first)
  })

  test('tangy-signature records an answer when the signature is captured', async () => {
    host = await mount('<tangy-signature name="s" allow-blank></tangy-signature>')
    const input = host.querySelector('tangy-signature')
    await wait(300)
    input.captureSignature()
    assert.isAbove(input.getProps().selectionTime, 0)
  })

  test('tangy-consent records an answer', async () => {
    host = await mount('<tangy-consent name="c"></tangy-consent>')
    const input = host.querySelector('tangy-consent')
    await wait(300)
    input.clickedConsentYes()
    assert.isAbove(input.getProps().selectionTime, 0)
  })

  test('tangy-eftouch keeps its times in its value only', async () => {
    host = await mount('<tangy-eftouch name="e"></tangy-eftouch>')
    const input = host.querySelector('tangy-eftouch')
    input.dispatchEvent(new Event('change'))
    for (const key of TIMES) assert.notProperty(input.getProps(), key)
  })

  test('tangy-timed keeps startTime for when its grid starts, not when it is shown', async () => {
    host = await mount('<tangy-timed name="g" duration="60"><option value="a">a</option><option value="b">b</option></tangy-timed>')
    const input = host.querySelector('tangy-timed')
    await wait(300)
    input.dispatchEvent(new Event('change'))
    assert.notOk(input.startTime, 'shown but not started')
    assert.notOk(input.getProps().firstSelectionTime)
  })

  test('an event bubbling up from a child does not stamp the group', async () => {
    host = await mount(CHANGE_INPUTS['tangy-radio-buttons'])
    const group = host.querySelector('tangy-radio-buttons')
    const child = document.createElement('span')
    group.appendChild(child)
    child.dispatchEvent(new Event('change', { bubbles: true }))
    assert.notProperty(group.getProps(), 'firstSelectionTime')
  })

  test('inside a form, an opened item stamps its inputs', async () => {
    host = await mount(`<tangy-form id="f" record-response-times><tangy-form-item id="i1" title="t"><template>
      <tangy-input name="a" label="A"></tangy-input>
    </template></tangy-form-item></tangy-form>`, false)
    await wait(1500)
    const input = host.querySelector('tangy-input')
    assert.isAbove(input.getProps().startTime, 0)
  })
})
