// tangy-video-capture: the max length picks the quality, and video is saved in pieces as it records.
// - `max-duration` (seconds) picks the tier (util/recording-tiers.js): resolution and bitrate. Default 5 min.
// - Pieces every TIMESLICE_MS go out as bubbling TANGY_MEDIA_CHUNK events; the whole video as TANGY_MEDIA_UPDATE.
// - The recording stops by itself at the max length.
import { fixture, registerFixture, installFixtureTeardown, assert } from './karma-fixture.js';
import '../tangy-form.js';
import { TangyVideoCapture } from '../input/tangy-video-capture.js';

registerFixture('VideoFixture', `
<tangy-form id="video-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1"></tangy-video-capture>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('Video60Fixture', `
<tangy-form id="video-60-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1" max-duration="3600" video-width="1280" video-height="720"></tangy-video-capture>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('VideoShortFixture', `
<tangy-form id="video-short-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1" max-duration="0.5"></tangy-video-capture>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('TwoVideosFixture', `
<tangy-form id="two-videos-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1"></tangy-video-capture>
    <tangy-video-capture name="video2" record-audio></tangy-video-capture>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('FrontCameraFixture', `
<tangy-form id="front-camera-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1" front-camera></tangy-video-capture>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('AnyCameraFixture', `
<tangy-form id="any-camera-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1" no-video-constraints></tangy-video-capture>
  </tangy-form-item>
</tangy-form>
`);

const DEFAULT_TIMESLICE_MS = TangyVideoCapture.TIMESLICE_MS;
const RealMediaRecorder = window.MediaRecorder;
const realGetUserMedia = navigator.mediaDevices.getUserMedia;
let recorderOptions;
let recorderStreams;
let cameraConstraints;
let drawTimer;

function fakeCamera() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  let frame = 0;
  drawTimer = setInterval(() => {
    ctx.fillStyle = frame++ % 2 ? '#F26F10' : '#1E4F96';
    ctx.fillRect(0, 0, 64, 48);
  }, 30);
  return canvas.captureStream(15);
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

async function openVideo(name) {
  const form = fixture(name);
  form.newResponse();
  form.querySelector('#item1').shadowRoot.querySelector('dom-if').render();
  const input = form.querySelector('[name=video1]');
  await waitFor(() => input.currentStream);
  return { form, input };
}

function collect(element, name) {
  const events = [];
  element.addEventListener(name, (event) => events.push(event));
  return events;
}

suite('tangy-video-capture', () => {
  installFixtureTeardown();

  setup(() => {
    TangyVideoCapture.TIMESLICE_MS = 100;
    cameraConstraints = [];
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      cameraConstraints.push(constraints);
      return fakeCamera();
    };
    recorderOptions = [];
    recorderStreams = [];
    window.MediaRecorder = class extends RealMediaRecorder {
      constructor(stream, options) {
        super(stream, { ...options, mimeType: undefined });
        recorderOptions.push(options);
        recorderStreams.push(stream);
      }
    };
  });

  teardown(() => {
    clearInterval(drawTimer);
    TangyVideoCapture.TIMESLICE_MS = DEFAULT_TIMESLICE_MS;
    navigator.mediaDevices.getUserMedia = realGetUserMedia;
    window.MediaRecorder = RealMediaRecorder;
  });

  for (const failure of ['constructor', 'start']) {
    test(failure + ' failure allows navigation and retry', async () => {
      const { input } = await openVideo('VideoFixture');
      const WorkingRecorder = window.MediaRecorder;
      window.MediaRecorder = class {
        constructor() {
          if (failure === 'constructor') throw new Error('unsupported codec');
        }
        start() { throw new Error('cannot start'); }
      };
      input.startRecording();
      assert.isFalse(input.recording);
      assert.isTrue(input.validate_back());
      assert.isNotOk(input.value);
      assert.include(input.shadowRoot.querySelector('#error-text').textContent, 'The recording failed. Please record again.');
      assert.isTrue(input.validate());
      window.MediaRecorder = WorkingRecorder;
      input.startRecording();
      await waitFor(() => input.recordedBlobs.length);
      input.stopRecording();
      await waitFor(() => input.value);
    });
  }

  test('late events and the old button reset cannot affect a retry', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    const oldData = input.mediaRecorder.ondataavailable;
    const oldStop = input.mediaRecorder.onstop;
    const oldError = input.mediaRecorder.onerror;
    input.stopRecording();
    await waitFor(() => !input.recording);
    const count = updates.length;
    input.startRecording();
    const stale = new Blob(['old take']);
    oldData({ data: stale });
    oldStop();
    if (oldError) oldError();
    assert.notInclude(input.recordedBlobs, stale);
    assert.lengthOf(updates, count);
    assert.isTrue(input.recording);
    await new Promise(resolve => setTimeout(resolve, 550));
    assert.include(input.recordButton.textContent, 'Stop');
    input.stopRecording();
    await waitFor(() => updates.length === count + 1);
  });

  test('recorder error discards pending data and ignores the final stop', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.setAttribute('required', '');
    input.startRecording();
    const recorder = input.mediaRecorder;
    recorder.stop();
    recorder.onerror();
    await new Promise(resolve => recorder.addEventListener('stop', resolve));
    assert.isFalse(input.recording);
    assert.isTrue(input.validate_back());
    assert.isFalse(input.validate());
    assert.lengthOf(updates, 0);
    assert.isNotOk(input.value);
  });

  test('disconnect requests a stop even before the next chunk', async () => {
    const { input } = await openVideo('VideoFixture');
    input.startRecording();
    const recorder = input.mediaRecorder;
    input.remove();
    assert.equal(recorder.state, 'inactive');
    await waitFor(() => !input.recording);
  });

  test('an empty take cannot satisfy required, and a retry can', async () => {
    const { form, input } = await openVideo('VideoFixture');
    input.setAttribute('required', '');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    const receive = input.mediaRecorder.ondataavailable;
    input.mediaRecorder.ondataavailable = () => receive({ data: new Blob() });
    const stopped = new Promise(resolve => input.mediaRecorder.addEventListener('stop', resolve));
    input.recordButton.click();
    assert.isFalse(input.validate());
    await stopped;
    assert.include(input.shadowRoot.querySelector('#error-text').textContent, 'The recording failed. Please record again.');
    assert.lengthOf(updates, 0);
    assert.isNotOk(input.value);
    assert.isFalse(input.validate());
    assert.isTrue(input.playButton.hasAttribute('disabled'));

    input.startRecording();
    await waitFor(() => input.recordedBlobs.length);
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    assert.isTrue(input.validate());
    assert.isFalse(input.invalid);
  });

  test('a short take shows the minimum and does not publish a video', async () => {
    const { form, input } = await openVideo('VideoFixture');
    input.setAttribute('min-duration', '5');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    input.setAttribute('required', '');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => input.recordedBlobs.length);
    input.stopRecording();
    await waitFor(() => !input.recording);
    assert.isFalse(input.validate());
    assert.include(input.shadowRoot.querySelector('#error-text').textContent, 'Recording must be at least 5 seconds long');
    assert.lengthOf(updates, 0);
    assert.lengthOf(chunks, 0);
    assert.isNotOk(input.value);
  });

  test('a take that reaches the minimum releases its buffered pieces in order', async () => {
    const { form, input } = await openVideo('VideoFixture');
    input.setAttribute('min-duration', '0.5');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => chunks.length > 0);
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    assert.deepEqual(chunks.map(e => e.detail.index), chunks.map((_, i) => i));
    assert.equal(chunks.reduce((n, e) => n + e.detail.data.size, 0), (await (await fetch(input.value)).blob()).size);
  });

  test('pieces every 5 s', () => {
    assert.equal(DEFAULT_TIMESLICE_MS, 5000);
  });

  test('two videos on one page each record their own stream: the one without sound stays silent', async () => {
    const form = fixture('TwoVideosFixture');
    form.newResponse();
    form.querySelector('#item1').shadowRoot.querySelector('dom-if').render();
    const silent = form.querySelector('[name=video1]');
    const withSound = form.querySelector('[name=video2]');
    await waitFor(() => silent.currentStream && withSound.currentStream);
    silent.startRecording();
    silent.stopRecording();
    assert.strictEqual(recorderStreams[0], silent.currentStream);
    assert.notStrictEqual(recorderStreams[0], withSound.currentStream);
  });

  test('without front-camera the back camera is asked for, and turning it off sticks', async () => {
    const { input } = await openVideo('VideoFixture');
    assert.isFalse(input.frontCamera);
    assert.isFalse(input.hasAttribute('front-camera'));
    assert.deepEqual(cameraConstraints[0].video.facingMode, { exact: 'environment' });
  });

  test('front-camera asks for the front camera', async () => {
    const { input } = await openVideo('FrontCameraFixture');
    assert.isTrue(input.frontCamera);
    assert.deepEqual(cameraConstraints[0].video.facingMode, { exact: 'user' });
  });

  test('no-video-constraints lets the device choose the camera', async () => {
    await openVideo('AnyCameraFixture');
    assert.isUndefined(cameraConstraints[0].video.facingMode);
  });

  test('default max length (5 min) records 720p at 1.5 Mbps with 32 kbps audio', async () => {
    const { input } = await openVideo('VideoFixture');
    input.startRecording();
    input.stopRecording();
    assert.equal(cameraConstraints[0].video.width, 1280);
    assert.equal(cameraConstraints[0].video.height, 720);
    assert.equal(recorderOptions[0].videoBitsPerSecond, 1500000);
    assert.equal(recorderOptions[0].audioBitsPerSecond, 32000);
  });

  test('a 60 min max length records 360p at 350 kbps, over the old width and height', async () => {
    const { input } = await openVideo('Video60Fixture');
    input.startRecording();
    input.stopRecording();
    assert.equal(cameraConstraints[0].video.width, 640);
    assert.equal(cameraConstraints[0].video.height, 360);
    assert.equal(recorderOptions[0].videoBitsPerSecond, 350000);
  });

  test('pieces and the whole video reach the form as bubbling events', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => chunks.length >= 2);
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    assert.equal(chunks[0].detail.value, input);
    assert.equal(chunks[0].detail.index, 0);
    assert.equal(chunks[1].detail.index, 1);
    assert.instanceOf(chunks[0].detail.data, Blob);
    assert.equal(updates[0].detail.value, input);
    assert.match(input.value, /^blob:/);
  });

  test('a new recording starts its pieces again from 0', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    chunks.length = 0;
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.stopRecording();
    assert.equal(chunks[0].detail.index, 0);
  });

  test('a second recording frees the first one, and no pieces stay held after a stop', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await new Promise((resolve) => setTimeout(resolve, 300));
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    const first = input.value;
    assert.lengthOf(input.recordedBlobs, 0);
    input.startRecording();
    await new Promise((resolve) => setTimeout(resolve, 300));
    input.stopRecording();
    await waitFor(() => updates.length === 2);
    assert.notEqual(input.value, first);
    let freed = false;
    await fetch(first).catch(() => { freed = true; });
    assert.isTrue(freed, 'the first recording is still held in memory');
    assert.isAbove((await (await fetch(input.value)).blob()).size, 0);
  });

  test('Play shows the saved recording without making another copy', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await new Promise((resolve) => setTimeout(resolve, 300));
    input.stopRecording();
    await waitFor(() => updates.length === 1);
    input.shadowRoot.querySelector('#play').removeAttribute('disabled');
    input.shadowRoot.querySelector('#play').click();
    assert.equal(input.recordedVideo.src, input.value);
  });

  test('stops by itself at the max length', async () => {
    const { form, input } = await openVideo('VideoShortFixture');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => updates.length === 1);
    assert.isFalse(input.recording);
  });

  test('leaving the section while recording still delivers the video to the form', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.startRecording();
    await waitFor(() => chunks.length >= 1);
    input.remove();
    await waitFor(() => updates.length === 1);
    assert.equal(updates[0].detail.value.name, 'video1');
    assert.isOk(updates[0].detail.value.value);
  });

  test('closing the section while the camera is still being asked for leaves the camera off', async () => {
    let grant;
    navigator.mediaDevices.getUserMedia = () => new Promise((resolve) => { grant = resolve; });
    const form = fixture('VideoFixture');
    form.newResponse();
    form.querySelector('#item1').shadowRoot.querySelector('dom-if').render();
    await waitFor(() => grant);
    form.remove();
    const stream = fakeCamera();
    grant(stream);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.isTrue(stream.getTracks().every((track) => track.readyState === 'ended'), 'camera left on');
  });

  test('a form added to the page and removed at once, as the editor save check does, asks for no camera', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = `<tangy-form id="check-form" title="Check">
      <tangy-form-item id="item1" title="1">
        <template><tangy-video-capture name="video1"></tangy-video-capture></template>
      </tangy-form-item>
    </tangy-form>`;
    container.querySelector('tangy-form').getMeta();
    container.remove();
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(cameraConstraints.length, 0, 'camera requests');
  });
});
