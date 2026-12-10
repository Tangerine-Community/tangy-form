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
