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

registerFixture('VideoMinFixture', `
<tangy-form id="video-min-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1" min-duration="5"></tangy-video-capture>
  </tangy-form-item>
</tangy-form>
`);

registerFixture('VideoMinOverMaxFixture', `
<tangy-form id="video-min-over-max-form" title="Video form">
  <tangy-form-item id="item1" title="1">
    <tangy-video-capture name="video1" min-duration="900" max-duration="300"></tangy-video-capture>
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

  suite('minimum length and empty recordings', () => {
    const message = input => input.shadowRoot.querySelector('#error-text').textContent.trim();
    // Records for real, with the clock moved so the recording counts as `seconds` long.
    const record = async (form, input, seconds) => {
      const realNow = Date.now;
      input.startRecording();
      await new Promise((resolve) => setTimeout(resolve, 300));
      const stopped = new Promise((resolve) => input.mediaRecorder.addEventListener('stop', resolve));
      Date.now = () => realNow() + seconds * 1000;
      try {
        input.stopRecording();
        await stopped;
      } finally {
        Date.now = realNow;
      }
    };

    test('a recording under min-duration is refused with the length it needs; a long enough one is accepted', async () => {
      const { form, input } = await openVideo('VideoMinFixture');
      await record(form, input, 2);
      assert.equal(input.durationSeconds, 2);
      assert.isFalse(input.validate());
      assert.match(message(input), /Recording must be at least 5 seconds long/);
      await record(form, input, 5);
      assert.equal(input.durationSeconds, 5);
      assert.isTrue(input.validate());
      assert.equal(message(input), '');
    });

    test('Next pressed while recording, then a short stop: the message says the length it needs', async () => {
      const { form, input } = await openVideo('VideoMinFixture');
      input.startRecording();
      await new Promise((resolve) => setTimeout(resolve, 200));
      assert.isFalse(input.validate());
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      input.stopRecording();
      await waitFor(() => updates.length === 1);
      assert.match(message(input), /Recording must be at least 5 seconds long/);
    });

    test('the recorded length survives a resume, so a short video is still refused and a good one accepted', async () => {
      const { input } = await openVideo('VideoMinFixture');
      input.setProps({ name: 'video1', value: 'blob:saved', durationSeconds: 2 });
      assert.isFalse(input.validate());
      input.setProps({ name: 'video1', value: 'blob:saved', durationSeconds: 9 });
      assert.isTrue(input.validate());
    });

    test('without min-duration any length is accepted', async () => {
      const { form, input } = await openVideo('VideoFixture');
      await record(form, input, 0);
      assert.isOk(input.value);
      assert.isTrue(input.validate());
    });

    test('a min-duration above the max length counts as the max length', async () => {
      const { input } = await openVideo('VideoMinOverMaxFixture');
      input.setProps({ name: 'video1', value: 'blob:saved', durationSeconds: 299 });
      assert.isFalse(input.validate());
      input.setProps({ name: 'video1', value: 'blob:saved', durationSeconds: 300 });
      assert.isTrue(input.validate());
    });

    test('an empty recording is never an answer, required or not, and nothing is sent to save', async () => {
      const { form, input } = await openVideo('VideoFixture');
      const updates = collect(form, 'TANGY_MEDIA_UPDATE');
      input.startRecording();
      input.handleDataAvailable = () => {};
      input.shadowRoot.querySelector('#record').click();
      await waitFor(() => message(input));
      assert.include(message(input), 'The recording failed. Please record again.');
      assert.isNotOk(input.value);
      assert.equal(updates.length, 0);
      assert.isTrue(input.shadowRoot.querySelector('#play').hasAttribute('disabled'));
      input.setAttribute('required', '');
      assert.isFalse(input.validate());
    });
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

  test('in a submitted form Record is off, and pressing it keeps the video and starts nothing', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const updates = collect(form, 'TANGY_MEDIA_UPDATE');
    input.value = 'blob:saved-video';
    input.disabled = true;
    const record = input.shadowRoot.querySelector('#record');
    assert.isTrue(record.hasAttribute('disabled'), 'Record looks usable');
    record.click();
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal(recorderOptions.length, 0, 'recordings started');
    assert.equal(input.value, 'blob:saved-video');
    assert.equal(chunks.length + updates.length, 0, 'media events');
  });

  test('a submitted form that opens before the camera answers keeps Record off, also after Play', async () => {
    let grant;
    navigator.mediaDevices.getUserMedia = () => new Promise((resolve) => { grant = resolve; });
    const form = fixture('VideoFixture');
    form.newResponse();
    form.querySelector('#item1').shadowRoot.querySelector('dom-if').render();
    const input = form.querySelector('[name=video1]');
    await waitFor(() => grant);
    input.disabled = true;
    grant(fakeCamera());
    await waitFor(() => input.currentStream);
    const record = input.shadowRoot.querySelector('#record');
    assert.isTrue(record.hasAttribute('disabled'), 'after the camera answers');
    input.shadowRoot.querySelector('#play').click();
    assert.isTrue(record.hasAttribute('disabled'), 'after Play');
  });

  test('a question that is enabled again can record', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    input.disabled = true;
    input.disabled = false;
    const record = input.shadowRoot.querySelector('#record');
    assert.isFalse(record.hasAttribute('disabled'));
    record.click();
    await waitFor(() => chunks.length >= 1);
    record.click();
    await waitFor(() => input.value);
  });

  test('a question disabled while it records can still be stopped, and Record is off after that', async () => {
    const { form, input } = await openVideo('VideoFixture');
    const chunks = collect(form, 'TANGY_MEDIA_CHUNK');
    const record = input.shadowRoot.querySelector('#record');
    record.click();
    await waitFor(() => chunks.length >= 1);
    input.disabled = true;
    assert.isFalse(record.hasAttribute('disabled'), 'Stop looks unusable');
    record.click();
    await waitFor(() => input.value);
    assert.isTrue(record.hasAttribute('disabled'), 'Record after the stop');
  });
});
