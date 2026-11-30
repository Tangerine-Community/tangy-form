// A response saved partway through reopens with its answers, and form.html logic still runs (run-5 #1).
import { fixture, registerFixture, installFixtureTeardown, assert } from './karma-fixture.js';
import '../tangy-form.js';
import '../input/tangy-input.js';

registerFixture('ResumeOnChangeFixture', `
<tangy-form id="resume-form" title="Resume">
  <tangy-form-item id="item1">
    <tangy-input name="input1"></tangy-input>
  </tangy-form-item>
  <tangy-form-item id="item2" on-change="
    if (getValue('input2') === 'yes') inputs.input3.value = 'set by on-change'
  ">
    <tangy-input name="input2"></tangy-input>
    <tangy-input name="input3"></tangy-input>
  </tangy-form-item>
</tangy-form>
`);

suite('resume runs form.html logic', () => {
  installFixtureTeardown();

  test('a resumed response keeps its earlier answer and the later section on-change still runs', () => {
    const first = fixture('ResumeOnChangeFixture');
    first.newResponse();
    first.querySelector('#item1').querySelector('[name=input1]').value = 'saved answer';
    first.querySelector('#item1').shadowRoot.querySelector('dom-if').render();
    first.querySelector('#item1').shadowRoot.querySelector('#next').click();
    // Saved partway: item2 is open, nothing answered there yet. JSON, as the database stores it.
    const saved = JSON.parse(JSON.stringify(first.response));
    assert.isTrue(saved.items.find(item => item.id === 'item2').open);

    const resumed = fixture('ResumeOnChangeFixture');
    resumed.response = saved;
    const item1 = resumed.store.getState().items.find(item => item.id === 'item1');
    assert.equal(item1.inputs.find(input => input.name === 'input1').value, 'saved answer');

    const item2 = resumed.querySelector('#item2');
    item2.querySelector('[name=input2]').value = 'yes';
    item2.querySelector('[name=input2]').dispatchEvent(new Event('change'));
    assert.equal(item2.querySelector('[name=input3]').value, 'set by on-change');
  });
});
