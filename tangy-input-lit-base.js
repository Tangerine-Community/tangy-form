import { LitElement } from 'lit';
import { RESPONSE_TIMES, recordStartTime, recordResponseTime, addResponseTimes } from './response-times.js';

export class TangyInputLitBase extends LitElement {

  static get stateProps() { return RESPONSE_TIMES }

  connectedCallback() {
    super.connectedCallback()
    this._initialProps = super.getProps()
    recordStartTime(this)
  }

  /**
   * Records the answer time; call on every answer.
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
