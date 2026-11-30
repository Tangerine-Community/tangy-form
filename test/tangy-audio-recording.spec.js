// tangy-audio-recording: crash-safe Opus recording.
// - The recorder hands over a piece every TIMESLICE_MS (TANGY_MEDIA_CHUNK) so the app can save it as it goes.
// - TANGY_MEDIA_UPDATE bubbles to the form, where the Tangerine player listens; before, it never reached it.
// - `max-duration` (seconds) picks the tier: 5, 15, 30 or 60 min. A longer limit means a lower bitrate, so the file
//   never grows past the tier's size. Default 5 min; 60 min for background. The recording stops at the limit.
// - A resumed background form records a new part (part 2, 3, ...); the limit counts all parts together.
// - `background` records the whole form: it survives section changes and stops on submit or when the form closes.
import { fixture, registerFixture, installFixtureTeardown, assert } from './karma-fixture.js';
import '../tangy-form.js';
import { TangyAudioRecording } from '../input/tangy-audio-recording.js';
import { recordingTier } from '../util/recording-tiers.js';

registerFixture('AudioFixture', `
<tangy-form id="audio-form" title="Audio form">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="audio1"></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('BackgroundShortFixture', `
<tangy-form id="bg-short-form" title="Background audio form">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="bg1" background max-duration="0.5"></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('Background30Fixture', `
<tangy-form id="bg-30-form" title="Background audio form">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="bg1" background max-duration="1800"></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('BackgroundAudioFixture', `
<tangy-form id="bg-form" title="Background audio form">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="bg1" background></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('BackgroundLaterFixture', `
<tangy-form id="bg-later-form" title="Background audio in a later section">
  <tangy-form-item id="item1" title="1">
    <tangy-input name="t1"></tangy-input>
  </tangy-form-item>
  <tangy-form-item id="item2" title="2">
    <tangy-audio-recording name="bg1" background></tangy-audio-recording>
  </tangy-form-item>
</tangy-form>
`);

// A saved, unfinished response whose background recording (in item2) already has parts.
function resumeLater(form, saved, complete = false) {
  const items = [...form.querySelectorAll('tangy-form-item')].map(item => item.getProps());
  items[1].inputs = [{ name: 'bg1', tagName: 'TANGY-AUDIO-RECORDING', ...saved }];
  form.response = { _id: 'resp-1', collection: 'TangyFormResponse', form: { ...form.getProps(), complete }, items, complete };
}

function savedInput(form, itemIndex, name) {
  return (form.response.items[itemIndex].inputs || []).find(input => input.name === name);
}

const DEFAULTS = {
  TIMESLICE_MS: TangyAudioRecording.TIMESLICE_MS,
};
const RealMediaRecorder = window.MediaRecorder;
const realGetUserMedia = navigator.mediaDevices.getUserMedia;
let recorderOptions;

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

// Opens the form like the app does, so the first section renders its inputs.
function openForm(name) {
  const form = fixture(name);
  form.newResponse();
  form.querySelector('#item1').shadowRoot.querySelector('dom-if').render();
  return form;
}

function collect(element, name) {
  const events = [];
  element.addEventListener(name, (event) => events.push(event));
  return events;
}

suite('tangy-audio-recording', () => {
  installFixtureTeardown();

  setup(() => {
    TangyAudioRecording.TIMESLICE_MS = 100;
    navigator.mediaDevices.getUserMedia = async () => fakeMicrophone();
    recorderOptions = [];
    window.MediaRecorder = class extends RealMediaRecorder {
      constructor(stream, options) {
        super(stream, options);
        recorderOptions.push(options);
      }
    };
  });

  teardown(() => {
    Object.assign(TangyAudioRecording, DEFAULTS);
    navigator.mediaDevices.getUserMedia = realGetUserMedia;
    window.MediaRecorder = RealMediaRecorder;
  });

  test('an answer saved while it recorded can be recorded again after a resume', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('tangy-audio-recording');
    input.setProps({ name: 'audio1', isRecording: true });
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.stopRecording();
  });

  test('an answer saved while it recorded can be deleted after a resume', () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('tangy-audio-recording');
    input.setProps({ name: 'audio1', isRecording: true, recordingTime: '00:14' });
    input.deleteRecording();
    assert.equal(input.recordingTime, '00:00');
  });

  test('a restored isRecording with nothing recording counts as stopped: Record works, Next and Back go on', () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('tangy-audio-recording');
    input.setProps({ name: 'audio1', isRecording: true });
    const shown = id => input.shadowRoot.querySelector(`#${id}`).style.display !== 'none';
    assert.isFalse(input.isRecording);
    assert.isFalse(input.getProps().isRecording);
    assert.isFalse(input.shadowRoot.querySelector('#startRecording').hasAttribute('disabled'));
    assert.isTrue(shown('startRecording'));
    assert.isFalse(shown('stopRecording'));
    assert.isTrue(input.validate());
    assert.isTrue(input.validate_back());
  });

  test('a restored isRecording with a saved recording shows Play and Clear', () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('tangy-audio-recording');
    input.setProps({ name: 'audio1', isRecording: true, value: 'data:audio/webm;base64,GkXfow==' });
    const shown = id => input.shadowRoot.querySelector(`#${id}`).style.display !== 'none';
    assert.isTrue(shown('playRecording'));
    assert.isFalse(shown('stopRecording'));
    assert.isTrue(shown('deleteRecording'));
    assert.isFalse(input.shadowRoot.querySelector('#deleteRecording').hasAttribute('disabled'));
    assert.isTrue(input.validate());
  });

  test('an answer can be saved: its props survive the structured clone IndexedDB does', () => {
    // A property called `part` would read back the browser's own Element.part (a DOMTokenList),
    // which IndexedDB refuses, so the whole response failed to save.
    const form = openForm('AudioFixture');
    const props = form.querySelector('tangy-audio-recording').getProps();
    assert.doesNotThrow(() => structuredClone(props));
    assert.strictEqual(props.recordingPart, 0);
  });

  test('pieces every 5 s', () => {
    assert.equal(DEFAULTS.TIMESLICE_MS, 5000);
  });

  test('tiers: the max length picks the bitrate, rounding up to the next tier, never past 60 min', () => {
    const audio = (seconds) => recordingTier(seconds).audioBitsPerSecond;
    assert.equal(audio(300), 64000);
    assert.equal(audio(900), 32000);
    assert.equal(audio(1800), 24000);
    assert.equal(audio(3600), 16000);
    assert.equal(audio(120), 64000);
    assert.equal(audio(600), 32000);
    assert.equal(audio(7200), 16000);
    assert.equal(recordingTier(7200).maxSeconds, 3600);
  });

  test('a longer max length records at its tier bitrate', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('[name=audio1]');
    input.maxDuration = 1800;
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.stopRecording();
    assert.equal(recorderOptions[0].audioBitsPerSecond, 24000);
  });

  test('pieces and the final recording reach the form as bubbling events, as Opus webm', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('[name=audio1]');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => chunks.length >= 2);
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    assert.equal(recorderOptions[0].audioBitsPerSecond, 64000);
    assert.equal(chunks[0].detail.value, input);
    assert.equal(chunks[0].detail.index, 0);
    assert.equal(chunks[1].detail.index, 1);
    assert.instanceOf(chunks[0].detail.data, Blob);
    assert.equal(updates[0].detail.value, input);
    assert.equal(input.audioBlob.type, 'audio/webm');
    assert.isAbove(input.audioBlob.size, 0);
    assert.match(input.value, /^blob:/);
  });

  test('a normal recording stops by itself at the limit', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('[name=audio1]');
    input.maxDuration = 0.5;
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => updates.length === 1);
    assert.isFalse(input.isRecording);
  });

  test('a new recording after Delete holds only its own pieces', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('[name=audio1]');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    input.startRecording();
    await waitFor(() => chunks.length >= 2);
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    input.deleteRecording();
    chunks.length = 0;
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.stopRecording();
    await waitFor(() => updates.length === 2);
    assert.equal(chunks[0].detail.index, 0);
    const secondTotal = chunks.reduce((sum, e) => sum + e.detail.data.size, 0);
    assert.equal(input.audioBlob.size, secondTotal);
  });

  test('leaving the section while recording still delivers the recording to the form', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('[name=audio1]');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.remove();
    await waitFor(() => updates.length === 1);
    assert.equal(updates[0].detail.value.name, 'audio1');
    assert.isAbove(updates[0].detail.value.audioBlob.size, 0);
  });

  suite('background', () => {
    test('a background recording with a shorter max length records at that tier', async () => {
      const form = openForm('Background30Fixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 1);
      assert.equal(recorderOptions[0].audioBitsPerSecond, 24000);
    });

    test('starts by itself at 16 kbps, hides the buttons and keeps recording after its section closes', async () => {
      const form = openForm('BackgroundAudioFixture');
      const input = form.querySelector('[name=bg1]');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 1);
      assert.equal(recorderOptions[0].audioBitsPerSecond, 16000);
      assert.equal(input.shadowRoot.querySelector('#startRecording').style.display, 'none');
      assert.equal(input.shadowRoot.querySelector('#stopRecording').style.display, 'none');
      assert.notEqual(input.shadowRoot.querySelector('#background-indicator').style.display, 'none');
      input.remove();
      const before = chunks.length;
      await waitFor(() => chunks.length > before);
      assert.equal(recorderOptions.length, 1);
    });

    test('a background input shown again joins the running recording instead of starting another', async () => {
      const form = openForm('BackgroundAudioFixture');
      const item = form.querySelector('#item1');
      const input = form.querySelector('[name=bg1]');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 1);
      input.remove();
      item.appendChild(input);
      await waitFor(() => chunks.length >= 3);
      assert.equal(recorderOptions.length, 1);
      assert.isTrue(input.isRecording);
    });

    test('stops and delivers the recording when the form is submitted', async () => {
      const form = openForm('BackgroundAudioFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      await waitFor(() => chunks.length >= 1);
      form.dispatchEvent(new CustomEvent('tangy-form-complete'));
      await waitFor(() => updates.length === 1);
      assert.equal(updates[0].detail.value.name, 'bg1');
      assert.equal(updates[0].detail.value.audioBlob.type, 'audio/webm');
    });

    test('stops and delivers the recording when the form is closed without submitting', async () => {
      const form = openForm('BackgroundAudioFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      await waitFor(() => chunks.length >= 1);
      form.remove();
      await waitFor(() => updates.length === 1);
      assert.isAbove(updates[0].detail.value.audioBlob.size, 0);
    });

    test('stops by itself at the background limit', async () => {
      const form = openForm('BackgroundShortFixture');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      await waitFor(() => updates.length === 1);
      assert.equal(updates[0].detail.value.name, 'bg1');
    });

    test('the first background recording is part 1, and its pieces say so', async () => {
      const form = openForm('BackgroundAudioFixture');
      const input = form.querySelector('[name=bg1]');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 1);
      assert.equal(chunks[0].detail.part, 1);
      assert.equal(input.recordingPart, 1);
    });

    test('a resumed form records the next part and keeps the seconds already recorded', async () => {
      const form = openForm('BackgroundAudioFixture');
      const input = form.querySelector('[name=bg1]');
      // The form restores the saved answer, as tangy-form-item reflect() does on resume.
      input.setProps({ name: 'bg1', recordingPart: 2, recordedSeconds: 40 });
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      await waitFor(() => chunks.length >= 2);
      assert.equal(chunks[0].detail.part, 3);
      assert.equal(chunks[0].detail.index, 0);
      assert.equal(input.recordingPart, 3);
      assert.isAtLeast(input.recordedSeconds, 40);
      form.dispatchEvent(new CustomEvent('tangy-form-complete'));
      await waitFor(() => updates.length === 1);
      assert.equal(updates[0].detail.part, 3);
    });

    test('the limit counts the parts already recorded', async () => {
      const form = openForm('BackgroundAudioFixture');
      const input = form.querySelector('[name=bg1]');
      input.setProps({ name: 'bg1', recordingPart: 1, recordedSeconds: 3599.5 });
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      await waitFor(() => updates.length === 1);
      assert.isFalse(input.isRecording);
    });

    test('nothing is recorded once the limit is used up', async () => {
      const form = openForm('BackgroundAudioFixture');
      const input = form.querySelector('[name=bg1]');
      input.setProps({ name: 'bg1', recordingPart: 4, recordedSeconds: 3600 });
      await new Promise((resolve) => setTimeout(resolve, 400));
      assert.equal(recorderOptions.length, 0);
      assert.equal(input.recordingPart, 4);
    });

    test('the part, the seconds and an answer are written into the response while it records', async () => {
      // Without this a resume read part 1 again and recorded "part 2" over the last one.
      const form = openForm('BackgroundAudioFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 2);
      const saved = savedInput(form, 0, 'bg1');
      assert.isOk(saved, 'bg1 is in the response');
      assert.strictEqual(saved.recordingPart, 1);
      assert.isAbove(saved.recordedSeconds, 0);
      assert.isOk(saved.value, 'answered, so exports link the file');
    });

    test('the empty answer set while recording is not loaded by the playback element', async () => {
      // An empty blob in <audio src> fails with net::ERR_REQUEST_RANGE_NOT_SATISFIABLE in the console.
      const form = openForm('BackgroundAudioFixture');
      const input = form.querySelector('[name=bg1]');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 1);
      assert.isOk(input.value, 'answered while recording');
      assert.isFalse(input.$.audioPlayback.hasAttribute('src'), 'no src while only the empty answer is set');
      input.value = 'blob:https://example.test/finished';
      assert.equal(input.$.audioPlayback.getAttribute('src'), 'blob:https://example.test/finished');
    });

    test('a form opened on another section still records the background input', async () => {
      const form = openForm('BackgroundLaterFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 1);
      assert.equal(chunks[0].detail.part, 1);
      assert.equal(chunks[0].detail.value.name, 'bg1');
      assert.strictEqual(savedInput(form, 1, 'bg1').recordingPart, 1);
    });

    test('a resumed form records the next part even when that section is not open, and its file holds that part', async () => {
      const form = fixture('BackgroundLaterFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      resumeLater(form, { recordingPart: 2, recordedSeconds: 10 });
      await waitFor(() => chunks.length >= 2);
      assert.equal(chunks[0].detail.part, 3);
      assert.strictEqual(savedInput(form, 1, 'bg1').recordingPart, 3);
      form.dispatchEvent(new CustomEvent('tangy-form-complete'));
      await waitFor(() => updates.length === 1);
      assert.equal(updates[0].detail.part, 3);
      const blob = await (await fetch(updates[0].detail.value.value)).blob();
      const bytes = chunks.reduce((sum, chunk) => sum + chunk.detail.data.size, 0);
      assert.equal(blob.size, bytes, 'the file is this part, not an earlier one');
    });

    test('a form resumed after the app was killed mid-recording records the next part', async () => {
      // The tablet saved the input while it recorded, so the saved props say isRecording: true.
      const form = fixture('BackgroundLaterFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      resumeLater(form, { recordingPart: 1, recordedSeconds: 15, isRecording: true, value: 'blob:dead' });
      await waitFor(() => chunks.length >= 1);
      assert.equal(chunks[0].detail.part, 2);
    });

    test('a completed response does not start the microphone', async () => {
      const form = fixture('BackgroundLaterFixture');
      resumeLater(form, { recordingPart: 1, recordedSeconds: 10 }, true);
      await new Promise((resolve) => setTimeout(resolve, 400));
      assert.equal(recorderOptions.length, 0);
    });
  });
});
