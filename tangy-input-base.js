import { PolymerElement } from '@polymer/polymer/polymer-element.js';
import { RESPONSE_TIMES, recordStartTime, recordResponseTime, addResponseTimes } from './response-times.js';

export class TangyInputBase extends PolymerElement {

  static get stateProps() { return RESPONSE_TIMES }

  connectedCallback() {
    super.connectedCallback()
    this._initialProps = super.getProps()
    recordStartTime(this)
    if (!this._onAnswer) {
      this._onAnswer = event => { if (event.target === this) recordResponseTime(this) }
      this.addEventListener('change', this._onAnswer)
    }
  }

  /**
   * Records the answer time for inputs that answer without firing change.
   */
  _recordResponseTime() {
    recordResponseTime(this)
  }

  getProps() {
    return addResponseTimes(this, super.getProps())
  }

  getModProps() {
    const initialProps = this._initialProps
    const currentProps = this.getProps()
    const modifiedProps = {}
    for (const key of Object.keys(currentProps)) {
      if (typeof currentProps[key] === 'object' || initialProps[key] !== currentProps[key]) {
        modifiedProps[key] = currentProps[key]
      }
    }
    return {
      name: this.getAttribute('name'),
      value: this.value,
      ...modifiedProps
    }
  }

}
