import { PolymerElement, html } from "@polymer/polymer/polymer-element.js";
import { t } from "../util/t.js";
import "../style/tangy-common-styles.js";
import "../style/tangy-element-styles.js";
import '@polymer/iron-icons/iron-icons.js';
import '@polymer/iron-icons/av-icons.js';
import '@polymer/iron-icons/editor-icons.js';
import '@polymer/iron-icon/iron-icon.js';
import "@polymer/paper-button/paper-button.js";
import { TangyInputBase } from "../tangy-input-base.js";
import AudioMotionAnalyzer from 'audiomotion-analyzer';
import { recordingTier, DEFAULT_MAX_SECONDS, BACKGROUND_MAX_SECONDS } from '../util/recording-tiers.js';
import { showRecordingBadge, hideRecordingBadge } from '../util/recording-badge.js';

/**
 * Records Opus audio (audio/webm), sending each piece as TANGY_MEDIA_CHUNK and the file as TANGY_MEDIA_UPDATE.
 * `max-duration` sets the limit and quality tier. `background` starts when its section first opens,
 * runs across sections, and stops at the next background input, on submit or close, or at the limit.
 */
export class TangyAudioRecording extends TangyInputBase {
  static get template() {
    return html`
      <style include="tangy-common-styles"></style>
      <style include="tangy-element-styles"></style>
      <style>
         .hint-text {
           margin-top: 6px;
           margin-left: 4px;
         }
         #buttons {
           margin: 15px 0px;
         }
         #recording-time{
             align: right;
             font-size: 12px;
             font-style bold;
         }
        :host([show-button]) paper-button {
            display:block;
        }
        paper-button[disabled] {
          opacity: 0.2;
        }
        paper-button#startRecording {
            width: 100%;
        }
        paper-button {
           background-color: var(--accent-color, #ccc);
        }
        audio#audioPlayback {
           display: none;
        }
        .audio-row {
          display: flex;
          align-items: center;
          gap: 4px; /* Optional: adds space between analyzer and button */
        }
        #background-indicator {
          align-items: center;
          gap: 6px;
          font-size: 14px;
        }
        #background-indicator .dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background-color: #EF4B28;
        }
      </style>
      <div id="qnum-number"></div>
      <div id="qnum-content">
        <label id="label"></label>
        <label id="hintText" class="hint-text"></label>
        <div>
          <paper-button id="startRecording" on-click="startRecording"
            disabled="[[isRecording]]"
            ><iron-icon icon="settings-voice"></iron-icon> [[t.record]]
          </paper-button>
        <div class="audio-row">
          <paper-button id="stopRecording" on-click="stopRecording"
            ><iron-icon icon="av:stop"></iron-icon>
          </paper-button>
          <paper-button id="playRecording"
              on-click="playRecording"
              disabled="[[!value]]"
              ><iron-icon icon="av:play-arrow"></iron-icon>
          </paper-button>
          <paper-button id="pausePlayback" on-click="pausePlayback"
            ><iron-icon icon="av:pause"></iron-icon>
          </paper-button>
          <paper-button
            id="deleteRecording"
            on-click="deleteRecording"
            disabled="[[!value]]"
            ><iron-icon icon="delete"></iron-icon>
          </paper-button>
          <span id="audio-motion-container"></span>
          <span id="background-indicator"><span class="dot"></span> [[t.recording]]</span>
          <span id="recording-time">[[recordingTime]]</span>
        </div>
         <!-- this element is hidden, and used for playback only -->
        <audio id="audioPlayback"></audio>
        <div id="error-text"></div>
        <div id="warn-text"></div>
        <div id="discrepancy-text"></div>
      </div>
    `;
  }
  static get stateProps() { return ['recordingPart', 'recordedSeconds', 'durationSeconds', 'recordingTime'] }

  static get is() {
    return 'tangy-audio-recording'
  }
  static get properties() {
    return {
      name: {
        type: String,
        value: "",
      },
      hintText: {
        type: String,
        value: "",
        reflectToAttribute: true,
      },
      label: {
        type: String,
        observer: "reflect",
        value: "",
      },
      errorText: {
        type: String,
        value: "",
      },
      private: {
        type: Boolean,
        value: false,
      },
      disabled: {
        type: Boolean,
        value: false,
        observer: "onDisabledChange",
        reflectToAttribute: true,
      },
      hidden: {
        type: Boolean,
        value: false,
        reflectToAttribute: true,
      },
      skipped: {
        type: Boolean,
        value: false,
        observer: "onSkippedChange",
        reflectToAttribute: true,
      },
      invalid: {
        type: Boolean,
        value: false,
        observer: "onInvalidChange",
        reflectToAttribute: true,
      },
      incomplete: {
        type: Boolean,
        value: true,
        reflectToAttribute: true,
      },
      value: {
        type: String,
        value: "",
        observer: "_valueChanged",
        reflectToAttribute: true
      },
      identifier: {
        type: Boolean,
        value: false,
        reflectToAttribute: true,
      },
      audioBlob: {
        type: Object,
        value: null,
      },
      isRecording: {
        type: Boolean,
        value: false,
        observer: '_isRecordingChanged',
      },
      isPlaying: {
        type: Boolean,
        value: false,
      },
      recordingTime: {
        type: String,
        value: "00:00",
        observer: "reflect",
        reflectToAttribute: true
      },
      dataType: {
        type: String,
        value: 'audio/webm',
        reflectToAttribute: true
      },
      durationSeconds: {
        type: Number,
        value: 0
      },
      minDuration: {
        type: Number,
        value: 0,
        reflectToAttribute: true
      },
      background: {
        type: Boolean,
        value: false,
        reflectToAttribute: true
      },
      maxDuration: {
        type: Number,
        value: 0,
        reflectToAttribute: true
      },
      // Background only: the last part recorded, and the seconds recorded in all parts.
      // Not `part`: that name is the browser's own Element.part, which IndexedDB cannot save.
      recordingPart: {
        type: Number,
        value: 0
      },
      recordedSeconds: {
        type: Number,
        value: 0
      },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    this._onLangReady = this._onLangReady || (() => this._setLabels())
    document.body.addEventListener('lang-ready', this._onLangReady)
    this.shadowRoot.querySelector("#qnum-number").innerHTML = this.hasAttribute(
      "question-number"
    )
      ? `<label>${this.getAttribute("question-number")}</label>`
      : "";

    this._form = this.closest('tangy-form');

    // initial state of hiding/showing elements -- only show the record button
    this._show({ startRecording: !this.background });
    // Background recording belongs to a form: it needs the form to know when to stop. An input the
    // section already removed again (its first render) must not start one.
    if (this.background && this.isConnected && this._form) this._joinOrStartBackground();
  }

  disconnectedCallback() {
    document.body.removeEventListener('lang-ready', this._onLangReady)
    clearInterval(this.recordingInterval);
    // A background recording belongs to the form and keeps running; a normal one stops,
    // and its recording still reaches the form (see _emit).
    if (!this.background && this.isRecording) this.stopRecording();
    if (this.$.audioPlayback) {
      this.$.audioPlayback.pause();
    }
    this._disconnectMic();
    if (this.audioMotion) {
      this.audioMotion.volume = 1;
      this.audioMotion.destroy();
      this.audioMotion = null;
    }
    super.disconnectedCallback();
  }
  // Button labels; t-select fires 'lang-ready' on <body> after a language switch.
  _setLabels() {
    this.t = {
      record: t("record"),
      stop: t("stop"),
      play: t("play"),
      delete: t("delete"),
      recording: t("Recording")
    };
  }

  ready() {
    super.ready()
    this._setLabels()

    this.shadowRoot.querySelector("#hintText").innerHTML = this.hintText;
    this.shadowRoot.querySelector("#label").innerHTML = this.label;

    // A background recording has no player or level meter, so it needs no audio context.
    if (!this.background) this._initAudioMotion();
    this._valueChanged(this.value);
  }

  _initAudioMotion() {
    const container = this.shadowRoot.getElementById('audio-motion-container');
    this.audioMotion = new AudioMotionAnalyzer(container, {
      mode: 10,
      overlay: true,
      showBgColor: false,
      bgAlpha: 0,
      useCanvas: true,
      showScaleX: false,
      showScaleY: false,
      fftSize: 2048,
      maxFPS: 30,
      lineWidth: 2,
      fillAlpha: 0,
      reflexRatio: 0,
      lumiBars: false,
      showPeaks: false,
      minDecibels: -85,
      maxDecibels: -25,
      smoothing: 0.6
    });

    this.audioMotion.registerGradient('simpleOrange', { colorStops: [{ color: 'orangered' }] });
    this.audioMotion.gradient = 'simpleOrange';

    this.audioPlaybackSource = this.audioMotion.audioCtx.createMediaElementSource(this.$.audioPlayback);
    this.audioMotion.connectInput(this.audioPlaybackSource);
  }

  // Shows the listed controls (by id) and hides the rest.
  _show(visible) {
    const ids = ['startRecording', 'stopRecording', 'playRecording', 'pausePlayback',
      'deleteRecording', 'recording-time', 'audio-motion-container', 'background-indicator'];
    ids.forEach(id => {
      this.shadowRoot.querySelector(`#${id}`).style.display = visible[id] ? "inline-flex" : "none";
    });
  }

  // The playback element loads the answer, except the empty one set while a part records:
  // an empty blob fails in the console with net::ERR_REQUEST_RANGE_NOT_SATISFIABLE.
  _valueChanged(value) {
    if (!this.$ || !this.$.audioPlayback) return;
    if (value && value !== this._emptyAnswer) {
      this.$.audioPlayback.setAttribute('src', value);
    } else {
      this.$.audioPlayback.removeAttribute('src');
    }
    this.reflect();
  }

  reflect() {
    if (this.background) return;
    if (!this.$.audioPlayback || this.$.audioPlayback.src == '') return;

    this.value = this.$.audioPlayback.src
    if (this.value && this.value !== '') {
      if (this.isRecording) {
        this._show({ stopRecording: true, 'recording-time': true, 'audio-motion-container': true });
      } else if (this.isPlaying) {
        this._show({ pausePlayback: true, deleteRecording: true, 'recording-time': true, 'audio-motion-container': true });
      } else {
        this._show({ playRecording: true, deleteRecording: true, 'recording-time': true, 'audio-motion-container': true });
      }
    }
  }

  onInvalidChange(value) {
    if (this.shadowRoot.querySelector('#error-text')) {
      this.shadowRoot.querySelector('#error-text').innerHTML = this.invalid
        ? `<iron-icon icon="error"></iron-icon>
           <div> ${ this.hasAttribute('error-text') ? this.getAttribute('error-text') : this.errorText } </div>`
        : ''
    }
  }

  onSkippedChange(newValue, oldValue) {
    if (newValue === true) {
      this.value = this.constructor.properties.value.value
    }
  }

  validate() {
    // A background recording runs while the assessor moves through the form.
    if (this.background) {
      this.errorText = "";
      this.invalid = false;
      return true;
    }
    if (this.isRecording) {
      // do this before setting invalid to true
      this.errorText = t("Stop the recording before continuing");
      this.invalid = true;
      return false;
    }
    if (this.hasAttribute('required') && !this.value) {
      // do this before setting invalid to true
      this.errorText = t("Recording is required");
      this.invalid = true
      return false
    }
    if (this.value && this.durationSeconds < this.minDuration) {
      this.errorText = `${t("Recording must be at least")} ${this.minDuration} ${t("seconds long")}`;
      this.invalid = true;
      return false;
    }
    this.errorText = "";
    this.invalid = false
    return true

  }

  onDisabledChange() {
    ['startRecording', 'stopRecording', 'playRecording', 'pausePlayback', 'deleteRecording'].forEach(id => {
      const button = this.shadowRoot.querySelector(`#${id}`);
      if (this.disabled) button.setAttribute("disabled", "disabled");
      else button.removeAttribute("disabled");
    });
  }

  validate_back() {
    if (this.isRecording && !this.background) {
      this.errorText =  t("Stop the recording before continuing"); // do this before setting invalid to true
      this.invalid = true;
      return false;
    }
    return true;
  }

  // Sends a media event. It bubbles to the tangy-form; once the input has left the page
  // (section closed, form exited) it is sent on the form itself so the app still gets it.
  _emit(type, detail) {
    const event = new CustomEvent(type, { bubbles: true, composed: true, detail: { value: this, ...detail } });
    if (this.isConnected || !this._form) this.dispatchEvent(event);
    else this._form.dispatchEvent(event);
  }

  async startRecording() {
    if (this._sessionRunning()) return;
    this.audioBlob = null;
    this.audioChunks = [];
    const background = this.background;
    const registry = background && this._form ? (this._form._tangyAudioSessions = this._form._tangyAudioSessions || {}) : null;
    // Reserve the slot before the microphone prompt so a second connect joins instead of starting again.
    const session = { owner: this, chunks: [], index: 0, finished: false, cancelled: false };
    if (registry) {
      // Read now: the section can close before the microphone opens.
      session.itemId = this._itemId || (this.closest('tangy-form-item') || {}).id;
      Object.keys(registry).forEach(name => {
        if (name !== this.name && !registry[name].finished) this._stopSession(registry[name]);
      });
      registry[this.name] = session;
      this._listenForFormEnd(session);
    }
    this._session = session;
    this.isRecording = true;

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      console.error("Error accessing microphone", error);
      session.finished = true;
      session.owner._recordingFailed(t("Unable to access the microphone"));
      return;
    }
    await this._firstSound(stream);
    if (session.cancelled) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    // Read after the microphone prompt: a resumed form restores recordingPart and recordedSeconds by then.
    const maxSeconds = Math.min(Number(this.maxDuration) || (background ? BACKGROUND_MAX_SECONDS : DEFAULT_MAX_SECONDS), BACKGROUND_MAX_SECONDS);
    const previousSeconds = background ? (Number(this.recordedSeconds) || 0) : 0;
    session.previousSeconds = previousSeconds;
    const remainingSeconds = maxSeconds - previousSeconds;
    if (remainingSeconds <= 0) {
      stream.getTracks().forEach(track => track.stop());
      session.finished = true;
      this.isRecording = false;
      this._show({ 'recording-time': true });
      return;
    }
    if (background) {
      session.part = (Number(this.recordingPart) || 0) + 1;
      this.recordingPart = session.part;
      // An answer from the start: the response is saved complete before the last part stops, and
      // exports link a file only for an answered input. The finished part replaces it.
      if (!this.value) {
        this._emptyAnswer = this._ownObjectUrl(new Blob([], { type: 'audio/webm' }));
        this.value = this._emptyAnswer;
      }
      this._saveToForm(session);
    }

    const recorder = new MediaRecorder(stream, {
      audioBitsPerSecond: recordingTier(maxSeconds).audioBitsPerSecond
    });
    session.stream = stream;
    session.recorder = recorder;
    this.mediaRecorder = recorder;
    this.mediaStream = stream;
    recorder.ondataavailable = (e) => {
      if (!e.data || e.data.size === 0) return;
      session.chunks.push(e.data);
      if (background) {
        session.owner.recordedSeconds = previousSeconds + (Date.now() - session.startTime) / 1000;
        session.owner._saveToForm(session);
      }
      session.owner._emit("TANGY_MEDIA_CHUNK", { index: session.index++, data: e.data, ...(background ? { part: session.part } : {}) });
    };
    recorder.onstop = () => {
      clearTimeout(session.maxTimer);
      stream.getTracks().forEach(track => track.stop());
      session.finished = true;
      if (background) hideRecordingBadge(session);
      if (session.removeFormListeners) session.removeFormListeners();
      session.owner._finishRecording(session);
    };
    recorder.start(TangyAudioRecording.TIMESLICE_MS);
    session.startTime = Date.now();
    this.startTime = session.startTime;
    session.maxTimer = setTimeout(() => {
      if (background) this._stopSession(session);
      else session.owner.stopRecording();
    }, remainingSeconds * 1000);

    if (background) {
      showRecordingBadge(session);
      this._showBackground(session);
      return;
    }

    this._show({ stopRecording: true, 'audio-motion-container': true, 'recording-time': true });
    if (this.audioMotion) {
      // create stream using audioMotion audio context
      this.micStream = this.audioMotion.audioCtx.createMediaStreamSource(stream);
      // connect microphone stream to analyzer
      this.audioMotion.connectInput(this.micStream);
      // mute output to prevent feedback loops from the speakers
      this.audioMotion.volume = 0;
    }
    this._startClock(session);
  }

  /**
   * Resolves when the microphone delivers its first sound, or after FIRST_SOUND_LIMIT_MS.
   * A recorder started earlier writes a wrong length into the file on some phones.
   * @param {MediaStream} stream the open microphone
   */
  async _firstSound(stream) {
    const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    if (!window.MediaStreamTrackProcessor) return wait(50);
    const track = stream.getAudioTracks()[0].clone();
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const read = async () => {
      for (let i = 0; i < 2; i++) {
        const { value } = await reader.read();
        if (value) value.close();
      }
    };
    await Promise.race([read().catch(() => {}), wait(TangyAudioRecording.FIRST_SOUND_LIMIT_MS)]);
    reader.cancel().catch(() => {});
    track.stop();
  }

  stopRecording() {
    const session = this._session;
    this.isRecording = false;
    clearInterval(this.recordingInterval);
    if (session) this._stopSession(session);
    this._show({ playRecording: true, deleteRecording: true, 'recording-time': true, 'audio-motion-container': true });
  }

  _stopSession(session) {
    clearTimeout(session.maxTimer);
    if (!session.recorder) {
      // Still waiting for the microphone: drop the recording when it arrives.
      session.cancelled = true;
      session.finished = true;
      return;
    }
    if (session.recorder.state !== "inactive") session.recorder.stop();
  }

  _finishRecording(session) {
    this.isRecording = false;
    clearInterval(this.recordingInterval);
    this._disconnectMic();
    const blob = new Blob(session.chunks, { type: 'audio/webm' });
    this.audioChunks = session.chunks;
    if (blob.size === 0) {
      this._recordingFailed(t("The recording failed. Please record again."));
      return;
    }
    this.durationSeconds = Math.floor((Date.now() - session.startTime) / 1000);
    if (session.part) this.recordedSeconds = session.previousSeconds + (Date.now() - session.startTime) / 1000;
    this.audioBlob = blob;
    this.value = this._ownObjectUrl(blob);
    this._recordResponseTime();
    this._emit("TANGY_MEDIA_UPDATE", session.part ? { part: session.part } : {});
    if (session.part) this._saveToForm(session);
    if (this.background) {
      this._show({ 'recording-time': true });
      return;
    }
    this.validate();
  }

  _recordingFailed(message) {
    this.isRecording = false;
    clearInterval(this.recordingInterval);
    this.errorText = message;
    this.invalid = true;
    this._show({ startRecording: !this.background });
  }

  _disconnectMic() {
    if (this.micStream) {
      if (this.audioMotion) {
        this.audioMotion.disconnectInput(this.micStream);
        this.audioMotion.volume = 1;
      }
      this.micStream.disconnect();
      this.micStream = null;
    }
  }

  _startClock(session) {
    clearInterval(this.recordingInterval);
    const tick = () => {
      const elapsedTime = Date.now() - session.startTime;
      const minutes = Math.floor(elapsedTime / 60000);
      const seconds = Math.floor((elapsedTime % 60000) / 1000);
      this.recordingTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
      this.durationSeconds = Math.floor(elapsedTime / 1000);
    };
    tick();
    this.recordingInterval = setInterval(tick, 1000);
  }

  // Writes this input's props into the form response (its section may not be on the page), so a
  // resume reads the right part and seconds. The form saves on every change.
  _saveToForm(session) {
    const form = this._form;
    if (!form || !form.store || !session.itemId) return;
    form.store.dispatch({ type: 'INPUT_PROPS_SAVE', itemId: session.itemId, input: this.getProps() });
  }

  // On form open: starts each background input whose section is not on the page, through a hidden
  // copy that reads its saved part and seconds. The section's own input joins it when shown.
  static startForForm(form) {
    if (!form.isConnected || !form.store) return;
    const state = form.store.getState();
    if (!state || state.complete) return;
    const registry = form._tangyAudioSessions || {};
    const latest = TangyAudioRecording._startedNames(form).pop();
    let host = null;
    form.querySelectorAll('tangy-form-item').forEach(item => {
      const holder = document.createElement('template');
      holder.innerHTML = item.template || '';
      holder.content.querySelectorAll('tangy-audio-recording[background]').forEach(source => {
        const name = source.getAttribute('name');
        if (!name || registry[name] || name !== latest) return;
        const savedItem = state.items.find(i => i.id === item.id);
        const saved = ((savedItem && savedItem.inputs) || []).find(i => i.name === name);
        if (!host) {
          host = form.querySelector(':scope > .tangy-background-inputs') || document.createElement('div');
          host.className = 'tangy-background-inputs';
          host.hidden = true;
          form.appendChild(host);
        }
        const input = document.createElement('tangy-audio-recording');
        [...source.attributes].forEach(attr => input.setAttribute(attr.name, attr.value));
        if (saved) {
          const { tagName, ...props } = saved;
          input.setProps(props);
        }
        input._itemId = item.id;
        host.appendChild(input);
      });
    });
  }

  /**
   * Names of the background inputs the response says have recorded, in section order.
   * @param {HTMLElement} form the tangy-form
   * @returns {string[]}
   */
  static _startedNames(form) {
    const state = form && form.store && form.store.getState();
    const names = [];
    ((state && state.items) || []).forEach(item => (item.inputs || []).forEach(input => {
      if (input.tagName === 'TANGY-AUDIO-RECORDING' && Number(input.recordingPart) > 0) names.push(input.name);
    }));
    return names;
  }

  _joinOrStartBackground() {
    const registry = this._form && this._form._tangyAudioSessions;
    const session = registry && registry[this.name];
    const state = this._form && this._form.store && this._form.store.getState();
    if (!session && state && state.complete) return;
    if (!session) {
      const started = TangyAudioRecording._startedNames(this._form);
      if (started.includes(this.name) && started[started.length - 1] !== this.name) {
        this._show({ 'recording-time': true });
        return;
      }
      this.startRecording();
      return;
    }
    // The section was shown again: show the running recording instead of starting another.
    session.owner = this;
    this._session = session;
    this.isRecording = !session.finished;
    if (session.finished) this._show({ 'recording-time': true });
    else if (session.startTime) this._showBackground(session);
  }

  _showBackground(session) {
    this._show({ 'background-indicator': true, 'recording-time': true });
    this._startClock(session);
  }

  // A background recording stops when the form is submitted or closed.
  _listenForFormEnd(session) {
    const form = this._form;
    if (!form) return;
    const stop = () => {
      if (session.recorder && session.recorder.state !== "inactive") {
        session.owner.recordedSeconds = session.previousSeconds + (Date.now() - session.startTime) / 1000;
        session.owner._saveToForm(session);
      }
      this._stopSession(session);
    };
    form.addEventListener('tangy-form-complete', stop);
    form.addEventListener('TANGY_FORM_DISCONNECTED', stop);
    session.removeFormListeners = () => {
      form.removeEventListener('tangy-form-complete', stop);
      form.removeEventListener('TANGY_FORM_DISCONNECTED', stop);
    };
  }

  // Plays the answer. When its address does not open, as after an app restart, asks the app for the file.
  async playRecording() {
    if (this.isRecording || this.isPlaying) return;
    if (!this.value) {
      console.warn("No audio recording available to play.");
      return;
    }
    const player = this.$.audioPlayback;
    const attempt = this._playAttempt = {};
    const current = () => this.isConnected && this.isPlaying && this._playAttempt === attempt;
    this._showWarning("");
    this._show({ pausePlayback: true, deleteRecording: true, 'recording-time': true, 'audio-motion-container': true });
    this.isPlaying = true;
    player.onended = () => this._playbackStopped();
    try {
      await player.play();
      return;
    } catch (error) {
      if (!current()) return;
    }
    try {
      const blob = await this._requestRecording();
      if (!current()) return;
      if (blob) {
        this.value = this._ownObjectUrl(blob);
        await player.play();
        return;
      }
    } catch (error) {
      console.error("Error playing the recording", error);
    }
    if (!current()) return;
    this._playbackStopped();
    this._showWarning(t("The recording cannot be played on this device."));
  }

  _playbackStopped() {
    this.isPlaying = false;
    this._show({ playRecording: true, deleteRecording: true, 'recording-time': true, 'audio-motion-container': true });
  }

  /**
   * Asks the app for the saved file with a TANGY_MEDIA_REQUEST event ({value: input, provide(blobOrPromise)}).
   * @returns {Promise<Blob>|Blob|null} what the app provided, or null when it did not answer
   */
  _requestRecording() {
    let provided = null;
    this._emit("TANGY_MEDIA_REQUEST", { provide: (blob) => { provided = blob; } });
    return provided;
  }

  _showWarning(message) {
    this.shadowRoot.querySelector('#warn-text').innerHTML = message
      ? `<iron-icon icon="warning"></iron-icon> <div> ${message} </div>`
      : '';
  }

  pausePlayback() {
    if (this.isRecording || !this.isPlaying) return;
    if (this.$.audioPlayback) {
      this.$.audioPlayback.pause();
      this._playbackStopped();
    }
  }

  // A restored isRecording with no live session counts as stopped: nothing is recording.
  _isRecordingChanged(isRecording) {
    if (isRecording && !this._sessionRunning()) this.isRecording = false;
  }

  // A live session, not isRecording: a response saved mid-recording restores isRecording true.
  _sessionRunning() {
    const live = this._session;
    return !!(live && !live.finished && !live.cancelled);
  }

  /**
   * Makes a blob URL for this input and releases the one it made before.
   * @param {Blob|null} blob the new recording, or null to only release
   * @returns {string} the new URL, or '' for null
   */
  _ownObjectUrl(blob) {
    if (this._objectUrl) URL.revokeObjectURL(this._objectUrl);
    this._objectUrl = blob ? URL.createObjectURL(blob) : null;
    return this._objectUrl || "";
  }

  deleteRecording() {
    if (this._sessionRunning()) return;
    this._ownObjectUrl(null);
    this.isPlaying = false;
    this._showWarning("");
    this.audioBlob = null;
    this.audioChunks = [];
    this.recordingTime = "00:00";
    this.durationSeconds = 0;

    this.$.audioPlayback.pause();
    this.$.audioPlayback.removeAttribute("src");
    this.value = "";

    this._show({ startRecording: true });
  }
}

// Opus is sent in pieces every 5 s so a crash loses at most the last piece.
TangyAudioRecording.TIMESLICE_MS = 5000;
TangyAudioRecording.FIRST_SOUND_LIMIT_MS = 1000;

window.customElements.define(TangyAudioRecording.is, TangyAudioRecording);
document.addEventListener('TANGY_FORM_OPENED', (event) => TangyAudioRecording.startForForm(event.target), true);
