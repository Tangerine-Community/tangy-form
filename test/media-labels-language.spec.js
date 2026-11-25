// Switching language with t-select sets window.translation and fires 'lang-ready' on <body>, with no
// reload. The photo, video and audio buttons and the background-recording badge must follow it.
import { fixture, registerFixture, installFixtureTeardown, afterMs, assert } from './karma-fixture.js';
import '../input/tangy-photo-capture.js';
import '../input/tangy-video-capture.js';
import '../input/tangy-audio-recording.js';
import { showRecordingBadge, hideRecordingBadge } from '../util/recording-badge.js';

registerFixture('LangPhoto', `<tangy-photo-capture name="p"></tangy-photo-capture>`);
registerFixture('LangVideo', `<tangy-video-capture name="v"></tangy-video-capture>`);
registerFixture('LangAudio', `<tangy-audio-recording name="a"></tangy-audio-recording>`);

const switchLanguage = async (translation) => {
  window.translation = translation;
  document.body.dispatchEvent(new CustomEvent('lang-ready'));
  await afterMs(50);
};
const text = (el, selector) => el.shadowRoot.querySelector(selector).textContent.replace(/\s+/g, ' ').trim();

suite('media inputs and the recording badge follow a language switch', () => {
  installFixtureTeardown();
  teardown(() => { delete window.translation; });

  test('photo capture relabels Capture and Clear', async () => {
    const el = fixture('LangPhoto');
    await afterMs(50);
    await switchLanguage({ capture: 'Capturer', clear: 'Effacer' });
    assert.include(text(el, '#capture-button'), 'Capturer');
    assert.include(text(el, '#clear-button'), 'Effacer');
  });

  test('video capture relabels Record', async () => {
    const el = fixture('LangVideo');
    await afterMs(50);
    await switchLanguage({ Record: 'Grabar' });
    assert.include(text(el, 'paper-button#record'), 'Grabar');
  });

  test('audio recording relabels record', async () => {
    const el = fixture('LangAudio');
    await afterMs(50);
    await switchLanguage({ record: 'Enregistrer' });
    assert.include(el.shadowRoot.textContent, 'Enregistrer');
  });

  test('the badge relabels Recording while it shows', async () => {
    const session = {};
    showRecordingBadge(session);
    try {
      await switchLanguage({ Recording: 'Grabando' });
      assert.equal(document.querySelector('.tangy-recording-badge .label').textContent, 'Grabando');
    } finally {
      hideRecordingBadge(session);
    }
  });
});
