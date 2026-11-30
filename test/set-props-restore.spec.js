// setProps copies back only an element's declared properties, never logic (run-5 #1).
import { assert } from 'chai';
import { PolymerElement } from '@polymer/polymer/polymer-element.js';
import '../util/html-element-props.js';
import '../input/tangy-input.js';
import '../input/tangy-gate.js';

class RestoreBase extends PolymerElement {
  static get properties() { return { value: { type: String }, hidden: { type: Boolean } } }
}
class RestoreChild extends RestoreBase {
  static get properties() {
    return { recordingPart: { type: Number }, onChange: { type: String, reflectToAttribute: true } }
  }
}
customElements.define('restore-child', RestoreChild);

let made = [];
const make = (tag) => { const el = document.createElement(tag); document.body.appendChild(el); made.push(el); return el };

suite('setProps restores declared state only', () => {
  teardown(() => { made.forEach(el => el.remove()); made = [] });

  test('a key the element does not declare is not set', () => {
    const el = make('tangy-input');
    el.setProps({ name: 'a', value: 'x', _injected: { 'y=evil()//': 1 }, evil: 'z' });
    assert.notProperty(el, '_injected');
    assert.notProperty(el, 'evil');
  });

  test('a logic property is never restored, so it cannot reach an attribute that is evaluated', () => {
    const el = make('restore-child');
    el.setProps({ onChange: 'evil()', value: 'x' });
    assert.notEqual(el.onChange, 'evil()');
    assert.isFalse(el.hasAttribute('on-change'));
  });

  test('admit: value and state set by on-change restore on a Polymer input', () => {
    const el = make('tangy-input');
    el.setProps({ name: 'a', value: 'x', hidden: true, disabled: true, required: true, tagName: 'TANGY-INPUT' });
    assert.equal(el.value, 'x');
    assert.isTrue(el.hidden);
    assert.isTrue(el.disabled);
    assert.isTrue(el.required);
  });

  test('admit: a property declared on a parent class restores', () => {
    const el = make('restore-child');
    el.setProps({ value: 'x', hidden: true, recordingPart: 2 });
    assert.equal(el.value, 'x');
    assert.isTrue(el.hidden);
    assert.equal(el.recordingPart, 2);
  });

  test('admit: a lit input restores its declared state', () => {
    const el = make('tangy-gate');
    el.setProps({ value: true, inProgress: 'Working', evil: 'z' });
    assert.isTrue(el.value);
    assert.equal(el.inProgress, 'Working');
    assert.notProperty(el, 'evil');
  });
});
