import { PolymerElement, html } from '@polymer/polymer/polymer-element.js';
import './util/html-element-props.js'
import '@polymer/paper-card/paper-card.js'
import './style/tangy-common-styles.js'
import './style/tangy-element-styles.js'

    /**
     * `tangy-group`
     *
     *
     * @customElement
     * @polymer
     * @demo demo/index.html
     */
export class TangyInputGroup extends PolymerElement {
  static get template () {
    return html`
    <style include="tangy-common-styles"></style>
    <style include="tangy-element-styles"></style>
    <style>
    :host {
      position: relative;
    }
    paper-card { width: 100%; }
    #title { display: block; font-weight: 700; font-size: 18px; color: #000000; padding: 12px 16px 0; }
    #title:empty { display: none; }
    paper-fab {
      position: absolute;
      top: -15px;
      right: -15px;
      --paper-fab-background: var(--accent-color);
      --paper-fab-keyboard-focus-background: var(--accent-color);
    }
    </style>
    <paper-card id="content">
      <span id="title"></span>
      <slot></slot>
    </paper-card>
    <paper-fab mini icon="close" id="remove" on-click="remove" hidden></paper-fab>
    `
  }

  static get is () {
    return 'tangy-input-group'
  }

  static get _props() {
   return ['name','value','label','disabled','invalid','incomplete','hidden']
  }

  static get properties () {
    return {
      name: {
        type: String,
        value: '',
        reflectToAttribute: true
      },
      label: {
        type: String,
        value: '',
        reflectToAttribute: true
      },
      disabled: {
        type: Boolean,
        value: false,
        reflectToAttribute: true
      },
      invalid: {
        type: Boolean,
        value: false,
        reflectToAttribute: true
      },
      incomplete: {
        type: Boolean,
        value: true,
        reflectToAttribute: true
      },
      hidden: {
        type: Boolean,
        value: false,
        reflectToAttribute: true
      }

    }
  }

  connectedCallback () {
    super.connectedCallback()
    this.$.title.textContent = this.heading
    this.$.remove.hidden = !this.canRemove
  }

  // Set by tangy-input-groups; plain fields so they stay out of getProps().
  get heading() { return this._heading || '' }
  set heading(text) {
    this._heading = text
    if (this.$) this.$.title.textContent = text
  }

  get canRemove() { return !!this._canRemove }
  set canRemove(on) {
    this._canRemove = on
    if (this.$) this.$.remove.hidden = !on
  }

  get value() {
		if (this.shadowRoot && this.$.content.querySelectorAll('[name]').length > 0) {
      this._value = [...this.$.content.querySelectorAll('[name]')].map(inputEl => inputEl.getProps())
    }
    return this._value ? this._value : []
  }

  set value(value) {
		this._value = value
		this._value.forEach(inputProps => this.$.content.querySelector(`[name=${inputProps.name}]`).setProps(inputProps))
  }

  validate() {
   return true
  }

  remove() {
    this.dispatchEvent(new CustomEvent('input-group-remove'))
  }

}
window.customElements.define(TangyInputGroup.is, TangyInputGroup)
