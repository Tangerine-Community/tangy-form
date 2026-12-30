// Ported from test/tangy-photo-capture_test.html (web-component-tester) by scratchpad/port-wct-tests.js.
// Assertions are the originals, unchanged. Only the fixture plumbing is new.
import { fixture, registerFixture, installFixtureTeardown, assert } from './karma-fixture.js';

registerFixture('TangyPhotoCaptureFixture', `
<tangy-photo-capture 
          name="test_image" 
          label="
            <t-lang en>English label</t-lang>
            <t-lang fr>French label</t-lang>
          "
          error-text="
            <t-lang en>English error-text</t-lang>
            <t-lang fr>French error-text</t-lang>
          "
          hint-text="
            <t-lang en>English hint-text</t-lang>
            <t-lang fr>French hint-text</t-lang>
          "
          question-number="1."
          allow-blank
          required
        ></tangy-photo-capture>
`);

import '../input/tangy-photo-capture.js'
import '../tangy-form-item.js'
      suite('tangy-photo-capture', () => {
    installFixtureTeardown();

        [
          "#image", 
          "#accept-button", 
          "#clear-button", 
          "#capture-button"
        ].forEach( elementId => {
          test(`Should load ${elementId}`, function() {
            const element = fixture('TangyPhotoCaptureFixture');
            assert.isNotNull(element.shadowRoot.querySelector(elementId))
          })
        })

        test('should resume image if value exists', () => {
          const element = fixture('TangyPhotoCaptureFixture');
          element.value = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAmADIDASIAAhEBAxEB/8QAGwAAAgMBAQEAAAAAAAAAAAAAAAYEBQcCAwH/xAAyEAACAQMDAgQEAwkAAAAAAAABAgMEBREAEiEGMQcTQVEiYXGxMnKBFSNSkaHB0eHw/8QAGgEAAgMBAQAAAAAAAAAAAAAABAUAAwYBAv/EACQRAAEEAQQBBQEAAAAAAAAAAAEAAgMRBAUSITFBBhMUI1GB/9oADAMBAAIRAxEAPwBXslsqFgVaja+RlWUjt8x6f31cLbSOw50yU1ilpblSRzhxDUwllYMCilcZGccd/fTHTdPQzkIk8TP/AAmT/hrNtyHXZRro6WeCiOPw6U+uLw9rghpbYY3uNQ21VBBKD6e5OAP11rd1ttPTxzgSxiRFYcHODj76xHwv6aa83SrrKx/OaB+AAdxfvu+ePbTnS4xlyUTwEDlyexGXVa+yt1d0tGlbf6YVNAOZAjK7KPmR2+2tTtlE1zstHco1MVvwkzsy87WxjI+pxql6sNeLNJReZHIuHV2khzJgAcd8Y5Pcar+ir7W3Lw8hjk8xIqVzSrtzidVAbefy5251PUOCI2h8fk0uYE5k4cr17nVI7JFUusanCjC8D09NGl4ynJyTo1mPjP8A1MtwTr0k1RWzWungXbSXGSYTNI3IjU4DBQeeQffTNc5Lx0vVXpbbVUMcEEURV27/ABMBlgfTGcfPXn4OSq15tML026aktoiWbaQsbsWdx+u7GdN3i1cFTp2rimpaV3JXDPKoLgZPAJycHHHfnto6OHdCT5B4FKsuG8D9We3m7SU1PLM9Kk1SKjZJhThvhBz341n/AETc5qfqa+wyRR08Tt5sUKJsC5yePv8Az1EvfVt1nqJmiDUsdQ251iGMeg57++qS2XCKWpmMvmRzs25XyQ2R2O73+utFpWmS4v2ucOukrzMtkv1tH9TLc57rGs5neKaaZDHEkabWJcgctzkeufkdTZUhtlgo6Gj+Cnp1MQy3f1yT7kjSB1DXztUU/nVJeVXDgxpswe2Tt9efvr3ourJ6ciO4wiqiU5YlcMCPUeh/XVms4kuXtezoeFMSdkZIPlXbud7fXRqGKyGQb0cbG+IZ44OjSHZXaY2Ey+FvWNqsl2kqas3WbgcBY27duMgajeJvi9J1Dc0pLdHP5avhTVJGNufkv+dGjVrY2/J21wF4s+3az+pucmyRZyFcnP7mMAahQ14eUrlwDnJ2gk/10aNPIHG6S+UCrXcs3nZy5ynY7MH76rprjJCoY/hY4476NGipeRyqou13+0yeS7Z/L/vRo0aWI9f/2Q=="
          assert(element.shadowRoot.querySelector("img").getAttribute("src") == element.value)
        })

      })

suite('tangy-photo-capture photo size presets', () => {
  installFixtureTeardown();
  const settings = (...a) => customElements.get('tangy-photo-capture').photoSettings(...a)

  test('presets are small 640/0.7, medium 1280/0.8, high 1920/0.85', () => {
    assert.deepEqual(settings('small'), { maxSide: 640, quality: 0.7 })
    assert.deepEqual(settings('medium'), { maxSide: 1280, quality: 0.8 })
    assert.deepEqual(settings('high'), { maxSide: 1920, quality: 0.85 })
  })

  test('a question with no size gets the smallest preset', () => {
    assert.deepEqual(settings(undefined, undefined, undefined), { maxSide: 640, quality: 0.7 })
  })

  test('legacy max-size-in-kb is the longest side in pixels, quality from compression', () => {
    assert.deepEqual(settings(undefined, 512, '0.6'), { maxSide: 512, quality: 0.6 })
  })

  test('an unknown preset falls back to the legacy value', () => {
    assert.deepEqual(settings('bogus', 512, '0.8'), { maxSide: 512, quality: 0.8 })
  })

  test('the preset wins over a legacy max-size-in-kb', () => {
    assert.deepEqual(settings('high', 512, '0.6'), { maxSide: 1920, quality: 0.85 })
  })

  test('an element with no size attribute does not invent max-size-in-kb', () => {
    const element = fixture('TangyPhotoCaptureFixture')
    assert.isFalse(element.hasAttribute('max-size-in-kb'))
    assert.deepEqual(element.photoSettings(), { maxSide: 640, quality: 0.7 })
  })

  test('photo-size="high" reduces a 4000x3000 photo to longest side 1920', async () => {
    const element = fixture('TangyPhotoCaptureFixture')
    element.setAttribute('photo-size', 'high')
    const canvas = document.createElement('canvas')
    canvas.width = 4000; canvas.height = 3000
    canvas.getContext('2d').fillRect(0, 0, 10, 10)
    const big = await new Promise(r => canvas.toBlob(r, 'image/jpeg'))
    const out = await element.reducePhoto(big)
    assert.equal(out.type, 'image/jpeg')
    const bmp = await createImageBitmap(out)
    assert.equal(Math.max(bmp.width, bmp.height), 1920)
  })
})

// Some laptop webcams reject ImageCapture.takePhoto ("setPhotoOptions failed"), and Firefox and Safari
// have no ImageCapture at all. Capture must then use a frame of the preview, and a failure must never
// leave the Capture button switched off.
suite('tangy-photo-capture when the camera cannot take a still photo', () => {
  installFixtureTeardown();
  const realGetUserMedia = navigator.mediaDevices.getUserMedia
  let rejections = []
  const onRejection = (event) => rejections.push(event.reason)
  setup(() => {
    rejections = []
    window.addEventListener('unhandledrejection', onRejection)
  })
  teardown(() => {
    navigator.mediaDevices.getUserMedia = realGetUserMedia
    window.removeEventListener('unhandledrejection', onRejection)
  })

  const until = async (check, ms = 3000) => {
    const end = Date.now() + ms
    while (!check()) {
      if (Date.now() > end) throw new Error('timed out waiting')
      await new Promise(r => setTimeout(r, 20))
    }
  }
  // A real moving 1280x720 stream, so the preview has frames to draw from.
  const cameraStream = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 1280; canvas.height = 720
    const ctx = canvas.getContext('2d')
    const paint = () => { ctx.fillStyle = `hsl(${Date.now() % 360},50%,50%)`; ctx.fillRect(0, 0, 1280, 720) }
    paint(); setInterval(paint, 30)
    return canvas.captureStream(30)
  }
  const withCamera = async () => {
    navigator.mediaDevices.getUserMedia = () => Promise.resolve(cameraStream())
    const element = fixture('TangyPhotoCaptureFixture')
    await until(() => element.shadowRoot.querySelector('video').videoWidth > 0)
    return element
  }
  const stillPhoto = () => new Promise(r => {
    const c = document.createElement('canvas'); c.width = 2000; c.height = 1000
    c.getContext('2d').fillRect(0, 0, 10, 10); c.toBlob(r, 'image/jpeg')
  })
  const button = (element, id) => element.shadowRoot.querySelector(id)
  const errorShown = (element) => element.shadowRoot.querySelector('#capture-error').textContent.trim()
  const longestSide = async (element) => {
    const bmp = await createImageBitmap(await fetch(element.value).then(r => r.blob()))
    return Math.max(bmp.width, bmp.height)
  }

  test('a camera that takes a still photo still uses it', async () => {
    const element = await withCamera()
    let tookPhoto = false
    element.imageCapture = {
      getPhotoCapabilities: async () => ({ imageWidth: { max: 2000 }, imageHeight: { max: 1000 } }),
      takePhoto: async () => { tookPhoto = true; return stillPhoto() }
    }
    await element.capturePhoto()
    assert.isTrue(tookPhoto)
    assert.isOk(element.value)
    assert.isTrue(button(element, '#capture-button').hasAttribute('disabled'))
    assert.isFalse(button(element, '#clear-button').hasAttribute('disabled'))
    assert.equal(errorShown(element), '')
  })

  test('when takePhoto fails the photo is a 640 px frame of the preview', async () => {
    const element = await withCamera()
    element.imageCapture = {
      getPhotoCapabilities: async () => ({ imageWidth: { max: 1280 }, imageHeight: { max: 720 } }),
      takePhoto: async () => { throw new DOMException('setPhotoOptions failed', 'UnknownError') }
    }
    await element.capturePhoto()
    assert.isOk(element.value)
    assert.equal(await longestSide(element), 640)
    assert.isFalse(button(element, '#clear-button').hasAttribute('disabled'))
  })

  test('when the photo capabilities cannot be read the photo is a frame of the preview', async () => {
    const element = await withCamera()
    element.imageCapture = {
      getPhotoCapabilities: async () => { throw new DOMException('no capabilities', 'UnknownError') },
      takePhoto: async () => stillPhoto()
    }
    await element.capturePhoto()
    assert.isOk(element.value)
  })

  test('without ImageCapture (Firefox, Safari) the photo is a frame of the preview', async () => {
    const element = await withCamera()
    element.imageCapture = undefined
    await element.capturePhoto()
    assert.isOk(element.value)
  })

  test('when no photo can be taken Capture comes back on and the error shows', async () => {
    const element = await withCamera()
    element.imageCapture = undefined
    element.shadowRoot.querySelector('video').srcObject = null
    await until(() => element.shadowRoot.querySelector('video').videoWidth === 0)
    await element.capturePhoto()
    assert.isNotOk(element.value)
    assert.isFalse(button(element, '#capture-button').hasAttribute('disabled'))
    assert.notEqual(errorShown(element), '')
  })

  test('when shrinking the photo fails Capture comes back on and the error shows', async () => {
    const element = await withCamera()
    element.imageCapture = undefined
    element.reducePhoto = async () => { throw new Error('reduce failed') }
    await element.capturePhoto()
    assert.isNotOk(element.value)
    assert.isFalse(button(element, '#capture-button').hasAttribute('disabled'))
    assert.notEqual(errorShown(element), '')
  })

  test('when saving the photo fails no half-saved value is kept and Capture comes back on', async () => {
    const element = await withCamera()
    element.imageCapture = undefined
    element.addEventListener('TANGY_MEDIA_UPDATE', (event) => event.preventDefault())
    element.blob = null
    const realAccept = element.acceptPhoto.bind(element)
    element.acceptPhoto = async () => { element.value = 'blob:half-saved'; throw new Error('save failed') }
    await element.capturePhoto()
    element.acceptPhoto = realAccept
    assert.isNotOk(element.value)
    assert.isFalse(button(element, '#capture-button').hasAttribute('disabled'))
    assert.isTrue(button(element, '#clear-button').hasAttribute('disabled'))
    assert.notEqual(errorShown(element), '')
  })

  test('a camera that cannot open says so and leaves no unhandled error', async () => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError'))
    const element = fixture('TangyPhotoCaptureFixture')
    await until(() => errorShown(element) !== '')
    assert.isTrue(button(element, '#capture-button').hasAttribute('disabled'))
    assert.deepEqual(rejections, [])
  })

  test('when the back camera is missing and the fallback camera fails too, it says so', async () => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('over'), { name: 'OverconstrainedError', constraint: 'facingMode' }))
    const element = fixture('TangyPhotoCaptureFixture')
    await until(() => errorShown(element) !== '')
    await new Promise(r => setTimeout(r, 50))
    assert.deepEqual(rejections, [])
  })

  test('switching to a camera that cannot open says so', async () => {
    const element = await withCamera()
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('gone', 'NotReadableError'))
    element.toggleCamera()
    await until(() => errorShown(element) !== '')
    await new Promise(r => setTimeout(r, 50))
    assert.deepEqual(rejections, [])
  })

  test('in a submitted form both buttons are off and pressing them changes nothing', async () => {
    const element = await withCamera()
    element.imageCapture = undefined
    const updates = []
    element.addEventListener('TANGY_MEDIA_UPDATE', (event) => updates.push(event))
    element.value = 'blob:saved-photo'
    element.disabled = true
    for (const id of ['#capture-button', '#clear-button']) {
      assert.isTrue(button(element, id).hasAttribute('disabled'), id + ' looks usable')
      button(element, id).click()
    }
    await new Promise(r => setTimeout(r, 500))
    assert.equal(element.value, 'blob:saved-photo')
    assert.equal(updates.length, 0)
    assert.isTrue(button(element, '#capture-button').hasAttribute('disabled'), 'after pressing')
  })

  test('a question that is enabled again offers Capture without a photo, Clear with one', async () => {
    const element = await withCamera()
    element.disabled = true
    element.disabled = false
    assert.isFalse(button(element, '#capture-button').hasAttribute('disabled'))
    assert.isTrue(button(element, '#clear-button').hasAttribute('disabled'))
    element.imageCapture = undefined
    await element.capturePhoto()
    assert.isOk(element.value)
    element.disabled = true
    element.disabled = false
    assert.isTrue(button(element, '#capture-button').hasAttribute('disabled'))
    assert.isFalse(button(element, '#clear-button').hasAttribute('disabled'))
  })

  // A photo takes seconds to save on a phone. A form left in that time must keep the photo.
  const slowPhoto = async (element) => {
    let finish
    const saved = new Promise(r => finish = r)
    element.imageCapture = {
      getPhotoCapabilities: async () => ({ imageWidth: { max: 2000 }, imageHeight: { max: 1000 } }),
      takePhoto: () => saved.then(stillPhoto)
    }
    return finish
  }

  for (const [name, leave, event] of [
    ['Next', item => item.next(), 'ITEM_NEXT'],
    ['Back', item => item.back(), 'ITEM_BACK'],
    ['Submit', item => item.clickedComplete(), 'FORM_RESPONSE_COMPLETE']
  ]) {
    test(`${name} during the capture of an optional photo waits for the photo, then saves it`, async () => {
      navigator.mediaDevices.getUserMedia = () => Promise.resolve(cameraStream())
      const item = document.createElement('tangy-form-item')
      item.id = 'item_photo'
      item.store = { getState: () => ({ items: [], form: {} }), dispatch: () => {}, subscribe: () => () => {} }
      item.innerHTML = '<template><tangy-photo-capture name="photo1" label="Photo"></tangy-photo-capture></template>'
      document.body.appendChild(item)
      try {
        item.open = true
        await until(() => item.querySelector('tangy-photo-capture'))
        const element = item.querySelector('tangy-photo-capture')
        await until(() => element.shadowRoot.querySelector('video').videoWidth > 0)
        const finish = await slowPhoto(element)
        let left = 0
        item.addEventListener(event, () => left++)
        const capture = element.capturePhoto()
        leave(item)
        assert.equal(left, 0, 'left the section without the photo')
        assert.notEqual(errorShown(element), '', 'does not say why it waits')
        finish()
        await capture
        assert.equal(errorShown(element), '')
        assert.isFalse(element.invalid, 'still marked as wrong after saving')
        leave(item)
        assert.equal(left, 1)
        assert.isOk(item.inputs.find(input => input.name === 'photo1').value)
      } finally {
        item.remove()
      }
    })
  }

  test('a capture that failed does not hold the form', async () => {
    const element = await withCamera()
    element.removeAttribute('required')
    element.imageCapture = undefined
    element.reducePhoto = async () => { throw new Error('reduce failed') }
    await element.capturePhoto()
    assert.isTrue(element.validate())
    assert.isTrue(element.validate_back())
  })

  test('a camera that never delivers the still photo gives a frame of the preview', async () => {
    const element = await withCamera()
    element.photoTimeout = 100
    await slowPhoto(element)
    await Promise.race([element.capturePhoto(), new Promise(r => setTimeout(r, 4000))])
    assert.isOk(element.value)
    assert.isTrue(element.validate())
  })
})
