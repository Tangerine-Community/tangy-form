import { assert } from './karma-fixture.js'
import { tangyAlert, tangyConfirm } from '../util/tangy-dialog.js'

suite('tangy-dialog', () => {
  let realAlert, realConfirm
  setup(() => {
    realAlert = window.alert
    realConfirm = window.confirm
  })
  teardown(() => {
    window.alert = realAlert
    window.confirm = realConfirm
    delete window.tangyDialog
  })

  test('alert and confirm go to the host modal when window.tangyDialog is set', async () => {
    const shown = []
    window.alert = () => assert.fail('native alert used')
    window.confirm = () => assert.fail('native confirm used')
    window.tangyDialog = {
      alert: async (m) => { shown.push(['alert', m]) },
      confirm: async (m) => { shown.push(['confirm', m]); return false }
    }
    await tangyAlert('saved')
    const answer = await tangyConfirm('remove?')
    assert.deepEqual(shown, [['alert', 'saved'], ['confirm', 'remove?']])
    assert.strictEqual(answer, false)
  })

  test('without a host modal, the browser alert and confirm are used and confirm resolves their answer', async () => {
    const shown = []
    window.alert = (m) => { shown.push(['alert', m]) }
    window.confirm = (m) => { shown.push(['confirm', m]); return true }
    await tangyAlert('saved')
    const answer = await tangyConfirm('remove?')
    assert.deepEqual(shown, [['alert', 'saved'], ['confirm', 'remove?']])
    assert.strictEqual(answer, true)
  })
})
