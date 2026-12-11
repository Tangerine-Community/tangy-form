import { assert } from 'chai';
import { tangyFormReducer } from '../tangy-form-reducer.js';

const itemInDom = id => ({ id, tagName: 'TANGY-FORM-ITEM', title: id, summary: false, inputs: [] });

const open = cycleSequences => tangyFormReducer(undefined, {
  type: 'FORM_OPEN',
  response: { _id: 'r1', form: { id: 'cyc', complete: false }, items: [] },
  itemsInDom: [itemInDom('i1'), itemInDom('i2'), itemInDom('i3')],
  formInDom: { id: 'cyc', tagName: 'TANGY-FORM', title: 'Cycle', cycleSequences, complete: false }
});

suite('FORM_OPEN with cycle sequences', () => {
  setup(() => localStorage.removeItem('cyc-lastCycleIndex'));

  test('a sequence naming a section the form does not have still opens the form', () => {
    const state = open('1,2,3,4');
    assert.deepEqual(state.items.map(item => item.id), ['i1', 'i2', 'i3']);
    assert.isTrue(state.items[0].open);
    assert.isFalse(state.form.complete);
  });

  test('a sequence with no section the form has opens every section in form order', () => {
    const state = open('7,8');
    assert.deepEqual(state.items.map(item => item.id), ['i1', 'i2', 'i3']);
    assert.deepEqual(state.items.map(item => !!item.disabled), [false, false, false]);
    assert.isTrue(state.items[0].open);
  });

  test('a valid sequence keeps its order', () => {
    const state = open('3,1,2');
    assert.deepEqual(state.items.map(item => item.id), ['i3', 'i1', 'i2']);
  });
});
