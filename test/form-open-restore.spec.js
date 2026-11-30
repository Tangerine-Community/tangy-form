// Restoring a saved response copies back value and state only (run-5 #1, owner ruling 2026-11-30).
// Logic and lock flags come from form.html; _injected never comes from a response.
import { assert } from 'chai';
import { tangyFormReducer } from '../tangy-form-reducer.js';

const itemInDom = (id, extra = {}) => ({
  id, tagName: 'TANGY-FORM-ITEM', title: `Title ${id}`, summary: false,
  customScoringLogic: '', incorrectThreshold: 0, rightToLeft: false, inputs: [], ...extra
});
const formInDom = { id: 'f1', tagName: 'TANGY-FORM', title: 'Form from form.html', cycleSequences: '', complete: false };

const open = (response, items = [itemInDom('i1'), itemInDom('i2')]) => tangyFormReducer(undefined, {
  type: 'FORM_OPEN', response, itemsInDom: items, formInDom
});
const response = (form = {}, items = []) => ({
  _id: 'r1', form: { id: 'f1', complete: false, ...form }, items
});
const item = (state, id) => state.items.find(i => i.id === id);

suite('FORM_OPEN restores state only', () => {
  test('item logic comes from form.html, not the response', () => {
    const state = open(response({}, [{ id: 'i1', customScoringLogic: 'evil()', title: 'Forged', incorrectThreshold: 99, rightToLeft: true }]));
    assert.equal(item(state, 'i1').customScoringLogic, '');
    assert.equal(item(state, 'i1').title, 'Title i1');
    assert.equal(item(state, 'i1').incorrectThreshold, 0);
    assert.equal(item(state, 'i1').rightToLeft, false);
  });

  test('a response cannot carry _injected or any key form.html does not define', () => {
    const state = open(response({ _injected: { 'x=1;evil()//': 1 } }, [{ id: 'i1', _injected: { 'y=evil()//': 1 }, onChange: 'evil()' }]));
    assert.notProperty(item(state, 'i1'), '_injected');
    assert.notProperty(item(state, 'i1'), 'onChange');
    assert.notProperty(state.form, '_injected');
  });

  test('form logic comes from form.html, form state from the response', () => {
    const state = open(response({ title: 'Forged', cycleSequences: '2,1', complete: true, endUnixtime: 5 }, [{ id: 'i1' }, { id: 'i2' }]));
    assert.equal(state.form.title, 'Form from form.html');
    assert.equal(state.form.cycleSequences, '');
    assert.equal(state.form.complete, true);
    assert.equal(state.form.endUnixtime, 5);
  });

  test('a response cannot lock an incomplete form', () => {
    const state = open(response({ complete: false }, [{ id: 'i1', locked: true }]));
    assert.notOk(item(state, 'i1').locked);
  });

  test('a response cannot unlock a completed form', () => {
    const state = open(response({ complete: true }, [{ id: 'i1', locked: false }, { id: 'i2', locked: false }]));
    assert.isTrue(item(state, 'i1').locked);
    assert.isTrue(item(state, 'i2').locked);
  });

  test('a summary item of a completed form stays unlocked, as on complete', () => {
    const state = open(response({ complete: true }, [{ id: 'i1' }, { id: 'i2', locked: true }]),
      [itemInDom('i1'), itemInDom('i2', { summary: true })]);
    assert.notOk(item(state, 'i2').locked);
  });

  test('admit: saved answers and item state still restore', () => {
    const inputs = [{ name: 'consent', tagName: 'TANGY-CONSENT', value: 'yes' }];
    const state = open(response({}, [{ id: 'i1', open: false, disabled: false, isDirty: true, inputs, firstOpenTime: 7, customScore: 3 }, { id: 'i2', open: true }]));
    assert.deepEqual(item(state, 'i1').inputs, inputs);
    assert.equal(item(state, 'i1').isDirty, true);
    assert.equal(item(state, 'i1').firstOpenTime, 7);
    assert.equal(item(state, 'i1').customScore, 3);
    assert.equal(item(state, 'i2').open, true);
  });
});
