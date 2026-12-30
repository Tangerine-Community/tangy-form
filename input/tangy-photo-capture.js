import { PolymerElement, html } from '@polymer/polymer/polymer-element.js';
import { t } from '../util/t.js'
import '../style/tangy-common-styles.js'
import '../style/tangy-element-styles.js'
import '@polymer/iron-icon/iron-icon.js'
import '@polymer/paper-button/paper-button.js'
import { TangyInputBase } from '../tangy-input-base.js'
import '../util/html-element-props.js'

import ImageBlobReduce from 'image-blob-reduce'

    /**
     * `tangy-photo-capture`
     *
     *
     * @customElement
     * @polymer
     * @demo demo/index.html
     */
export class TangyPhotoCapture extends TangyInputBase {

  static get template () {
    return html`
    <style include="tangy-common-styles"></style>
    <style include="tangy-element-styles"></style>

    <style>
      video,img {
        width: 75%;
        border:5px solid red;
      }

      .hint-text{
        margin-top:6px;
        margin-left:4px;
      }

      #buttons {
        margin: 15px 0px;
      }

      paper-button {
        background-color: var(--accent-color, #CCC);
      }

      paper-button[disabled] {
        opacity: .2;
      }
      
      .saving {     
        filter: grayscale(100%);
        opacity: 0.4;
      }
      
      .saved {     
        filter: grayscale(0%);
        opacity: 1;
        border:5px solid green;
      }
      /* Centered text */
      .centered {
        position: absolute;
        top: 37.5%;
        left: 37.5%;
        transform: translate(-37.5%, -37.5%);
        font-size: xxx-large;
        color: red;
        display:none;
      }
    </style>
    <div class="flex-container m-y-25">
      <div id="qnum-number"></div>
      <div id="qnum-content">
        <label id="label"></label>
        <div id="imageDisplay">
<!--          <span style="margin: auto; font-size: 3em;"> <svg id="splash" style="width: 400px; margin:  9px 15px 0px 16px;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 83.41 83.43"></svg></span>-->
<!--          <div class="centered" id="placeholder"> <svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" preserveAspectRatio="xMidYMid meet" viewBox="-1.0000000000002274 -2.492537313432649 644.0000000000005 645.4925373134326" width="300" height="641.49"><defs><path d="M0 -1.49L640 -1.49L640 640L0 640L0 -1.49Z" id="h2j0HmwHkI"></path></defs><g><g><use xlink:href="#h2j0HmwHkI" opacity="1" fill="#abb3ab" fill-opacity="1"></use></g></g></svg></div>-->
          <video autoplay id="video"></video>
          <img src="[[value]]" style='display:none' id="photoCaptureImage"/>
          <div id="centeredText" class="centered">[[t.saving]]</div>
        </div
        <div id="buttons">
          <paper-button id="capture-button" on-click="capturePhoto"><iron-icon icon="camera-enhance"></iron-icon> [[t.capture]] </paper-button>
          <paper-button id="clear-button" on-click="clearPhoto" disabled><iron-icon icon="delete"></iron-icon> [[t.clear]] </paper-button>
        </div>
        <label class="hint-text"></label>
        <div id="capture-error"></div>
        <div id="error-text"></div>
        <div id="warn-text"></div>
        <div id="discrepancy-text"></div>
      </div>
    </div>
    `
  }

  static get is() {
    return 'tangy-photo-capture'
  }

  // Longest side in px and JPEG quality for each photo-size choice.
  static get PHOTO_PRESETS() {
    return {
      small: { maxSide: 640, quality: 0.7 },
      medium: { maxSide: 1280, quality: 0.8 },
      high: { maxSide: 1920, quality: 0.85 }
    }
  }

  static photoSettings(photoSize, maxSizeInKb, compression) {
    const preset = TangyPhotoCapture.PHOTO_PRESETS[photoSize]
    if (preset) return { ...preset }
    if (maxSizeInKb) return { maxSide: Number(maxSizeInKb), quality: parseFloat(compression) || 0.8 }
    return { ...TangyPhotoCapture.PHOTO_PRESETS.small }
  }

  photoSettings() {
    return TangyPhotoCapture.photoSettings(this.photoSize, this.maxSizeInKb, this.compression)
  }

  async reducePhoto(blob) {
    const { maxSide, quality } = this.photoSettings()
    const ImageReducer = new ImageBlobReduce()
    ImageReducer._create_blob = function (env) {
      return this.pica.toBlob(env.out_canvas, 'image/jpeg', quality)
        .then(function (out) {
          env.out_blob = out;
          return env;
        });
    };
    return ImageReducer.toBlob(blob, { max: maxSide })
  }

  static get properties() {
    return {
      name: {
        type: String,
        value: ''
      },
      // Misnamed: this is the photo's longest side in PIXELS, not kilobytes (image-blob-reduce `max`).
      // Kept for forms made before photo-size. No default: a question with no size gets the small preset.
      maxSizeInKb: {
        type: Number,
        reflectToAttribute: true
      },
      photoSize: {
        type: String,
        reflectToAttribute: true
      },
      compression: {
        type: String,
        value: '0.8',
        reflectToAttribute: true
      },
      label: {
        type: String,
        observer: 'reflect',
        value: ''
      },
      hintText: {
        type: String,
        observer: 'onHintTextChange',
        value: ''
      },
      errorText: {
        type: String,
        value: ''
      },
      private: {
        type: Boolean,
        value: false
      },
      disabled: {
        type: Boolean,
        value: false,
        observer: 'onDisabledChange',
        reflectToAttribute: true
      },
      hasWarning: {
        type: Boolean,
        value: false,
        observer: 'onWarnChange',
        reflectToAttribute: true
      },
      hasDiscrepancy: {
        type: Boolean,
        value: false,
        observer: 'onDiscrepancyChange',
        reflectToAttribute: true
      },
      hidden: {
        type: Boolean,
        value: false,
        reflectToAttribute: true
      },
      skipped: {
        type: Boolean,
        value: false,
        observer: 'onSkippedChange',
        reflectToAttribute: true
      },
      invalid: {
        type: Boolean,
        value: false,
        observer: 'onInvalidChange',
        reflectToAttribute: true
      },
      incomplete: {
        type: Boolean,
        value: true,
        reflectToAttribute: true
      },
      value: {
        type: String,
        value: '',
        observer: 'reflect'
      },
      warnText: {
        type: String,
        value: '',
        reflectToAttribute: true
      },
      discrepancyText: {
        type: String,
        value: '',
        reflectToAttribute: true
      },
      identifier: {
        type: Boolean,
        value: false,
        reflectToAttribute: true
      },
      front: {
        type: Boolean,
        value: false,
        reflectToAttribute: true
      },
     }
  }

  connectedCallback () {
    super.connectedCallback()
    this._onLangReady = this._onLangReady || (() => this._setLabels())
    document.body.addEventListener('lang-ready', this._onLangReady)
    this.shadowRoot.querySelector('#qnum-number').innerHTML = this.hasAttribute('question-number') 
      ? `<label>${this.getAttribute('question-number')}</label>`
      : ''
    let supportedConstraints = navigator.mediaDevices.getSupportedConstraints();
    let devices = navigator.mediaDevices.enumerateDevices().then(function(devices) {
      var arrayLength = devices.length;
    })
    this.constraints = {video: { facingMode: { exact: "environment" } }}
    this.currentStream = null;
  }

  disconnectedCallback() {
    document.body.removeEventListener('lang-ready', this._onLangReady)
    this.stopMediaTracks(this.currentStream)
  }
  // Button labels; t-select fires 'lang-ready' on <body> after a language switch.
  _setLabels() {
    this.t = {
      capture: t('capture'),
      accept: t('accept'),
      clear: t('clear'),
      saving: t('Saving...')
    }
  }

  ready() {
    super.ready();
    this._setLabels()
    this.shadowRoot.querySelector('#label').innerHTML = this.label
    this._openCamera()
    if (this.value) {
      this.shadowRoot.querySelector('video').style.display = 'none'
      this.shadowRoot.querySelector('#photoCaptureImage').style.display = 'block'
      // this.enableButtons(["#accept-button","#clear-button"])
      this.enableButtons(["#clear-button"])
      this.disableButtons(["#capture-button"])
    }
  }

  reflect() {
    if (this.shadowRoot.querySelector('#photoCaptureImage') && (this.shadowRoot.querySelector('#photoCaptureImage').src === '')) return
    this.shadowRoot.querySelector('video').style.display = 'none'
    this.shadowRoot.querySelector('#photoCaptureImage').style.display = 'block'
    }

  onHintTextChange(value) {
    this.shadowRoot.querySelector('.hint-text').innerHTML = value
  }

  onInvalidChange(value) {
    this.shadowRoot.querySelector('#error-text').innerHTML = this.invalid && !this._capturing
      ? `<iron-icon icon="error"></iron-icon> <div> ${ this.hasAttribute('error-text') ? this.getAttribute('error-text') : ''} </div>`
      : ''
  }

  /** False, with a message, while a photo is still being taken and saved. */
  _photoIsSaved() {
    if (this._capturing) this._showCaptureError(t('Saving...'))
    return !this._capturing
  }

  validate_back() {
    return this._photoIsSaved()
  }

  validate() {
    if (!this._photoIsSaved()) return false
    if (this.hasAttribute('required') && !this.value) {
      this.invalid = true
      return false
    } else {
      this.invalid = false
      return true
    }
  }

  disableButtons(ids) {
    ids.forEach( (id) =>
      this.shadowRoot.querySelector(id).setAttribute('disabled', '')
    )
  }

  /** Turns buttons on; they stay off while the question is disabled, as in a submitted form. */
  enableButtons(ids) {
    if (this.disabled) return
    ids.forEach( (id) =>
      this.shadowRoot.querySelector(id).removeAttribute('disabled')
    )
  }
  
  onDisabledChange(disabled, wasDisabled) {
    if (disabled) this.disableButtons(["#capture-button", "#clear-button"])
    else if (wasDisabled) this.enableButtons([this.value ? "#clear-button" : "#capture-button"])
  }

  // Opens the camera for the preview. With no back camera (a laptop), any camera will do.
  _openCamera() {
    const getStream = (constraints) => navigator.mediaDevices.getUserMedia(constraints)
    return getStream(this.getConstraints())
      .catch(error => {
        if (error && error.constraint === 'facingMode') return getStream({video: true})
        throw error
      })
      .then(mediaStream => {
        this.currentStream = mediaStream
        this.shadowRoot.querySelector('video').srcObject = mediaStream
        this.imageCapture = undefined
        if ('ImageCapture' in window) {
          try { this.imageCapture = new ImageCapture(mediaStream.getVideoTracks()[0]) } catch (e) { console.warn(e) }
        }
        this._showCaptureError('')
      })
      .catch(error => {
        console.warn(error)
        this._showCaptureError(t('Camera not available'))
        this.disableButtons(["#capture-button"])
      })
  }

  _showCaptureError(message) {
    this.shadowRoot.querySelector('#capture-error').textContent = message
  }

  // A full still photo where the camera can take one; otherwise (some laptop webcams reject
  // takePhoto, and Firefox/Safari have no ImageCapture) the current frame of the preview.
  async _grabPhoto() {
    if (this.imageCapture) {
      try {
        let timer
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('The camera did not answer in time.')), this.photoTimeout || 10000)
        })
        const photo = this.imageCapture.getPhotoCapabilities().then(({ imageWidth, imageHeight }) =>
          this.imageCapture.takePhoto({ imageWidth: imageWidth.max, imageHeight: imageHeight.max }))
        return await Promise.race([photo, timeout]).finally(() => clearTimeout(timer))
      } catch (e) {
        console.warn('takePhoto failed, using a frame of the preview', e)
      }
    }
    const video = this.shadowRoot.querySelector('video')
    if (!video.videoWidth) throw new Error('The camera has no picture yet.')
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    if (!blob) throw new Error('The preview frame could not be saved.')
    return blob
  }

  async capturePhoto() {
    if (this.disabled) return
    this.disableButtons(["#capture-button"])
    this._showCaptureError('')
    this._capturing = true
    try {
      await this._capture()
      this._showCaptureError('')
    } catch (e) {
      console.warn(e)
      // acceptPhoto sets value before it can fail; never keep a half-saved photo.
      this.value = ''
      this.blob = null
      this.disableButtons(["#clear-button"])
      this.$.photoCaptureImage.classList.remove('saving', 'saved')
      this.$.photoCaptureImage.removeAttribute('src')
      this.shadowRoot.querySelector('#photoCaptureImage').style.display = 'none'
      this.shadowRoot.querySelector('#centeredText').style.display = 'none'
      this.shadowRoot.querySelector('video').style.display = 'block'
      this._showCaptureError(t('Could not take the photo. Please try again.'))
    } finally {
      this._capturing = false
      this.invalid = false
      if (!this.value) this.enableButtons(["#capture-button"])
    }
  }

  async _capture() {
    this.blob = await this._grabPhoto()
    this.shadowRoot.querySelector('video').style.display = 'none'
    // this.shadowRoot.querySelector('#placeholder').style.display = 'block'
    this.shadowRoot.querySelector('#photoCaptureImage').style.display = 'block'
    this.$.photoCaptureImage.classList.add('saving');
    this.shadowRoot.querySelector('#centeredText').style.display = 'block'
    // Lay in the placeholder image while processing
    this.$.photoCaptureImage.src = URL.createObjectURL(this.blob);
    // this.$.photoCaptureImage.src = placeholder
    this.$.photoCaptureImage.onload = () => { URL.revokeObjectURL(this.src); }

    this.blob = await this.reducePhoto(this.blob)
    this.$.photoCaptureImage.src = URL.createObjectURL(this.blob);
    this.$.photoCaptureImage.onload = () => { URL.revokeObjectURL(this.src); }
    this.shadowRoot.querySelector('video').style.display = 'none'
    this.shadowRoot.querySelector('#photoCaptureImage').style.display = 'block'
    this.shadowRoot.querySelector('#centeredText').style.display = 'none'
    this.$.photoCaptureImage.classList.add('saved');
    this.enableButtons(["#clear-button"])
    await this.acceptPhoto()
  }

  clearPhoto() {
    if (this.disabled) return
    this.value = null;
    this.$.photoCaptureImage.src = ''
    this.enableButtons(["#capture-button"])
    this.disableButtons(["#clear-button"])
    this.shadowRoot.querySelector('video').style.display = 'block'
    this.shadowRoot.querySelector('#photoCaptureImage').style.display = 'none'
  }

  async acceptPhoto() {
    // If the application cancels the event, save to the local db.
    this.value = this.$.photoCaptureImage.src
    this._recordResponseTime()
    const saveToFileSystemCancelled = !this.dispatchEvent(new CustomEvent('TANGY_MEDIA_UPDATE', {bubbles: true, detail: {value: this}, cancelable: true}))
    if (saveToFileSystemCancelled) {
      // Convert blob to base64 string
      const arrayBuffer = await this.blob.arrayBuffer()
      // convert arrayBuffer to a base64String
      const base64String = window.btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      // turn it into a data:image
      const nudata = 'data:image/jpeg;base64,' + base64String
      this.value = nudata
      console.log("Image data prepared to save to database.")
    } else {
      console.log("Image url saved to database; image file should be saved to file system.")
    }
    this.disableButtons(["#capture-button"])
  }

  getConstraints() {
    if (this.front) {
      return {video: { facingMode: { exact: "user" } }}
    } else {
      return {video: { facingMode: { exact: "environment" } }}
    }
  }

  stopMediaTracks(stream) {
    if (!stream) return
    stream.getTracks().forEach(track => {
      // stream.removeTrack(track)
      track.stop();
    })
  }

  toggleCamera() {
    if (this.front) {
      this.front = false
    } else {
      this.front = true
    }
    this.stopMediaTracks(this.currentStream)
    return this._openCamera()
  }

  onDiscrepancyChange(value) {
    this.shadowRoot.querySelector('#discrepancy-text').innerHTML = this.hasDiscrepancy
      ? `<iron-icon icon="flag"></iron-icon> <div> ${ this.hasAttribute('discrepancy-text') ? this.getAttribute('discrepancy-text') : ''} </div>`
      : ''
  }

  onWarnChange(value) {
    this.shadowRoot.querySelector('#warn-text').innerHTML = this.hasWarning
      ? `<iron-icon icon="warning"></iron-icon> <div> ${ this.hasAttribute('warn-text') ? this.getAttribute('warn-text') : ''} </div>`
      : ''
  }

  onSkippedChange(newValue, oldValue) {
    if (newValue === true) {
      this.value = this.constructor.properties.value.value
    }
  }

}
window.customElements.define(TangyPhotoCapture.is, TangyPhotoCapture)
