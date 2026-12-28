// The browser can leave fullscreen by itself, for example with the Back key of a tablet.
import { fixture, registerFixture, installFixtureTeardown, assert } from './karma-fixture.js';
import '../tangy-form.js';

registerFixture('OpenInFullscreenFixture', `
<tangy-form id="fs-form" title="Fullscreen form" fullscreen open-in-fullscreen fullscreen-nav-align="top">
  <tangy-form-item id="item1" title="1"></tangy-form-item>
  <tangy-form-item id="item2" title="2"></tangy-form-item>
</tangy-form>
`);

suite('leaving fullscreen', () => {
  installFixtureTeardown();

  const open = () => { const form = fixture('OpenInFullscreenFixture'); form.newResponse(); return form; };
  const inFullscreen = form => [form.store.getState().form.fullscreenEnabled,
    ...[...form.querySelectorAll('tangy-form-item')].map(item => item.hasAttribute('fullscreen-enabled'))];

  test('a form opens in fullscreen layout, and its exit button returns the normal layout', () => {
    const form = open();
    assert.deepEqual(inFullscreen(form), [true, true, true]);
    form.querySelector('#item1').onExitFullscreenClick();
    assert.deepEqual(inFullscreen(form), [false, false, false]);
  });

  test('when the browser leaves fullscreen, the form returns to its normal layout, so its buttons stay reachable (#2824)', () => {
    const form = open();
    document.dispatchEvent(new Event('fullscreenchange'));
    assert.deepEqual(inFullscreen(form), [false, false, false]);
  });

  test('a change that leaves an element in fullscreen, such as entering it, keeps the fullscreen layout', () => {
    const form = open();
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => form });
    document.dispatchEvent(new Event('fullscreenchange'));
    delete document.fullscreenElement;
    assert.deepEqual(inFullscreen(form), [true, true, true]);
  });

  test('a fullscreen-inline form never uses browser fullscreen, so it keeps its layout', () => {
    const form = open();
    form.fullscreenInline = true;
    document.dispatchEvent(new Event('fullscreenchange'));
    assert.deepEqual(inFullscreen(form), [true, true, true]);
  });

  test('a form removed from the page no longer listens', () => {
    const form = open();
    form.remove();
    document.dispatchEvent(new Event('fullscreenchange'));
    assert.isTrue(form.store.getState().form.fullscreenEnabled);
  });
});
