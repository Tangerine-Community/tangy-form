// A saved response restores state only: value, the common state set, and the class's own stateProps.
// Settings, labels and logic come from form.html only.
import { assert } from 'chai';
import '../util/html-element-props.js';
import '../input/tangy-acasi.js';
import '../input/tangy-audio-playback.js';
import '../input/tangy-audio-recording-nlp.js';
import '../input/tangy-audio-recording.js';
import '../input/tangy-box.js';
import '../input/tangy-checkbox.js';
import '../input/tangy-checkboxes-dynamic.js';
import '../input/tangy-checkboxes.js';
import '../input/tangy-consent.js';
import '../input/tangy-eftouch.js';
import '../input/tangy-ethio-date.js';
import '../input/tangy-gate.js';
import '../input/tangy-gps.js';
import '../input/tangy-input.js';
import '../input/tangy-keyboard-input.js';
import '../input/tangy-location.js';
import '../input/tangy-partial-date.js';
import '../input/tangy-photo-capture.js';
import '../input/tangy-prompt-box.js';
import '../input/tangy-qr.js';
import '../input/tangy-radio-block.js';
import '../input/tangy-radio-blocks.js';
import '../input/tangy-radio-button.js';
import '../input/tangy-radio-buttons.js';
import '../input/tangy-select.js';
import '../input/tangy-signature.js';
import '../input/tangy-timed.js';
import '../input/tangy-toggle-button.js';
import '../input/tangy-toggle.js';
import '../input/tangy-untimed-grid.js';
import '../input/tangy-video-capture.js';
import '../tangy-input-group.js';
import '../tangy-input-groups.js';
import '../tangy-list-item.js';

const TAGS = ['tangy-acasi', 'tangy-audio-playback', 'tangy-audio-recording-nlp', 'tangy-audio-recording', 'tangy-box',
  'tangy-checkbox', 'tangy-checkboxes-dynamic', 'tangy-checkboxes', 'tangy-consent', 'tangy-eftouch', 'tangy-ethio-date',
  'tangy-gate', 'tangy-gps', 'tangy-input', 'tangy-keyboard-input', 'tangy-location', 'tangy-partial-date',
  'tangy-photo-capture', 'tangy-prompt-box', 'tangy-qr', 'tangy-radio-block', 'tangy-radio-blocks', 'tangy-radio-button',
  'tangy-radio-buttons', 'tangy-select', 'tangy-signature', 'tangy-timed', 'tangy-toggle-button', 'tangy-toggle',
  'tangy-untimed-grid', 'tangy-video-capture', 'tangy-input-group', 'tangy-input-groups', 'tangy-list-item']

const COMMON = ['value', 'hidden', 'disabled', 'invalid', 'incomplete', 'skipped', 'hasDiscrepancy', 'hasWarning']

// State each class keeps across a resume, beyond COMMON. The lit classes use the same lists.
const STATE = {
  'tangy-timed': { mode: 'TANGY_TIMED_MODE_RESULT', timeRemaining: 17, gridAutoStopped: true, startTime: 111, endTime: 222,
    gridVarItemAtTime: 'item-5', gridVarTimeIntermediateCaptured: 30 },
  'tangy-untimed-grid': { mode: 'TANGY_UNTIMED_GRID_MODE_RESULT', gridAutoStopped: true },
  'tangy-toggle-button': { pressed: true, highlighted: true, captured: true },
  'tangy-audio-recording': { recordingPart: 3, recordedSeconds: 42, durationSeconds: 42, recordingTime: '00:42' },
  'tangy-video-capture': { durationSeconds: 42 },
  'tangy-eftouch': { correct: true, incorrect: true, inputSoundTriggered: true, openSoundTriggered: true, transitionSoundTriggered: true },
  'tangy-gps': { inGeofence: true },
}

const declared = (el) => {
  const names = new Set(Array.isArray(el.constructor._props) ? el.constructor._props : [])
  for (let c = el.constructor; c && c !== HTMLElement; c = Object.getPrototypeOf(c)) {
    if (c.hasOwnProperty('properties') && c.properties) Object.keys(c.properties).forEach(n => names.add(n))
  }
  return [...names]
}

const plant = (current) => {
  if (typeof current === 'boolean') return !current
  if (typeof current === 'number') return current === 7 ? 8 : 7
  if (Array.isArray(current)) return ['PLANTED']
  if (current && typeof current === 'object') return { planted: true }
  return 'PLANTED'
}

// Never connected: a connected media input opens the camera or microphone and starves later suites.
const make = (tag) => document.createElement(tag);

suite('setProps restores state only, never settings (allowlist)', () => {
  TAGS.forEach(tag => {
    test(`${tag}: a setting planted in a saved response does not override form.html`, () => {
      const allowed = new Set([...COMMON, ...Object.keys(STATE[tag] || {})])
      const overridden = []
      const el = make(tag)
      for (const prop of declared(el)) {
        if (allowed.has(prop)) continue
        const planted = plant(el[prop])
        try { el.setProps({ [prop]: planted }) } catch (e) { /* an observer choking on the planted value is not a restore */ }
        try { assert.notDeepEqual(el[prop], planted) } catch (e) { overridden.push(prop) }
      }
      assert.deepEqual(overridden, [], `${tag} restored settings from the response`)
    });

    test(`admit: ${tag} restores value-independent state`, () => {
      const el = make(tag)
      if (tag === 'tangy-checkboxes-dynamic') el.optionsList = []
      const state = { hidden: true, skipped: true, ...(STATE[tag] || {}) }
      const props = declared(el)
      const expected = Object.fromEntries(Object.entries(state).filter(([key]) => props.includes(key)))
      el.setProps(expected)
      for (const [key, val] of Object.entries(expected)) assert.deepEqual(el[key], val, `${tag}.${key}`)
    });
  });

  test('admit: value restores on a Polymer input', () => {
    const el = make('tangy-input')
    el.setProps({ name: 'a', value: 'x', label: 'PLANTED' })
    assert.equal(el.value, 'x')
    assert.notEqual(el.label, 'PLANTED')
  });

  test('a class can add its own stateProps', () => {
    class StateChild extends customElements.get('tangy-input') {
      static get properties() { return { extra: { type: String }, setting: { type: String } } }
      static get stateProps() { return ['extra'] }
    }
    customElements.define('state-child-input', StateChild)
    const el = make('state-child-input')
    el.setProps({ extra: 'kept', setting: 'PLANTED' })
    assert.equal(el.extra, 'kept')
    assert.notEqual(el.setting, 'PLANTED')
  });
});
