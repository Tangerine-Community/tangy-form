import { fixture, registerFixture, installFixtureTeardown, assert } from './karma-fixture.js'
import '../tangy-form.js'
import '../tangy-input-groups.js'
import '../input/tangy-input.js'

const frames = (n = 2) => new Promise((resolve) => {
  const step = () => (--n <= 0 ? resolve() : requestAnimationFrame(step))
  requestAnimationFrame(step)
})
const copies = (el) => [...el.querySelectorAll('tangy-input-group')]
const names = (el) => copies(el).map((g) => g.getAttribute('name'))
const field = (el, key) => el.querySelector(`[name="${key}.first_name"]`)
const addBtn = (el) => el.shadowRoot.querySelector('.add-another')
const removeBtn = (copy) => copy.shadowRoot.querySelector('#remove')
const shown = (el, sel) => (el.shadowRoot.querySelector(sel) || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim()

let mounted = []
const mount = async (attrs = {}) => {
  const el = document.createElement('tangy-input-groups')
  for (const [k, v] of Object.entries({ name: 'person', ...attrs })) el.setAttribute(k, v)
  el.innerHTML = '<tangy-input name="first_name" label="First name"></tangy-input>'
  document.body.appendChild(el)
  mounted.push(el)
  await frames()
  return el
}
const withConfirm = async (answer, fn) => {
  const real = window.confirm
  const asked = []
  window.confirm = (m) => { asked.push(m); return answer }
  try { await fn() } finally { window.confirm = real }
  return asked
}

suite('tangy-input-groups: remove, counts, titles', () => {
  teardown(() => { mounted.forEach((el) => el.remove()); mounted = [] })

  test('remove renumbers later copies; answers move with their person', async () => {
    const el = await mount({ 'initial-count': '3' })
    field(el, 'person.0').value = 'a'; field(el, 'person.1').value = 'b'; field(el, 'person.2').value = 'c'
    await withConfirm(true, () => el.removeGroup('person.0'))
    await frames()
    assert.deepEqual(names(el), ['person.0', 'person.1'])
    assert.equal(field(el, 'person.0').value, 'b')
    assert.equal(field(el, 'person.1').value, 'c')
    assert.isNull(field(el, 'person.2'))
    assert.deepEqual(el.value, ['person.0', 'person.1'])
  })

  test('add after a remove makes a fresh, empty key', async () => {
    const el = await mount({ 'initial-count': '3' })
    await withConfirm(true, () => el.removeGroup('person.1'))
    el.newGroup()
    await frames()
    assert.deepEqual(names(el), ['person.0', 'person.1', 'person.2'])
    assert.equal(field(el, 'person.2').value, '')
  })

  test('remove asks only when the copy has answers; cancel keeps everything', async () => {
    const el = await mount({ 'initial-count': '3' })
    let asked = await withConfirm(true, () => el.removeGroup('person.2'))
    assert.lengthOf(asked, 0, 'an empty copy goes without asking')
    field(el, 'person.1').value = 'b'
    asked = await withConfirm(false, () => el.removeGroup('person.1'))
    assert.lengthOf(asked, 1)
    assert.deepEqual(names(el), ['person.0', 'person.1'])
    assert.equal(field(el, 'person.1').value, 'b')
  })

  test('the remove button on a copy removes it', async () => {
    const el = await mount({ 'initial-count': '2' })
    removeBtn(copies(el)[1]).click()
    await frames()
    assert.deepEqual(names(el), ['person.0'])
  })

  test('remove is off at one copy', async () => {
    const el = await mount()
    await frames()
    assert.isTrue(removeBtn(copies(el)[0]).hidden)
    assert.isFalse(await el.removeGroup('person.0'))
    assert.lengthOf(copies(el), 1)
  })

  test('max-count disables Add with a reason and shows the count', async () => {
    const el = await mount({ 'max-count': '2' })
    assert.equal(shown(el, '#count'), '1 of 2')
    assert.isFalse(addBtn(el).disabled)
    addBtn(el).click()
    await frames()
    assert.equal(shown(el, '#count'), '2 of 2')
    assert.isTrue(addBtn(el).disabled)
    assert.include(shown(el, '#limit'), 'Maximum reached')
    el.newGroup()
    await frames()
    assert.lengthOf(copies(el), 2, 'newGroup refuses past max-count')
    await withConfirm(true, () => el.removeGroup('person.1'))
    await frames()
    assert.isFalse(addBtn(el).disabled)
    assert.equal(shown(el, '#count'), '1 of 2')
    assert.equal(shown(el, '#limit'), '')
  })

  test('no max-count shows the count alone', async () => {
    const el = await mount()
    assert.equal(shown(el, '#count'), '1')
  })

  test('copy titles count from 1 and follow a remove', async () => {
    const el = await mount({ label: 'Person', 'initial-count': '3' })
    assert.deepEqual(copies(el).map((c) => shown(c, '#title')), ['Person 1', 'Person 2', 'Person 3'])
    await withConfirm(true, () => el.removeGroup('person.0'))
    await frames()
    assert.deepEqual(copies(el).map((c) => shown(c, '#title')), ['Person 1', 'Person 2'])
  })
})

registerFixture('GroupsFormFixture', `
<tangy-form id="groups-form">
  <tangy-form-item id="groups-form--item-1">
    <template>
      <tangy-input-groups initial-count="3" name="person">
        <tangy-input name="first_name" label="First name"></tangy-input>
      </tangy-input-groups>
    </template>
  </tangy-form-item>
</tangy-form>`)

const openForm = async () => {
  const form = fixture('GroupsFormFixture')
  form.newResponse()
  const item = form.querySelector('tangy-form-item')
  const domIf = item.shadowRoot.querySelector('dom-if')
  if (domIf) domIf.render()
  await frames()
  return [form, item]
}

suite('tangy-input-groups in a tangy-form', () => {
  installFixtureTeardown()

  test('remove then save leaves no stale keys', async () => {
    const [form, item] = await openForm()
    const groups = item.querySelector('tangy-input-groups')
    field(item, 'person.0').value = 'a'; field(item, 'person.1').value = 'b'; field(item, 'person.2').value = 'c'
    await withConfirm(true, () => groups.removeGroup('person.1'))
    await frames()
    item.shadowRoot.querySelector('#complete').click()
    const saved = form.response.items[0].inputs.map((i) => i.name).filter((n) => n.startsWith('person.'))
    assert.sameMembers(saved, ['person.0', 'person.0.first_name', 'person.1', 'person.1.first_name'])
    assert.equal(form.response.items[0].inputs.find((i) => i.name === 'person.1.first_name').value, 'c')
  })

  test('resume restores copies and answers, gaps kept, then Add makes the next key', async () => {
    const form = fixture('GroupsFormFixture')
    const inputs = [
      { tagName: 'TANGY-INPUT-GROUPS', name: 'person', value: ['person.0', 'person.2'], label: '', disabled: false, invalid: false, incomplete: true, hidden: false },
      { tagName: 'TANGY-INPUT-GROUP', name: 'person.0', value: [], label: '', disabled: false, invalid: false, incomplete: true, hidden: false },
      { tagName: 'TANGY-INPUT', name: 'person.0.first_name', value: 'foo' },
      { tagName: 'TANGY-INPUT-GROUP', name: 'person.2', value: [], label: '', disabled: false, invalid: false, incomplete: true, hidden: false },
      { tagName: 'TANGY-INPUT', name: 'person.2.first_name', value: 'bar' },
    ]
    const item0 = form.querySelector('tangy-form-item').getProps()
    form.response = { _id: 'r1', collection: 'TangyFormResponse', form: { ...form.getProps(), complete: false }, items: [{ ...item0, inputs, open: true }], complete: false }
    const item = form.querySelector('tangy-form-item')
    const domIf = item.shadowRoot.querySelector('dom-if')
    if (domIf) domIf.render()
    await frames()
    const groups = item.querySelector('tangy-input-groups')
    assert.deepEqual(names(groups), ['person.0', 'person.2'])
    assert.equal(field(item, 'person.0').value, 'foo')
    assert.equal(field(item, 'person.2').value, 'bar')
    groups.newGroup()
    await frames()
    assert.deepEqual(names(groups), ['person.0', 'person.2', 'person.3'])
  })
})

suite('tangy-input-groups: reading direction', () => {
  teardown(() => { mounted.forEach((el) => el.remove()); mounted = [] })

  test('the Add another row is indented on the reading side, left to right and right to left', async () => {
    const ltr = await mount()
    assert.equal(getComputedStyle(ltr.shadowRoot.querySelector('.actions')).marginLeft, '15px')
    const rtl = await mount()
    rtl.setAttribute('dir', 'rtl')
    const actions = getComputedStyle(rtl.shadowRoot.querySelector('.actions'))
    assert.equal(actions.marginRight, '15px')
    assert.equal(actions.marginLeft, '0px')
  })
})
