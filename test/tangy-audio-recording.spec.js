// tangy-audio-recording: pieces (TANGY_MEDIA_CHUNK), the file (TANGY_MEDIA_UPDATE), max-duration tiers,
// and background recording: starts when its section first opens, hands over to the next background
// input, stops on submit or close; a resume records the next part of the last one started.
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

registerFixture('BackgroundEverySectionFixture', `
<tangy-form id="bg-every-form" title="One background recording per section">
  <tangy-form-item id="item1" title="1">
    <tangy-audio-recording name="bg1" background></tangy-audio-recording>
  </tangy-form-item>
  <tangy-form-item id="item2" title="2">
    <tangy-audio-recording name="bg2" background></tangy-audio-recording>
  </tangy-form-item>
  <tangy-form-item id="item3" title="3">
    <tangy-audio-recording name="bg3" background></tangy-audio-recording>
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
const audioContexts = [];

function fakeMicrophone() {
  const ctx = new AudioContext();
  audioContexts.push(ctx);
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

// Opens a later section the way the form's Next does, so its inputs render.
function openSection(form, itemId) {
  const item = form.querySelector(`#${itemId}`);
  item.open = true;
  item.shadowRoot.querySelector('dom-if').render();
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
    audioContexts.splice(0).forEach((ctx) => ctx.close());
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

  test('a recording can be played after Next and Back, and in a resumed form (#3788)', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('tangy-audio-recording');
    const saved = URL.createObjectURL(new Blob(['x'], { type: 'audio/webm' }));
    input.setProps({ name: 'audio1', value: saved, durationSeconds: 3 });
    let played = 0;
    input.$.audioPlayback.play = async () => { played++; };
    assert.notEqual(input.shadowRoot.querySelector('#playRecording').style.display, 'none');
    input.shadowRoot.querySelector('#playRecording').click();
    assert.equal(played, 1);
    URL.revokeObjectURL(saved);
  });

  test('a restored recording can be deleted, so it can be recorded again', () => {
    const input = openForm('AudioFixture').querySelector('tangy-audio-recording');
    const saved = URL.createObjectURL(new Blob(['x'], { type: 'audio/webm' }));
    input.setProps({ name: 'audio1', value: saved, durationSeconds: 3 });
    const button = input.shadowRoot.querySelector('#deleteRecording');
    assert.isFalse(button.hasAttribute('disabled'));
    button.click();
    assert.equal(input.value, '');
    assert.notEqual(input.shadowRoot.querySelector('#startRecording').style.display, 'none');
    URL.revokeObjectURL(saved);
  });

  suite('Play after an app restart: the saved address no longer opens', () => {
    const restarted = () => {
      const form = openForm('AudioFixture');
      const input = form.querySelector('tangy-audio-recording');
      const dead = URL.createObjectURL(new Blob(['x'], { type: 'audio/webm' }));
      URL.revokeObjectURL(dead);
      input.setProps({ name: 'audio1', value: dead, durationSeconds: 3 });
      const played = [];
      input.$.audioPlayback.play = async () => {
        const src = input.$.audioPlayback.getAttribute('src');
        if (src === dead) throw new DOMException('no source', 'NotSupportedError');
        played.push(src);
      };
      return { form, input, dead, played };
    };
    const shown = (input, id) => input.shadowRoot.querySelector('#' + id).style.display !== 'none';

    test('the app is asked for the recording, and it plays', async () => {
      const { form, input, dead, played } = restarted();
      const asked = [];
      form.addEventListener('TANGY_MEDIA_REQUEST', event => {
        asked.push(event.detail.value);
        event.detail.provide(Promise.resolve(new Blob(['recording'], { type: 'audio/webm' })));
      });
      input.shadowRoot.querySelector('#playRecording').click();
      await waitFor(() => played.length === 1);
      assert.deepEqual(asked, [input]);
      assert.notEqual(input.value, dead);
      assert.equal(played[0], input.value);
      assert.isTrue(shown(input, 'pausePlayback'));
      assert.equal(await (await fetch(input.value)).text(), 'recording');
    });

    test('the browser itself refuses the dead address, and the recording the app gives really plays', async () => {
      const { form, input, dead } = restarted();
      delete input.$.audioPlayback.play;
      const context = new AudioContext();
      const tone = context.createOscillator();
      const output = context.createMediaStreamDestination();
      tone.connect(output);
      tone.start();
      const recorder = new MediaRecorder(output.stream);
      const pieces = [];
      recorder.ondataavailable = event => pieces.push(event.data);
      recorder.start();
      await new Promise(resolve => setTimeout(resolve, 400));
      await new Promise(resolve => { recorder.onstop = resolve; recorder.stop(); });
      await context.close();
      form.addEventListener('TANGY_MEDIA_REQUEST', event => event.detail.provide(new Blob(pieces, { type: 'audio/webm' })));
      const playing = new Promise(resolve => input.$.audioPlayback.addEventListener('playing', resolve, { once: true }));
      input.shadowRoot.querySelector('#playRecording').click();
      await playing;
      assert.notEqual(input.value, dead);
      assert.equal(input.shadowRoot.querySelector('#warn-text').textContent.trim(), '');
    });

    test('Delete while the app still looks for the recording: it stays deleted when the app answers', async () => {
      const { form, input, played } = restarted();
      let answer;
      form.addEventListener('TANGY_MEDIA_REQUEST', event => event.detail.provide(new Promise(resolve => { answer = resolve; })));
      input.shadowRoot.querySelector('#playRecording').click();
      await waitFor(() => answer);
      input.shadowRoot.querySelector('#deleteRecording').click();
      answer(new Blob(['recording'], { type: 'audio/webm' }));
      await new Promise(resolve => setTimeout(resolve, 50));
      assert.equal(input.value, '');
      assert.deepEqual(played, []);
      assert.isTrue(shown(input, 'startRecording'));
      assert.isFalse(shown(input, 'playRecording'));
      assert.equal(input.shadowRoot.querySelector('#warn-text').textContent.trim(), '');
    });

    test('when the app has no file it says so, keeps the answer and does not block Next', async () => {
      const { input, dead } = restarted();
      input.shadowRoot.querySelector('#playRecording').click();
      await waitFor(() => input.shadowRoot.querySelector('#warn-text').textContent.trim());
      assert.equal(input.value, dead);
      assert.isFalse(input.isPlaying);
      assert.isTrue(shown(input, 'playRecording'));
      assert.isTrue(input.validate());
    });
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

  suite('Delete while the recording plays', () => {
    const shown = (input, id) => input.shadowRoot.querySelector(`#${id}`).style.display !== 'none';
    async function deleteWhilePlaying() {
      const input = openForm('AudioFixture').querySelector('tangy-audio-recording');
      await input.startRecording();
      await new Promise((resolve) => setTimeout(resolve, 700));
      input.stopRecording();
      await waitFor(() => input.value);
      input.$.audioPlayback.muted = true;
      input.shadowRoot.querySelector('#playRecording').click();
      await waitFor(() => input.$.audioPlayback.currentTime > 0);
      input.shadowRoot.querySelector('#deleteRecording').click();
      return input;
    }

    test('Record stays when the deleted recording would have ended', async () => {
      const input = await deleteWhilePlaying();
      await new Promise((resolve) => setTimeout(resolve, 1200));
      assert.isTrue(shown(input, 'startRecording'));
      assert.isFalse(shown(input, 'playRecording'));
    });

    test('the next recording keeps its Stop button', async () => {
      const input = await deleteWhilePlaying();
      await input.startRecording();
      await new Promise((resolve) => setTimeout(resolve, 1200));
      assert.isTrue(shown(input, 'stopRecording'));
      assert.isFalse(shown(input, 'playRecording'));
      input.stopRecording();
      await waitFor(() => input.value);
      assert.isTrue(input.validate());
    });
  });

  test('Delete frees the recording, and the next one is kept', async () => {
    const form = openForm('AudioFixture');
    const input = form.querySelector('[name=audio1]');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const freed = async (url) => { try { await fetch(url); return false } catch (e) { return true } };
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    const first = input.value;
    input.deleteRecording();
    assert.isTrue(await freed(first), 'Delete keeps the recording in memory');
    chunks.length = 0;
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.stopRecording();
    await waitFor(() => updates.length === 2);
    assert.notEqual(input.value, first);
    assert.isFalse(await freed(input.value));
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

  test('closing the form while the microphone is still being asked for after Record records nothing', async () => {
    let grant;
    navigator.mediaDevices.getUserMedia = () => new Promise((resolve) => { grant = resolve; });
    const form = openForm('AudioFixture');
    form.querySelector('[name=audio1]').startRecording();
    await waitFor(() => grant);
    form.remove();
    const stream = fakeMicrophone();
    grant(stream);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(recorderOptions.length, 0, 'recorders started');
    assert.isTrue(stream.getTracks().every((track) => track.readyState === 'ended'), 'microphone left on');
  });

  suite('the recorder waits for the first sound of the microphone, so the saved length is right', () => {
    const RealProcessor = window.MediaStreamTrackProcessor;
    const realLimit = TangyAudioRecording.FIRST_SOUND_LIMIT_MS;
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const shown = (input, id) => input.shadowRoot.querySelector('#' + id).style.display !== 'none';
    const badge = () => document.querySelector('.tangy-recording-badge');
    let sound;

    setup(() => {
      const arrives = new Promise((resolve) => { sound = resolve; });
      window.MediaStreamTrackProcessor = class {
        constructor() {
          this.readable = { getReader: () => ({
            read: async () => { await arrives; return { value: { close() {} }, done: false }; },
            cancel: async () => {},
          }) };
        }
      };
    });

    teardown(() => {
      window.MediaStreamTrackProcessor = RealProcessor;
      TangyAudioRecording.FIRST_SOUND_LIMIT_MS = realLimit;
    });

    test('nothing shows as recording until the sound arrives', async () => {
      const input = openForm('AudioFixture').querySelector('[name=audio1]');
      input.startRecording();
      await pause(200);
      assert.equal(recorderOptions.length, 0, 'recorders started');
      assert.isFalse(shown(input, 'stopRecording'));
      assert.isFalse(shown(input, 'recording-time'));
      sound();
      await waitFor(() => shown(input, 'stopRecording'));
      assert.equal(input.mediaRecorder.state, 'recording');
      assert.isTrue(shown(input, 'recording-time'));
      input.stopRecording();
    });

    test('a background recording shows no indicator or badge until the sound arrives', async () => {
      const input = openForm('BackgroundAudioFixture').querySelector('[name=bg1]');
      await pause(200);
      assert.equal(recorderOptions.length, 0, 'recorders started');
      assert.isFalse(shown(input, 'background-indicator'));
      assert.isNull(badge());
      sound();
      await waitFor(() => badge());
      assert.isTrue(shown(input, 'background-indicator'));
    });

    test('closing the form during the wait records nothing and turns the microphone off', async () => {
      const stream = fakeMicrophone();
      navigator.mediaDevices.getUserMedia = async () => stream;
      const form = openForm('AudioFixture');
      form.querySelector('[name=audio1]').startRecording();
      await pause(100);
      form.remove();
      sound();
      await pause(200);
      assert.equal(recorderOptions.length, 0, 'recorders started');
      assert.isTrue(stream.getTracks().every((track) => track.readyState === 'ended'), 'microphone left on');
    });

    test('a microphone that sends nothing does not hold the recording back for longer than the limit', async () => {
      TangyAudioRecording.FIRST_SOUND_LIMIT_MS = 100;
      const input = openForm('AudioFixture').querySelector('[name=audio1]');
      input.startRecording();
      await waitFor(() => recorderOptions.length === 1);
      input.stopRecording();
    });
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

    test('closing the form saves the recorded length up to the close, not the last 5 s piece', async () => {
      TangyAudioRecording.TIMESLICE_MS = 5000;
      const form = openForm('BackgroundAudioFixture');
      const input = form.querySelector('[name=bg1]');
      await waitFor(() => input.isRecording);
      const saved = [];
      form.addEventListener('TANGY_FORM_UPDATE', () => {
        const item = form.store.getState().items.find((i) => (i.inputs || []).some((x) => x.name === 'bg1'));
        saved.push(item.inputs.find((x) => x.name === 'bg1').recordedSeconds);
      });
      await new Promise((resolve) => setTimeout(resolve, 600));
      form.remove();
      assert.isAtLeast(Number(saved[saved.length - 1]) || 0, 0.5);
    });

    test('closing the form while the microphone is still being asked for records nothing', async () => {
      let grant;
      navigator.mediaDevices.getUserMedia = () => new Promise((resolve) => { grant = resolve; });
      const form = openForm('BackgroundAudioFixture');
      await waitFor(() => grant);
      form.remove();
      const stream = fakeMicrophone();
      grant(stream);
      await new Promise((resolve) => setTimeout(resolve, 300));
      assert.equal(recorderOptions.length, 0, 'recorders started');
      assert.isTrue(stream.getTracks().every((track) => track.readyState === 'ended'), 'microphone left on');
    });

    test('a form added to the page and removed at once, as the editor save check does, asks for no microphone', async () => {
      let asks = 0;
      navigator.mediaDevices.getUserMedia = async () => { asks++; return fakeMicrophone(); };
      const container = document.createElement('div');
      document.body.appendChild(container);
      container.innerHTML = `<tangy-form id="check-form" title="Check">
        <tangy-form-item id="item1" title="1">
          <template><tangy-audio-recording name="bg1" background></tangy-audio-recording></template>
        </tangy-form-item>
      </tangy-form>`;
      container.querySelector('tangy-form').getMeta();
      container.remove();
      await new Promise((resolve) => setTimeout(resolve, 300));
      assert.equal(asks, 0, 'microphone requests');
      assert.equal(recorderOptions.length, 0, 'recorders started');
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

    test('a background input in a later section waits until that section opens', async () => {
      const form = openForm('BackgroundLaterFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await new Promise((resolve) => setTimeout(resolve, 400));
      assert.equal(recorderOptions.length, 0, 'nothing records on the first section');
      openSection(form, 'item2');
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

    test('a section closed before its microphone opens still saves its recording in the form', async () => {
      navigator.mediaDevices.getUserMedia = () => new Promise((resolve) => setTimeout(() => resolve(fakeMicrophone()), 150));
      const form = openForm('BackgroundEverySectionFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      await waitFor(() => chunks.length >= 1);
      openSection(form, 'item2');
      await waitFor(() => chunks.some(chunk => chunk.detail.value.name === 'bg2'));
      assert.strictEqual((savedInput(form, 1, 'bg2') || {}).recordingPart, 1);
    });

    test('one background input per section: each starts when its section opens and stops the one before', async () => {
      const form = openForm('BackgroundEverySectionFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      const names = () => new Set(chunks.map(chunk => chunk.detail.value.name));
      const delivered = () => updates.map(update => update.detail.value.name);
      await waitFor(() => names().size === 1);
      await new Promise((resolve) => setTimeout(resolve, 300));
      assert.sameMembers([...names()], ['bg1'], 'only the first section records');
      openSection(form, 'item2');
      await waitFor(() => delivered().includes('bg1') && names().has('bg2'));
      openSection(form, 'item3');
      await waitFor(() => delivered().includes('bg2') && names().has('bg3'));
      assert.sameMembers(delivered(), ['bg1', 'bg2'], 'bg3 still records');
      assert.isTrue(chunks.find(chunk => chunk.detail.value.name === 'bg3').detail.value.isRecording);
      assert.equal(document.querySelectorAll('.tangy-recording-badge').length, 1, 'one badge');
      ['bg1', 'bg2', 'bg3'].forEach((name, i) => assert.strictEqual(savedInput(form, i, name).recordingPart, 1));
      form.dispatchEvent(new CustomEvent('tangy-form-complete'));
      await waitFor(() => updates.length === 3);
      assert.deepEqual(delivered(), ['bg1', 'bg2', 'bg3']);
      updates.forEach(update => assert.isAbove(update.detail.value.audioBlob.size, 0));
      assert.equal(recorderOptions.length, 3);
    });

    test('going back to a section whose recording was handed over does not record it again', async () => {
      const form = openForm('BackgroundEverySectionFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      await waitFor(() => chunks.length >= 1);
      openSection(form, 'item2');
      await waitFor(() => updates.length === 1);
      const item1 = form.querySelector('#item1');
      const bg1 = form.querySelector('[name=bg1]');
      bg1.remove();
      item1.appendChild(bg1);
      await new Promise((resolve) => setTimeout(resolve, 400));
      assert.equal(recorderOptions.length, 2);
      assert.isFalse(bg1.isRecording);
      assert.isTrue(chunks.find(chunk => chunk.detail.value.name === 'bg2').detail.value.isRecording);
    });

    test('a resumed form records the next part of the last recording only', async () => {
      const form = fixture('BackgroundEverySectionFixture');
      const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
      const items = [...form.querySelectorAll('tangy-form-item')].map(item => item.getProps());
      items[0].inputs = [{ name: 'bg1', tagName: 'TANGY-AUDIO-RECORDING', recordingPart: 1, recordedSeconds: 20 }];
      items[1].inputs = [{ name: 'bg2', tagName: 'TANGY-AUDIO-RECORDING', recordingPart: 1, recordedSeconds: 10 }];
      form.response = { _id: 'resp-2', collection: 'TangyFormResponse', form: { ...form.getProps(), complete: false }, items, complete: false };
      await waitFor(() => chunks.length >= 1);
      await new Promise((resolve) => setTimeout(resolve, 300));
      assert.sameMembers([...new Set(chunks.map(chunk => chunk.detail.value.name))], ['bg2']);
      assert.equal(chunks[0].detail.part, 2);
      openSection(form, 'item1');
      await new Promise((resolve) => setTimeout(resolve, 400));
      assert.equal(recorderOptions.length, 1, 'bg1 is not recorded again');
    });
  });
});
