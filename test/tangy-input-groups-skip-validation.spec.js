import { fixture, registerFixture, installFixtureTeardown, assert } from './karma-fixture.js'
import '../tangy-form.js'
import '../tangy-input-groups.js'
import '../input/tangy-input.js'

const frames = (n = 3) => new Promise((resolve) => {
  const step = () => (--n <= 0 ? resolve() : requestAnimationFrame(step))
  requestAnimationFrame(step)
})

const form = (groupAttrs) => `
<tangy-form id="skip-group-form" title="Skip group">
  <tangy-form-item id="item1" title="1">
    <tangy-input name="has_members" label="Members?"></tangy-input>
    <tangy-input-groups name="member" label="Member" ${groupAttrs}>
      <tangy-input name="member_name" label="Name" required></tangy-input>
    </tangy-input-groups>
  </tangy-form-item>
</tangy-form>`

registerFixture('GroupSkipIf', form(`skip-if="getValue('has_members') !== 'yes'"`))
registerFixture('GroupShowIf', form(`show-if="getValue('has_members') === 'yes'"`))
registerFixture('GroupPlain', form(''))

const open = async (name) => {
  const el = fixture(name)
  el.newResponse()
  const item = el.querySelector('#item1')
  item.shadowRoot.querySelector('dom-if').render()
  await frames()
  return item
}
const answer = async (item, value) => {
  const input = item.querySelector('[name=has_members]')
  input.value = value
  input.dispatchEvent(new CustomEvent('change', { bubbles: true }))
  await frames()
}

suite('tangy-input-groups: a required question inside a group that is skipped or hidden', () => {
  installFixtureTeardown()

  test('control: an unanswered required question in a shown group blocks the section', async () => {
    const item = await open('GroupPlain')
    assert.isFalse(item.validate())
  })

  test('skip-if: the group is skipped, so its required question does not block', async () => {
    const item = await open('GroupSkipIf')
    await answer(item, 'no')
    assert.isTrue(item.querySelector('tangy-input-groups').hasAttribute('skipped'))
    assert.isTrue(item.validate())
  })

  test('skip-if: once the group is not skipped, its required question blocks again', async () => {
    const item = await open('GroupSkipIf')
    await answer(item, 'yes')
    assert.isFalse(item.validate())
  })

  test('show-if: the group is not shown, so its required question does not block', async () => {
    const item = await open('GroupShowIf')
    await answer(item, 'no')
    assert.isTrue(item.querySelector('tangy-input-groups').hasAttribute('skipped'), 'show-if false marks the group skipped')
    assert.isTrue(item.validate())
  })

  test('show-if: once the group shows, its required question blocks again', async () => {
    const item = await open('GroupShowIf')
    await answer(item, 'yes')
    assert.isFalse(item.validate())
  })
})

registerFixture('GroupSiblingLogic', `
<tangy-form id="sibling-form" title="Siblings">
  <tangy-form-item id="item1" title="1">
    <tangy-input-groups name="member" label="Member" initial-count="2">
      <tangy-input name="has_job" label="Has a job?"></tangy-input>
      <tangy-input name="employer" label="Employer" show-if="getValue(context.replace(/[^.]*$/, 'has_job')) === 'yes'"></tangy-input>
      <tangy-input name="max_age" label="Max"></tangy-input>
      <tangy-input name="age" label="Age" valid-if="Number(input.value) <= Number(getValue(input.name.replace(/[^.]*$/, 'max_age')))"></tangy-input>
    </tangy-input-groups>
  </tangy-form-item>
</tangy-form>`)

suite('tangy-input-groups: logic that reads another question in the same copy (editor hint)', () => {
  installFixtureTeardown()
  const set = async (item, name, value) => {
    const input = item.querySelector(`[name="${name}"]`)
    input.value = value
    input.dispatchEvent(new CustomEvent('change', { bubbles: true }))
    await frames()
  }

  test('show-if with context shows the question only in the copy whose answer matches', async () => {
    const item = await open('GroupSiblingLogic')
    await set(item, 'member.0.has_job', 'yes')
    await set(item, 'member.1.has_job', 'no')
    assert.isFalse(item.querySelector('[name="member.0.employer"]').hasAttribute('skipped'))
    assert.isTrue(item.querySelector('[name="member.1.employer"]').hasAttribute('skipped'))
  })

  test('valid-if with input.name compares against the same copy only', async () => {
    const item = await open('GroupSiblingLogic')
    await set(item, 'member.0.max_age', '10')
    await set(item, 'member.0.age', '5')
    await set(item, 'member.1.max_age', '3')
    await set(item, 'member.1.age', '5')
    assert.isFalse(item.validate())
    assert.isFalse(item.querySelector('[name="member.0.age"]').hasAttribute('invalid'))
    assert.isTrue(item.querySelector('[name="member.1.age"]').hasAttribute('invalid'))
  })
})

registerFixture('GroupHelpers', `
<tangy-form id="group-helpers-form" title="Group helpers">
  <tangy-form-item id="item1" title="1">
    <tangy-input-groups name="person" label="Person" initial-count="2">
      <tangy-input name="age" label="Age"></tangy-input>
      <tangy-input name="first_note" label="Only in the first copy" show-if="groupIndex() === 0"></tangy-input>
      <tangy-input name="code" label="Code" valid-if="input.value === 'c' + groupIndex()"></tangy-input>
    </tangy-input-groups>
    <tangy-input name="pair_note" label="Two people" show-if="groupCount('person') === 2"></tangy-input>
    <tangy-input name="total" label="Total age" valid-if="Number(input.value) === groupValues('person', 'age').reduce((sum, age) => sum + Number(age), 0)"></tangy-input>
  </tangy-form-item>
</tangy-form>`)

suite('tangy-input-groups: groupIndex, groupCount and groupValues helpers', () => {
  installFixtureTeardown()
  const set = async (item, name, value) => {
    const input = item.querySelector(`[name="${name}"]`)
    input.value = value
    input.dispatchEvent(new CustomEvent('change', { bubbles: true }))
    await frames()
  }

  test('groupIndex() in show-if is the position of the copy the question is in', async () => {
    const item = await open('GroupHelpers')
    await set(item, 'person.0.age', '1')
    assert.isFalse(item.querySelector('[name="person.0.first_note"]').hasAttribute('skipped'))
    assert.isTrue(item.querySelector('[name="person.1.first_note"]').hasAttribute('skipped'))
  })

  test('groupIndex() in valid-if is the position of the copy the question is in', async () => {
    const item = await open('GroupHelpers')
    await set(item, 'person.0.code', 'c0')
    await set(item, 'person.1.code', 'c0')
    item.validate()
    assert.isFalse(item.querySelector('[name="person.0.code"]').hasAttribute('invalid'))
    assert.isTrue(item.querySelector('[name="person.1.code"]').hasAttribute('invalid'))
  })

  test('groupCount() is the number of copies, and follows Add another', async () => {
    const item = await open('GroupHelpers')
    await set(item, 'person.0.age', '1')
    assert.isFalse(item.querySelector('[name="pair_note"]').hasAttribute('skipped'))
    item.querySelector('tangy-input-groups').newGroup()
    await set(item, 'person.0.age', '2')
    assert.isTrue(item.querySelector('[name="pair_note"]').hasAttribute('skipped'))
  })

  test('groupValues() lists one question from every copy, in copy order', async () => {
    const item = await open('GroupHelpers')
    await set(item, 'person.0.age', '30')
    await set(item, 'person.1.age', '12')
    await set(item, 'person.0.code', 'c0')
    await set(item, 'person.1.code', 'c1')
    await set(item, 'total', '42')
    assert.isTrue(item.validate())
    await set(item, 'total', '30')
    assert.isFalse(item.validate())
    assert.isTrue(item.querySelector('[name="total"]').hasAttribute('invalid'))
  })
})
