export const RESPONSE_TIMES = ['startTime', 'firstSelectionTime', 'selectionTime']

/**
 * Whether an input records response times: it sits inside an element with record-response-times
 * and does not keep its own times in its value.
 * @param {HTMLElement} input the input element
 * @returns {boolean}
 */
export function recordsTimes(input) {
  return !input.constructor.ownResponseTimes && !!input.closest('[record-response-times]')
}

/**
 * Sets startTime once, when the input is shown.
 * @param {HTMLElement} input the input element
 */
export function recordStartTime(input) {
  if (recordsTimes(input) && !input.startTime) input.startTime = Date.now()
}

/**
 * Sets firstSelectionTime once and selectionTime on every answer.
 * @param {HTMLElement} input the input element
 */
export function recordResponseTime(input) {
  if (!recordsTimes(input)) return
  const now = Date.now()
  if (!input.firstSelectionTime) input.firstSelectionTime = now
  input.selectionTime = now
}

/**
 * Adds the times that are set to a props object.
 * @param {HTMLElement} input the input element
 * @param {object} props the input's props
 * @returns {object} the same props
 */
export function addResponseTimes(input, props) {
  for (const key of RESPONSE_TIMES) if (input[key]) props[key] = input[key]
  return props
}
