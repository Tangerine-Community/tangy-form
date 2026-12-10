import { assert } from './karma-fixture.js'
import '../input/tangy-location.js'

const src = (list) => `data:application/json,${encodeURIComponent(JSON.stringify(list))}`
const node = (id, label, children) => ({ id, label, ...(children ? { children } : {}) })
const byId = (...nodes) => Object.fromEntries(nodes.map((n) => [n.id, n]))

const TWO = src({
  locationsLevels: ['county', 'school'],
  locations: byId(
    node('county1', 'County 1', byId({ ...node('school1', 'School 1'), latitude: 44.4 }, node('school2', 'School 2'))),
    node('county2', 'County 2', byId(node('school4', 'School 4'), node('school3', 'School 3'))),
  ),
})
const THREE = src({
  locationsLevels: ['region', 'district', 'school'],
  locations: byId(
    node('r1', 'Coast', byId(
      node('d1', 'Mombasa', byId(node('s1', 'Bahari Primary'), node('s2', 'Likoni Primary'))),
      node('d2', 'Kilifi', byId(node('s3', 'Malindi Primary'))),
    )),
    node('r2', 'Nairobi', byId(
      node('d3', 'Westlands', byId(node('s4', 'Parklands Primary'), node('s5', 'Bahati Academy'))),
    )),
  ),
})

const frames = (n = 3) => new Promise((resolve) => {
  const step = () => (--n <= 0 ? resolve() : requestAnimationFrame(step))
  requestAnimationFrame(step)
})
const $ = (el, sel) => el.shadowRoot.querySelector(sel)
const $$ = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)]
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim()
let mounted = []
const mount = async (attrs, inner = '') => {
  const el = document.createElement('tangy-location')
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v))
  el.innerHTML = inner
  const ready = new Promise((r) => el.addEventListener('location-list-loaded', r, { once: true }))
  document.body.appendChild(el)
  mounted.push(el)
  await ready
  await frames()
  return el
}
const pick = async (el, level, id) => {
  const select = $(el, `select[name="${level}"]`)
  select.value = id
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await frames()
}
const search = async (el, query) => {
  const input = $(el, '#search')
  input.value = query
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await frames()
  return $$(el, '#results .result')
}

suite('tangy-location: search over every shown level, and metadata templates', () => {
  teardown(() => {
    mounted.forEach((el) => el.parentNode && el.parentNode.removeChild(el))
    mounted = []
  })

  test('show-meta-data with a template fills ${node.field} without running code', async () => {
    const el = await mount({ 'location-src': TWO, 'show-meta-data': '' },
      '<h3>Custom Template</h3> level: ${node.level} id: ${node.id} ${window.__locPwned = 1}')
    await pick(el, 'county', 'county1')
    await pick(el, 'school', 'school1')
    const shown = $$(el, '#metadata').map(text).join(' ')
    assert.include(shown, 'Custom Template')
    assert.include(shown, 'level: school')
    assert.include(shown, 'id: school1')
    assert.isUndefined(window.__locPwned)
  })

  test('show-meta-data template fills ${field} without the node. prefix', async () => {
    const el = await mount({ 'location-src': TWO, 'show-meta-data': '' },
      'Code: ${id} Name: ${label} Lat: ${latitude} Old: ${node.level}')
    await pick(el, 'county', 'county1')
    await pick(el, 'school', 'school1')
    const shown = $$(el, '#metadata').map(text).join(' ')
    assert.include(shown, 'Code: school1 Name: School 1 Lat: 44.4 Old: school')
  })

  test('show-meta-data template fills only the place\'s own list fields', async () => {
    const el = await mount({ 'location-src': TWO, 'show-meta-data': '' },
      'A${constructor}B${toString}C${parent}D${children}E${__proto__}F${nope}G${id}')
    await pick(el, 'county', 'county1')
    await pick(el, 'school', 'school1')
    const shown = $$(el, '#metadata').map(text).join(' ')
    assert.include(shown, 'ABCDEFGschool1')
  })

  test('show-meta-data without a template escapes the place fields', async () => {
    const list = src({ locationsLevels: ['county'], locations: byId({ ...node('c1', 'C1'), note: '<img src=x>' }) })
    const el = await mount({ 'location-src': list, 'show-meta-data': '' })
    await pick(el, 'county', 'c1')
    assert.isNull($(el, '#metadata img'))
    assert.include(text($(el, '#metadata')), '<img src=x>')
  })

  test('search: part of a name finds places on every level, the level in grey brackets', async () => {
    const el = await mount({ 'location-src': THREE })
    const results = await search(el, 'bah')
    assert.sameMembers(results.map(text), ['Bahari Primary (school)', 'Bahati Academy (school)'])
    assert.equal(getComputedStyle(results[0].querySelector('.level')).color, 'rgb(109, 110, 113)')
    assert.sameMembers((await search(el, 'COAST')).map(text), ['Coast (region)'])
    assert.sameMembers((await search(el, 'mba')).map(text), ['Mombasa (district)'])
    assert.lengthOf(await search(el, ''), 0)
    assert.lengthOf(await search(el, 'zzz'), 0)
    assert.include(text($(el, '#search-box')), 'No matches')
  })

  test('search: choosing a school fills every level above it and fires change', async () => {
    const el = await mount({ 'location-src': THREE })
    let fired = 0
    el.addEventListener('change', () => fired++)
    const [result] = await search(el, 'likoni')
    result.click()
    await frames()
    assert.deepEqual(el.value, [
      { level: 'region', value: 'r1', label: 'Coast' },
      { level: 'district', value: 'd1', label: 'Mombasa' },
      { level: 'school', value: 's2', label: 'Likoni Primary' },
    ])
    assert.equal(fired, 1)
    assert.deepEqual($$(el, 'select').map((s) => s.value), ['r1', 'd1', 's2'])
    assert.equal($(el, '#search').value, '')
    assert.lengthOf($$(el, '#results .result'), 0)
    assert.isTrue(el.validate())
  })

  test('search: choosing a district fills the region and leaves the school to pick', async () => {
    const el = await mount({ 'location-src': THREE, required: '' })
    const [result] = await search(el, 'westl')
    result.click()
    await frames()
    assert.deepEqual(el.value, [
      { level: 'region', value: 'r2', label: 'Nairobi' },
      { level: 'district', value: 'd3', label: 'Westlands' },
      { level: 'school', value: '', label: '' },
    ])
    assert.deepEqual([...$$(el, 'select')[2].options].map((o) => o.value), ['', 's5', 's4'])
    assert.isFalse(el.validate())
  })

  test('search: only shown levels and filter-by places are found', async () => {
    const el = await mount({ 'location-src': THREE, 'show-levels': 'region,school', 'filter-by': 's1,s4' })
    assert.lengthOf(await search(el, 'mombasa'), 0, 'district is not a shown level')
    assert.sameMembers((await search(el, 'primary')).map(text), ['Bahari Primary (school)', 'Parklands Primary (school)'])
    ;(await search(el, 'parklands'))[0].click()
    await frames()
    assert.deepEqual(el.value, [{ level: 'region', value: 'r2', label: 'Nairobi' }, { level: 'school', value: 's4', label: 'Parklands Primary' }])
  })

  test('search: a change event from the search box keeps the chosen place', async () => {
    const el = await mount({ 'location-src': TWO })
    await pick(el, 'county', 'county1')
    $(el, '#search').dispatchEvent(new Event('change', { bubbles: true }))
    await frames()
    assert.equal(el.value[0].value, 'county1')
  })

  test('a place name or id with markup shows as text in the list and can still be picked', async () => {
    const label = 'School "A"><img src=x>'
    const id = 's"1><b>'
    const list = src({ locationsLevels: ['school'], locations: byId(node(id, label), node('s2', 'Other')) })
    const el = await mount({ 'location-src': list })
    assert.isNull($(el, 'select img'))
    assert.isNull($(el, 'select b'))
    const option = $$(el, 'select[name="school"] option').find((o) => o.value === id)
    assert.exists(option, 'option keeps the raw id as its value')
    assert.equal(option.textContent.trim(), label)
    assert.equal(option.getAttribute('name'), label)
    await pick(el, 'school', id)
    assert.equal(el.value[0].value, id)
  })

  test('search is off while disabled', async () => {
    const el = await mount({ 'location-src': TWO, disabled: '' })
    assert.isTrue($(el, '#search').disabled)
  })
})
