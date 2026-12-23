import { assert } from './karma-fixture.js'
import '../input/tangy-location.js'

const school = (id, label) => ({ id, label })
const LIST = `data:application/json,${encodeURIComponent(JSON.stringify({
  locationsLevels: ['district', 'school'],
  locations: {
    d1: { id: 'd1', label: 'District 1', children: { s1: school('s1', 'School 1') } },
    d2: { id: 'd2', label: 'District 2', children: { s2: school('s2', 'School 2') } },
  },
}))}`
const answer = (district, id, label) => [
  { level: 'district', value: district, label: `Saved ${district}` },
  { level: 'school', value: id, ...(label ? { label } : {}) },
]

suite('tangy-location: a saved place that is no longer there in the list', () => {
  let el
  const mount = async (value, attributes = {}) => {
    el = document.createElement('tangy-location')
    el.setAttribute('location-src', LIST)
    Object.entries(attributes).forEach(([name, setting]) => el.setAttribute(name, setting))
    el.value = value
    const loaded = new Promise((resolve) => el.addEventListener('location-list-loaded', resolve, { once: true }))
    document.body.appendChild(el)
    await loaded
  }
  const select = (level) => el.shadowRoot.querySelector(`select[name="${level}"]`)
  const shown = () => ['district', 'school'].map((level) => select(level).selectedOptions[0].textContent.trim())
  const names = (level) => [...select(level).options].filter((option) => option.value).map((option) => option.textContent.trim())
  const pick = (level, id) => {
    select(level).value = id
    select(level).dispatchEvent(new Event('change', { bubbles: true }))
  }
  teardown(() => el.remove())

  test('a removed school shows its saved name and the answer stays', async () => {
    await mount(answer('d1', 'gone', 'Old school'), { required: '' })
    assert.deepEqual(shown(), ['District 1', 'Old school'])
    assert.equal(select('school').hidden, false)
    assert.deepEqual(el.value, answer('d1', 'gone', 'Old school'))
    assert.equal(el.validate(), true)
    assert.equal(el.getSelectedLocation(), false)
  })

  test('a school moved to another district shows its saved name', async () => {
    await mount(answer('d1', 's2', 'School 2'))
    assert.deepEqual(shown(), ['District 1', 'School 2'])
  })

  test('a removed district shows its saved name, and so does its school', async () => {
    await mount(answer('gone', 's9', 'Old school'))
    assert.deepEqual(shown(), ['Saved gone', 'Old school'])
    assert.equal(select('school').hidden, false)
  })

  test('a removed school with no saved name shows its ID', async () => {
    await mount(answer('d1', 'gone'))
    assert.deepEqual(shown(), ['District 1', 'gone'])
  })

  test('the saved name is text, not markup', async () => {
    await mount(answer('d1', 'gone', '<img src=x>'))
    assert.deepEqual(shown(), ['District 1', '<img src=x>'])
  })

  test('another school can be picked, and the removed one is then no longer offered', async () => {
    await mount(answer('d1', 'gone', 'Old school'))
    assert.deepEqual(names('school'), ['Old school', 'School 1'])
    pick('school', 's1')
    assert.deepEqual(names('school'), ['School 1'])
    assert.equal(el.value[1].label, 'School 1')
  })

  test('a place in the list shows its name in the list, once, and can be read', async () => {
    await mount(answer('d1', 's1', 'Older name'))
    assert.deepEqual(shown(), ['District 1', 'School 1'])
    assert.deepEqual(names('school'), ['School 1'])
    assert.equal(el.getSelectedLocation().id, 's1')
  })

  test('no answer still asks for one', async () => {
    await mount([], { required: '' })
    assert.deepEqual(names('district'), ['District 1', 'District 2'])
    assert.equal(select('school').hidden, true)
    assert.equal(el.validate(), false)
  })
})
