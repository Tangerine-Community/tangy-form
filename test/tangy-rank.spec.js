import { assert } from 'chai'
import '../input/tangy-rank.js'

const OPTIONS = `
  <option value="a">Apple</option>
  <option value="b">Banana</option>
  <option value="c">Cherry</option>
  <option value="d">Date</option>`

function mount(attrs = '', value) {
  const host = document.createElement('div')
  host.innerHTML = `<tangy-rank name="fruit" label="Rank fruit" ${attrs}>${OPTIONS}</tangy-rank>`
  const el = host.firstElementChild
  if (value) el.value = value
  document.body.appendChild(host)
  return el
}

const tap = (el, name) => el.shadowRoot.querySelector(`.rank-option[data-name="${name}"]`).click()
const ranks = el => Object.fromEntries(el.value.map(o => [o.name, o.value]))
const badge = (el, name) => el.shadowRoot.querySelector(`.rank-option[data-name="${name}"] .rank-badge`).textContent.trim()

suite('tangy-rank', () => {
  teardown(() => document.querySelectorAll('tangy-rank').forEach(el => el.parentElement.remove()))

  test('starts with every option unranked', () => {
    const el = mount()
    assert.deepEqual(ranks(el), { a: '', b: '', c: '', d: '' })
  })

  test('shows the default instruction when no hint-text is set', () => {
    const el = mount()
    assert.include(el.shadowRoot.querySelector('#hint-text').textContent, 'Tap the items in order of preference')
  })

  test('hint-text replaces the default instruction', () => {
    const el = mount('hint-text="Pick your order"')
    const text = el.shadowRoot.querySelector('#hint-text').textContent
    assert.include(text, 'Pick your order')
    assert.notInclude(text, 'Tap the items')
  })

  test('tapping assigns the next rank in tap order and shows it as a badge', () => {
    const el = mount()
    tap(el, 'c'); tap(el, 'a')
    assert.deepEqual(ranks(el), { a: '2', b: '', c: '1', d: '' })
    assert.equal(badge(el, 'c'), '1')
    assert.equal(badge(el, 'a'), '2')
    assert.equal(badge(el, 'b'), '')
  })

  test('options stay in their place after tapping', () => {
    const el = mount()
    tap(el, 'd'); tap(el, 'b')
    const order = [...el.shadowRoot.querySelectorAll('.rank-option')].map(b => b.dataset.name)
    assert.deepEqual(order, ['a', 'b', 'c', 'd'])
  })

  test('tapping a ranked option removes its rank and shifts later ranks down', () => {
    const el = mount()
    tap(el, 'a'); tap(el, 'b'); tap(el, 'c')
    tap(el, 'b')
    assert.deepEqual(ranks(el), { a: '1', b: '', c: '2', d: '' })
    assert.equal(badge(el, 'c'), '2')
  })

  test('each tap fires change', () => {
    const el = mount()
    let changes = 0
    el.addEventListener('change', () => changes++)
    tap(el, 'a'); tap(el, 'a')
    assert.equal(changes, 2)
  })

  test('at-most stops new ranks once the limit is reached', () => {
    const el = mount('at-most="2"')
    tap(el, 'a'); tap(el, 'b'); tap(el, 'c')
    assert.deepEqual(ranks(el), { a: '1', b: '2', c: '', d: '' })
  })

  test('at-most still lets a ranked option be removed', () => {
    const el = mount('at-most="2"')
    tap(el, 'a'); tap(el, 'b'); tap(el, 'a'); tap(el, 'c')
    assert.deepEqual(ranks(el), { a: '', b: '1', c: '2', d: '' })
  })

  test('at-most shows unranked options as disabled at the limit and enables them again below it', () => {
    const el = mount('at-most="2"')
    const off = () => ['a', 'b', 'c', 'd'].filter(n => el.shadowRoot.querySelector(`.rank-option[data-name="${n}"]`).disabled)
    assert.deepEqual(off(), [])
    tap(el, 'a'); tap(el, 'b')
    assert.deepEqual(off(), ['c', 'd'])
    tap(el, 'a')
    assert.deepEqual(off(), [])
  })

  test('restores ranks from a saved value', () => {
    const el = mount('', [{ name: 'a', value: '' }, { name: 'b', value: '2' }, { name: 'c', value: '1' }, { name: 'd', value: '' }])
    assert.equal(badge(el, 'c'), '1')
    assert.equal(badge(el, 'b'), '2')
    tap(el, 'a')
    assert.equal(ranks(el).a, '3')
  })

  test('required with no limits needs every option ranked', () => {
    const el = mount('required')
    tap(el, 'a'); tap(el, 'b'); tap(el, 'c')
    assert.isFalse(el.validate())
    assert.isTrue(el.invalid)
    tap(el, 'd')
    assert.isTrue(el.validate())
    assert.isFalse(el.invalid)
  })

  test('required with at-least needs that many ranked', () => {
    const el = mount('required at-least="2"')
    tap(el, 'a')
    assert.isFalse(el.validate())
    tap(el, 'b')
    assert.isTrue(el.validate())
  })

  test('required with at-most needs at least one ranked', () => {
    const el = mount('required at-most="3"')
    assert.isFalse(el.validate())
    tap(el, 'b')
    assert.isTrue(el.validate())
  })

  test('not required is valid with nothing ranked', () => {
    const el = mount()
    assert.isTrue(el.validate())
  })

  test('required but disabled or hidden is valid', () => {
    assert.isTrue(mount('required disabled').validate())
    assert.isTrue(mount('required hidden').validate())
  })

  test('disabled ignores taps', () => {
    const el = mount('disabled')
    tap(el, 'a')
    assert.equal(ranks(el).a, '')
  })

  test('skipping clears the ranks', () => {
    const el = mount()
    tap(el, 'a')
    el.skipped = true
    assert.deepEqual(ranks(el), { a: '', b: '', c: '', d: '' })
    assert.equal(badge(el, 'a'), '')
  })
})

const LONG_SENTENCE = 'Spend more time reading with my children every evening after school before dinner'
const LONG_WORD = 'Kinderbetreuungseinrichtungsfinanzierungsgesetzesnovelle'

function mountNarrow(dir = 'ltr') {
  const host = document.createElement('div')
  host.style.width = '320px'
  host.setAttribute('dir', dir)
  host.innerHTML = `<tangy-rank name="goals" label="Rank goals">
    <option value="s">${LONG_SENTENCE}</option>
    <option value="w">${LONG_WORD}</option>
    <option value="x">Short</option></tangy-rank>`
  document.body.appendChild(host)
  return { host, el: host.firstElementChild }
}

const option = (el, name) => el.shadowRoot.querySelector(`.rank-option[data-name="${name}"]`)
const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

function assertTextClearOfBadge(el, name) {
  const button = option(el, name)
  const badgeRect = button.querySelector('.rank-badge').getBoundingClientRect()
  assert.isAbove(badgeRect.width, 0, 'badge is shown')
  for (const line of button.querySelector('.rank-label').getClientRects()) {
    assert.isFalse(overlaps(line, badgeRect), `text line ${JSON.stringify(line)} under badge ${JSON.stringify(badgeRect)}`)
  }
}

suite('tangy-rank on a narrow screen', () => {
  teardown(() => document.querySelectorAll('tangy-rank').forEach(el => el.parentElement.remove()))

  test('a long sentence wraps onto several lines inside the screen', () => {
    const { host, el } = mountNarrow()
    const rect = option(el, 's').getBoundingClientRect()
    assert.isAtMost(rect.right, host.getBoundingClientRect().right)
    assert.isAbove(option(el, 's').querySelector('.rank-label').getClientRects().length, 1)
  })

  test('one long word breaks instead of running off the screen', () => {
    const { host, el } = mountNarrow()
    const button = option(el, 'w')
    assert.isAtMost(button.getBoundingClientRect().right, host.getBoundingClientRect().right)
    assert.isAtMost(button.scrollWidth, button.clientWidth)
  })

  test('the rank badge does not cover long text', () => {
    const { el } = mountNarrow()
    tap(el, 's'); tap(el, 'w')
    assertTextClearOfBadge(el, 's')
    assertTextClearOfBadge(el, 'w')
  })

  test('the rank badge does not cover long text right to left', () => {
    const { el } = mountNarrow('rtl')
    tap(el, 's'); tap(el, 'w')
    assertTextClearOfBadge(el, 's')
    assertTextClearOfBadge(el, 'w')
  })
})
