// The background-recording badge: one blinking "Recording" pill, fixed top-left just below the
// host app's header (top-right in RTL), shown for the whole time a BACKGROUND recording runs and
// never for a normal Record button. It sits over the form but must never cover a grid's buttons.
import { fixture, registerFixture, installFixtureTeardown, afterMs, assert } from './karma-fixture.js';
import '../tangy-form.js';
import '../input/tangy-timed.js';
import '../input/tangy-untimed-grid.js';
import { TangyAudioRecording } from '../input/tangy-audio-recording.js';

registerFixture('BadgeBackground', `
<tangy-form id="badge-bg" title="Background">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="bg1" background></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('BadgeTwoBackground', `
<tangy-form id="badge-two" title="Two background">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="bg1" background></tangy-audio-recording>
    <tangy-audio-recording name="bg2" background></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('BadgeLater', `
<tangy-form id="badge-later" title="Background in a later section">
  <tangy-form-item id="item1" title="1">
    <tangy-input name="t1"></tangy-input>
  </tangy-form-item>
  <tangy-form-item id="item2" title="2">
    <tangy-audio-recording name="bg1" background></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('BadgeNormal', `
<tangy-form id="badge-normal" title="Normal">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="a1"></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

const OPTIONS = Array.from({ length: 60 }, (_, i) => `<option value="w-${i}">word${i}</option>`).join('');
registerFixture('BadgeGrids', `
<div>
  <div style="height:20px"></div>
  <tangy-timed columns="4" name="timed_grid" duration="60">${OPTIONS}</tangy-timed>
  <tangy-untimed-grid columns="4" name="untimed_grid">${OPTIONS}</tangy-untimed-grid>
  <div style="height:3000px"></div>
</div>
`);

const RealMediaRecorder = window.MediaRecorder;
const realGetUserMedia = navigator.mediaDevices.getUserMedia;

function fakeMicrophone() {
  const ctx = new AudioContext();
  const oscillator = ctx.createOscillator();
  const destination = ctx.createMediaStreamDestination();
  oscillator.connect(destination);
  oscillator.start();
  return destination.stream;
}

function waitFor(condition, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      if (condition()) return resolve();
      if (Date.now() - started > timeoutMs) return reject(new Error('timed out waiting'));
      setTimeout(check, 25);
    };
    check();
  });
}

function openForm(name) {
  const form = fixture(name);
  form.newResponse();
  form.querySelector('#item1').shadowRoot.querySelector('dom-if').render();
  return form;
}

const badges = () => [...document.querySelectorAll('.tangy-recording-badge')];
const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
const intersects = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

suite('recording badge', () => {
  installFixtureTeardown();

  setup(() => {
    TangyAudioRecording.TIMESLICE_MS = 100;
    navigator.mediaDevices.getUserMedia = async () => fakeMicrophone();
    window.MediaRecorder = RealMediaRecorder;
  });

  teardown(async () => {
    TangyAudioRecording.TIMESLICE_MS = 5000;
    navigator.mediaDevices.getUserMedia = realGetUserMedia;
    document.documentElement.removeAttribute('dir');
    window.scrollTo(0, 0);
    // The fixture's form is removed by clearFixtures, which stops its recording; wait for the badge to go.
    await afterMs(50);
  });

  test('a background recording shows one Recording badge with a blinking dot', async () => {
    openForm('BadgeBackground');
    await waitFor(() => badges().length === 1 && shown(badges()[0]));
    const badge = badges()[0];
    assert.equal(badge.parentElement, document.body);
    assert.equal(badge.getAttribute('role'), 'status');
    assert.include(badge.textContent, 'Recording');
    assert.notEqual(getComputedStyle(badge.querySelector('.dot')).animationName, 'none');
  });

  test('the badge sits top-left below the header, and top-right in RTL', async () => {
    openForm('BadgeBackground');
    await waitFor(() => shown(badges()[0]));
    let box = badges()[0].getBoundingClientRect();
    assert.isBelow(box.left, window.innerWidth / 2);
    assert.isAtLeast(box.top, 56);
    document.documentElement.setAttribute('dir', 'rtl');
    await afterMs(50);
    box = badges()[0].getBoundingClientRect();
    assert.isAbove(box.right, window.innerWidth / 2);
  });

  test('a background input in a later section shows the badge only once that section opens', async () => {
    const form = openForm('BadgeLater');
    await afterMs(400);
    assert.isFalse(badges().some(shown), 'no badge while the section is not open');
    const item = form.querySelector('#item2');
    item.open = true;
    item.shadowRoot.querySelector('dom-if').render();
    await waitFor(() => shown(badges()[0]));
  });

  test('two background inputs show one badge, gone after the form is submitted', async () => {
    const form = openForm('BadgeTwoBackground');
    await waitFor(() => shown(badges()[0]));
    await afterMs(300);
    assert.equal(badges().length, 1);
    form.dispatchEvent(new CustomEvent('tangy-form-complete'));
    await waitFor(() => badges().length === 0 || !shown(badges()[0]));
  });

  test('the badge goes when the form is closed', async () => {
    const form = openForm('BadgeBackground');
    await waitFor(() => shown(badges()[0]));
    form.remove();
    await waitFor(() => badges().length === 0 || !shown(badges()[0]));
  });

  test('a normal Record button never shows the badge', async () => {
    const form = openForm('BadgeNormal');
    const input = form.querySelector('[name=a1]');
    input.startRecording();
    await waitFor(() => input.isRecording && input.mediaRecorder && input.mediaRecorder.state === 'recording');
    await afterMs(300);
    assert.isFalse(badges().some(shown));
    input.stopRecording();
  });

  ['ltr', 'rtl'].forEach((dir) => {
    test(`the badge never covers a grid button (${dir}), at the top and with the grid scrolled`, async function () {
      this.timeout(15000);
      document.documentElement.setAttribute('dir', dir);
      const grids = fixture('BadgeGrids');
      openForm('BadgeBackground');
      await waitFor(() => shown(badges()[0]));
      const check = (where) => {
        const badge = badges()[0].getBoundingClientRect();
        const buttons = [...grids.querySelectorAll('tangy-timed, tangy-untimed-grid')]
          .flatMap((grid) => [...grid.shadowRoot.querySelectorAll('#bar paper-button')])
          .filter((b) => b.getBoundingClientRect().width > 0);
        assert.isAbove(buttons.length, 0, 'grid buttons found');
        for (const button of buttons) {
          const box = button.getBoundingClientRect();
          assert.isFalse(intersects(box, badge), `${where}: "${button.textContent.trim()}" is under the badge`);
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          assert.isFalse(!!hit && hit.classList.contains('tangy-recording-badge'), `${where}: badge takes the click`);
        }
      };
      await afterMs(1200);
      check('top');
      for (const grid of grids.querySelectorAll('tangy-timed, tangy-untimed-grid')) {
        window.scrollTo(0, window.scrollY + grid.getBoundingClientRect().top + 40);
        await afterMs(1200);
        check(`scrolled to ${grid.tagName.toLowerCase()}`);
      }
    });
  });
});
