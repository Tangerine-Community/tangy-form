import { assert } from './karma-fixture.js';
import '../tangy-form.js'
import '../input/tangy-untimed-grid.js'
import '../input/tangy-timed.js'
import { TangyFormItemHelpers } from '../tangy-form-item-callback-helpers.js'

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const options = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="i${n}">w${n}</option>`).join('')
const helpers = new TangyFormItemHelpers(document.createElement('div'))

/**
 * Mounts a grid of 8 items in 2 rows of 4 with row markers, ready for marking.
 * @param {string} tag tangy-untimed-grid or tangy-timed
 * @param {string} extraAttributes extra attributes for the grid element
 * @returns {Promise<object>} the grid and click helpers
 */
async function mountGrid(tag, extraAttributes = '') {
  const host = document.createElement('div')
  host.innerHTML = `<${tag} name="g" columns="4" row-markers ${extraAttributes}>${options}</${tag}>`
  document.body.appendChild(host)
  const grid = host.querySelector(tag)
  await wait(600)
  if (tag === 'tangy-timed') {
    grid.shadowRoot.querySelector('#startButton').click()
    await wait(100)
  }
  const changes = { count: 0 }
  grid.addEventListener('change', () => changes.count++)
  const tap = async n => { grid.shadowRoot.querySelectorAll('tangy-toggle-button')[n - 1].click(); await wait(50) }
  const markRow = async n => { grid.shadowRoot.querySelectorAll('td.row-marker iron-icon')[n - 1].click(); await wait(50) }
  const lastAttempted = async n => {
    const control = tag === 'tangy-timed' ? '#stopButton' : '#lastAttemptedButton'
    grid.shadowRoot.querySelector(control).click()
    await wait(50)
    await tap(n)
  }
  return { host, grid, changes, tap, markRow, lastAttempted }
}

/**
 * Reads the saved grid value the way the CSV export and the score helpers see it.
 * @param {Element} grid the grid element
 * @returns {object} incorrect item names, items where value and pressed disagree, score
 */
function readout(grid) {
  return {
    incorrect: grid.value.filter(item => item.value === 'on').map(item => item.name),
    disagree: grid.value.filter(item => (item.value === 'on') !== !!item.pressed).map(item => item.name),
    attempted: helpers.numberOfItemsAttempted(grid),
    correct: helpers.numberOfCorrectItems(grid)
  }
}

for (const tag of ['tangy-untimed-grid', 'tangy-timed']) {
  suite(`${tag} row markers and taps`, () => {
    let mounted
    const realAlert = window.alert
    setup(() => { window.alert = () => {} })
    teardown(() => {
      window.alert = realAlert
      if (mounted) mounted.host.remove()
      mounted = undefined
    })

    test('manual taps only', async () => {
      mounted = await mountGrid(tag)
      await mounted.tap(2)
      await mounted.tap(6)
      await mounted.lastAttempted(7)
      const result = readout(mounted.grid)
      assert.deepEqual(result.incorrect, ['i2', 'i6'])
      assert.deepEqual(result.disagree, [])
      assert.equal(result.attempted, 7)
      assert.equal(result.correct, 5)
    })

    test('manual tap then whole row marked', async () => {
      mounted = await mountGrid(tag)
      await mounted.tap(2)
      await mounted.markRow(1)
      await mounted.tap(6)
      await mounted.lastAttempted(7)
      const result = readout(mounted.grid)
      assert.deepEqual(result.incorrect, ['i1', 'i2', 'i3', 'i4', 'i6'])
      assert.deepEqual(result.disagree, [])
      assert.equal(result.correct, 2)
    })

    test('manual tap, whole row marked, then manual taps again', async () => {
      mounted = await mountGrid(tag)
      await mounted.tap(2)
      await mounted.markRow(1)
      await mounted.tap(3)
      await mounted.tap(6)
      await mounted.lastAttempted(7)
      const result = readout(mounted.grid)
      assert.deepEqual(result.incorrect, ['i1', 'i2', 'i4', 'i6'])
      assert.deepEqual(result.disagree, [])
      assert.equal(result.correct, 3)
    })

    test('row marker on a fully marked row clears it', async () => {
      mounted = await mountGrid(tag)
      await mounted.markRow(1)
      await mounted.markRow(1)
      const result = readout(mounted.grid)
      assert.deepEqual(result.incorrect, [])
      assert.deepEqual(result.disagree, [])
    })

    test('row marker fires a change event', async () => {
      mounted = await mountGrid(tag)
      await mounted.markRow(1)
      assert.isAbove(mounted.changes.count, 0)
    })

    test('row marker that meets the auto stop rule stops the grid at the end of the row', async () => {
      mounted = await mountGrid(tag, 'auto-stop="4"')
      await mounted.markRow(1)
      const grid = mounted.grid
      assert.equal(grid.gridAutoStopped, true)
      assert.match(grid.mode, /LAST_ATTEMPTED/)
      assert.deepEqual(grid.value.filter(item => item.highlighted).map(item => item.name), ['i4'])
      assert.equal(helpers.numberOfCorrectItems(grid), 0)
    })
  })
}
