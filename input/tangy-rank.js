import { html } from '@polymer/polymer/polymer-element.js';
import { t } from '../util/t.js'
import '../util/html-element-props.js'
import '../style/tangy-element-styles.js'
import '../style/tangy-common-styles.js'
import { TangyInputBase } from '../tangy-input-base.js'
import { cleanText } from '../util/clean-text.js'

/**
 * `tangy-rank`: tap options in order of preference; the rank shows top-right on each option.
 * Tapping a ranked option unranks it and moves later ranks down. Attributes: required, at-least, at-most.
 * Value: [{name, value}] per option, value is the rank as a string or '' when unranked.
 */
class TangyRank extends TangyInputBase {

  static get is() { return 'tangy-rank'; }

  static get template() {
    return html`
      <style include="tangy-common-styles"></style>
      <style include="tangy-element-styles"></style>
      <style>
        :host {
          @apply --tangy-font-common-base;
        }
        .options {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-top: 10px;
        }
        .rank-option {
          position: relative;
          text-align: start;
          font: inherit;
          font-size: 1.1em;
          padding: 14px;
          padding-inline-end: 44px;
          min-height: 48px;
          overflow-wrap: anywhere;
          background: #fff;
          color: var(--primary-text-color, #000);
          border: 2px solid var(--tangy-rank-border-color, #A7A9AC);
          border-radius: 8px;
          cursor: pointer;
        }
        .rank-option[ranked] {
          border-color: var(--accent-color, #CC5500);
        }
        .rank-option:disabled {
          cursor: default;
          color: var(--disabled-color, #6D6E71);
        }
        .rank-badge {
          position: absolute;
          top: -10px;
          right: -10px;
          min-width: 36px;
          height: 36px;
          border-radius: 18px;
          display: none;
          align-items: center;
          justify-content: center;
          font-size: 19px;
          font-weight: bold;
          background: var(--accent-color, #CC5500);
          color: var(--accent-text-color, #fff);
        }
        :host([dir="rtl"]) .rank-badge, :host-context([dir="rtl"]) .rank-badge {
          right: auto;
          left: -10px;
        }
        .rank-option[ranked] .rank-badge {
          display: flex;
        }
      </style>

      <div class="flex-container m-y-25">
        <div id="qnum-number"></div>
        <div id="qnum-content">
          <label id="label"></label>
          <label id="hint-text" class="hint-text"></label>
          <div id="options" class="options"></div>
          <label id="error-text" class="error-text"></label>
          <div id="warn-text"></div>
          <div id="discrepancy-text"></div>
        </div>
      </div>
    `;
  }

  static get properties() {
    return {
      name: { type: String, value: '', reflectToAttribute: true },
      value: { type: Array, value: () => [], observer: 'reflect' },
      label: { type: String, value: '', observer: 'reflect' },
      hintText: { type: String, value: '', reflectToAttribute: true, observer: 'reflect' },
      atLeast: { type: Number, value: 0 },
      atMost: { type: Number, value: 0 },
      required: { type: Boolean, value: false, reflectToAttribute: true },
      skipped: { type: Boolean, value: false, observer: 'onSkippedChange', reflectToAttribute: true },
      disabled: { type: Boolean, value: false, observer: 'reflect', reflectToAttribute: true },
      hidden: { type: Boolean, value: false, reflectToAttribute: true },
      incomplete: { type: Boolean, value: true, reflectToAttribute: true },
      invalid: { type: Boolean, value: false, observer: 'onInvalidChange', reflectToAttribute: true },
      hasWarning: { type: Boolean, value: false, observer: 'onWarnChange', reflectToAttribute: true },
      hasDiscrepancy: { type: Boolean, value: false, observer: 'onDiscrepancyChange', reflectToAttribute: true },
      errorText: { type: String, value: '', reflectToAttribute: true },
      warnText: { type: String, value: '', reflectToAttribute: true },
      discrepancyText: { type: String, value: '', reflectToAttribute: true },
      questionNumber: { type: String, value: '', observer: 'reflect', reflectToAttribute: true },
      identifier: { type: Boolean, value: false, reflectToAttribute: true }
    }
  }

  connectedCallback() {
    super.connectedCallback()
    this.render()
  }

  /**
   * Builds one button per <option> and fills in a value for options the value lacks.
   */
  render() {
    const names = [...this.querySelectorAll('option')].map(option => option.value)
    const saved = Array.isArray(this.value) ? this.value : []
    this.value = names.map(name => ({ name, value: (saved.find(state => state.name === name) || {}).value || '' }))
    this.$.options.innerHTML = ''
    for (const option of this.querySelectorAll('option')) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'rank-option'
      button.dataset.name = option.value
      button.innerHTML = `<span class="rank-label"></span><span class="rank-badge" aria-hidden="true"></span>`
      button.querySelector('.rank-label').innerHTML = option.innerHTML
      button.addEventListener('click', () => this.onOptionTap(option.value))
      this.$.options.appendChild(button)
    }
    this.reflect()
  }

  /**
   * Shows labels, instruction, badges and disabled state from the current props.
   */
  reflect() {
    if (!this.shadowRoot || !this.$) return
    this.$['qnum-number'].innerHTML = `<label>${cleanText(this.questionNumber)}</label>`
    this.$.label.innerHTML = cleanText(this.label)
    this.$['hint-text'].innerHTML = cleanText(this.hintText) || t('Tap the items in order of preference')
    const ranks = Object.fromEntries((this.value || []).map(state => [state.name, state.value]))
    const full = this.atMost && (this.value || []).filter(state => state.value).length >= this.atMost
    this.shadowRoot.querySelectorAll('.rank-option').forEach(button => {
      const rank = ranks[button.dataset.name] || ''
      const text = button.querySelector('.rank-label').textContent.trim()
      button.toggleAttribute('ranked', !!rank)
      button.querySelector('.rank-badge').textContent = rank
      button.setAttribute('aria-label', rank ? `${text} ${rank}` : text)
      button.disabled = this.disabled || (full && !rank)
    })
  }

  /**
   * Ranks an unranked option next, or unranks a ranked one and moves later ranks down.
   * @param {string} name the option's value
   */
  onOptionTap(name) {
    if (this.disabled) return
    const tapped = this.value.find(state => state.name === name)
    const rank = Number(tapped.value) || 0
    const rankedCount = this.value.filter(state => state.value).length
    if (rank) {
      this.value = this.value.map(state => {
        const r = Number(state.value) || 0
        if (state.name === name) return { name: state.name, value: '' }
        return { name: state.name, value: r > rank ? String(r - 1) : state.value }
      })
    } else {
      if (this.atMost && rankedCount >= this.atMost) return
      this.value = this.value.map(state => state.name === name ? { name, value: String(rankedCount + 1) } : state)
    }
    this.dispatchEvent(new CustomEvent('change'))
  }

  onSkippedChange(newValue) {
    if (newValue === true && this.value) {
      this.value = this.value.map(state => ({ name: state.name, value: '' }))
    }
  }

  /**
   * Required: every option ranked, or at-least ranked, or one ranked when only at-most is set.
   * @returns {boolean}
   */
  validate() {
    const rankedCount = (this.value || []).filter(state => state.value).length
    let needed = (this.value || []).length
    if (this.atLeast) needed = this.atLeast
    else if (this.atMost) needed = 1
    if (this.required && !this.hidden && !this.disabled && rankedCount < needed) {
      this.invalid = true
      return false
    }
    this.invalid = false
    return true
  }

  onInvalidChange() {
    this.$['error-text'].innerHTML = this.invalid
      ? `<iron-icon icon="error"></iron-icon> <div> ${this.hasAttribute('error-text') ? cleanText(this.getAttribute('error-text')) : ''} </div>`
      : ''
  }

  onDiscrepancyChange() {
    this.$['discrepancy-text'].innerHTML = this.hasDiscrepancy
      ? `<iron-icon icon="flag"></iron-icon> <div> ${this.hasAttribute('discrepancy-text') ? cleanText(this.getAttribute('discrepancy-text')) : ''} </div>`
      : ''
  }

  onWarnChange() {
    this.$['warn-text'].innerHTML = this.hasWarning
      ? `<iron-icon icon="warning"></iron-icon> <div> ${this.hasAttribute('warn-text') ? cleanText(this.getAttribute('warn-text')) : ''} </div>`
      : ''
  }

}
window.customElements.define(TangyRank.is, TangyRank);
