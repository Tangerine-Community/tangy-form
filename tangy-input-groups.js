import { PolymerElement, html } from '@polymer/polymer/polymer-element.js';
import './util/html-element-props.js'
import '@polymer/paper-checkbox/paper-checkbox.js'
import './style/tangy-common-styles.js'
import './style/tangy-element-styles.js'
import './tangy-input-group.js'
import { t } from './util/t.js'
import { tangyConfirm } from './util/tangy-dialog.js'

// True when an input value holds an answer (strings, numbers, option lists, nested values).
const filled = (v) => Array.isArray(v) ? v.some((x) => (x && typeof x === 'object' ? filled(x.value) : filled(x)))
  : v !== undefined && v !== null && v !== '' && v !== false

// https://stackoverflow.com/a/2117523/10139471
function uuid() {
  return ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c =>
    (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
  )
}


/**
 * `tangy-input-groups`
 *
 *
 * @customElement
 * @polymer
 * @demo demo/index.html
 */
export class TangyInputGroups extends PolymerElement {

  static get is () {
    return 'tangy-input-groups'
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
      maxCount: {
        type: Number,
        value: 999,
        reflectToAttribute: true
      },
      initialCount: {
        type: Number,
        value: 1,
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

  static get template () {
    return html`
      <style include="tangy-common-styles"></style>
      <style include="tangy-element-styles"></style>
      <div id="groups">
        <slot></slot>
      </div>
      <style>
        .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; margin-inline-start: 15px; }
        #count { font-weight: 600; color: #6D6E71; }
        #limit { color: #6D6E71; }
      </style>
      <div class="actions">
        <paper-button on-click="newGroup" style="background: var(--accent-color); color: var(--accent-text-color);" raised class="add-another"><iron-icon icon="add-circle"></iron-icon>ADD ANOTHER</paper-button>
        <span id="count"></span>
        <span id="limit" role="status"></span>
      </div>
    `
  }

  set value(value) {
    if (!Array.isArray(value)) return
    this._value = value
    const keysInData = value
    const keysInDom = [...this.querySelectorAll('tangy-input-group[name]')].map(input => input.name)
    // Add keys that are in data but not in the DOM.
    const keysToAdd = keysInData.filter(keyInData => keysInDom.indexOf(keyInData) === -1)
    // Remove keys that are not in the data but are in DOM.
    const keysToRemove = keysInDom.filter(keyInDom => keysInData.indexOf(keyInDom) === -1)
    keysToAdd.forEach(key => {
      const inputGroupEl = document.createElement('tangy-input-group')
      inputGroupEl.innerHTML = this._template
      inputGroupEl.setAttribute('name', key)
      inputGroupEl.addEventListener('input-group-remove', () => this.removeGroup(inputGroupEl.getAttribute('name')))
      inputGroupEl.querySelectorAll('[name]').forEach(input => input.setAttribute('name', `${key}.${input.getAttribute('name')}`))
      this.appendChild(inputGroupEl)
      inputGroupEl.querySelectorAll('[name]').forEach(input => {
        input.addEventListener('change', (e) => {
          this.dispatchEvent(new Event('change', { bubbles: true }))
        })
      })
    })
    keysToRemove.forEach(key => {
      this.removeChild(this.querySelector(`[name="${key}"]`))
    })
    this._showCounts()
    if (this.firstTimeSet) {
      this.dispatchEvent(new Event('change', { bubbles: true }))
    } else {
      this.firstTimeSet = true
    }
  }

  _copies() {
    return [...this.children].filter(el => el.localName === 'tangy-input-group')
  }

  _index(key) {
    return parseInt(key.slice(this.name.length + 1), 10)
  }

  _atMax() {
    return this.value.length >= this.maxCount
  }

  /**
   * Shows the count, the max-count limit and each copy's title, and turns Add and Remove on or off.
   */
  _showCounts() {
    if (!this.shadowRoot) return
    const full = this._atMax()
    const limited = this.hasAttribute('max-count') && this.maxCount !== 999
    this.shadowRoot.querySelector('#count').textContent = limited ? `${this.value.length} ${t('of')} ${this.maxCount}` : `${this.value.length}`
    this.shadowRoot.querySelector('#limit').textContent = full ? t('Maximum reached') : ''
    this.shadowRoot.querySelector('.add-another').disabled = full || this.disabled
    const copies = this._copies()
    copies.forEach((copy, i) => {
      copy.heading = this.label ? `${this.label} ${i + 1}` : `${i + 1}`
      copy.canRemove = copies.length > 1 && !this.disabled
    })
  }

  _rename(copy, key) {
    const old = copy.getAttribute('name')
    if (old === key) return
    copy.setAttribute('name', key)
    copy.querySelectorAll('[name]').forEach(input => {
      const name = input.getAttribute('name')
      if (name.startsWith(`${old}.`)) input.setAttribute('name', `${key}.${name.slice(old.length + 1)}`)
    })
  }

  get value() {
    return this._value ? this._value : []
  }

  connectedCallback () {
    super.connectedCallback()
    this._template = this.innerHTML
    this.innerHTML = ''
    if (!this.getAttribute('value')) {
      let initialValue = []
      for (let i = 0; i < this.initialCount; i++ ) {
        initialValue.push(`${this.name}.${i}`)
      }
      this.value = initialValue
    } else {
      // @TODO support setting value on initial markup.
    }
  }

  /**
   * Adds a copy keyed one past the highest index, unless max-count is reached.
   */
  newGroup() {
    if (this._atMax()) return
    const next = Math.max(-1, ...this.value.map(key => this._index(key))) + 1
    this.value = [...this.value, `${this.name}.${next}`]
  }

  appendGroup(groupProps) {

  }

  /**
   * Removes a copy, asking first if it holds answers, then renumbers the rest 0..n-1. The last copy stays.
   * @param {string} groupName the copy's key, e.g. person.1
   * @returns {Promise<boolean>} whether the copy was removed
   */
  async removeGroup(groupName) {
    const copy = this._copies().find(group => group.getAttribute('name') === groupName)
    if (!copy || this.value.length <= 1) return false
    const answered = [...copy.querySelectorAll('[name]')].some(input => filled(input.value))
    if (answered && !(await tangyConfirm(t('Remove this entry and its answers?')))) return false
    this.removeChild(copy)
    this._copies().forEach((group, i) => this._rename(group, `${this.name}.${i}`))
    this.value = this._copies().map(group => group.getAttribute('name'))
    return true
  }

  validate() {
    return true
  }
}
window.customElements.define(TangyInputGroups.is, TangyInputGroups)
