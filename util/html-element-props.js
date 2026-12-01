
// Perhaps props should always be based on the attributes... Stop dealing with this transformation of naming and deal with the fact a prop not existing means it is set to false.
HTMLElement.prototype.getAttributes = function () {
  let attributes = [].slice.call(this.attributes)
  let serial = {}
  attributes.forEach((attr) => serial[attr.name] = attr.value)
  return serial
}

HTMLElement.prototype.setAttributes = function (attributes = {}) {
  for (let attributeName in attributes) this.setAttribute(attributeName, attributes[attributeName])
}

// @TODO See one liner that TimvdLippe suggested https://github.com/Polymer/polymer/issues/4918#issuecomment-355835087
HTMLElement.prototype.getProps = function () {
  if (this.constructor.hasOwnProperty('_props') && Array.isArray(this.constructor._props)) {
    let props = this.constructor._props.reduce((props, propName) => {
      return Object.assign({}, props, { [propName]: this[propName]})
    }, {tagName: this.tagName})
    return props
  }
  let propertyInfo = this.constructor.properties
  // If no property info, then go off what attributes we do have.
  if (!propertyInfo) {
    return Object.assign({}, this.getAttributes(), { tagName: this.tagName, constructorName: this.constructor.name })
  }
  let props = {}
  for (let propName in propertyInfo) {
    if (propertyInfo[propName].type === Boolean) {
      if (!this.hasOwnProperty(propName) || this[propName] === false) props[propName] = false
      if (this[propName] === '' || this[propName] === true) props[propName] = true
    } else {
      props[propName] = this[propName]
    }
  }
  if (this.hasAttribute('id')) props['id'] = this.getAttribute('id')
  return Object.assign({}, props, { tagName: this.tagName })
}

// Logic (on-change scripts, scoring) comes from form.html only, never from saved props.
const LOGIC_KEY = /^on[A-Z]|Logic$|If$/

// Every property the element's class chain declares (Polymer and lit), or null if none do.
function declaredProps(el) {
  if (Array.isArray(el.constructor._props)) return new Set(el.constructor._props)
  const names = new Set()
  for (let c = el.constructor; c && c !== HTMLElement; c = Object.getPrototypeOf(c)) {
    if (c.hasOwnProperty('properties') && c.properties) Object.keys(c.properties).forEach(name => names.add(name))
  }
  return names.size ? names : null
}

// State an input restores from a saved response. Settings, labels and logic come from form.html only.
const COMMON_STATE_PROPS = ['value', 'hidden', 'disabled', 'invalid', 'incomplete', 'skipped', 'hasDiscrepancy', 'hasWarning']

// COMMON_STATE_PROPS plus every `static stateProps` on the element's class chain.
function stateProps(el) {
  const names = new Set(COMMON_STATE_PROPS)
  for (let c = el.constructor; c && c !== HTMLElement; c = Object.getPrototypeOf(c)) {
    if (c.hasOwnProperty('stateProps')) c.stateProps.forEach(name => names.add(name))
  }
  return names
}

// A form or form item sets `static restoresDeclaredProps`: the reducer has already reduced its saved state.
function restorable(el) {
  if (!el.constructor.restoresDeclaredProps) {
    const state = stateProps(el)
    return key => state.has(key)
  }
  const declared = declaredProps(el)
  return key => !LOGIC_KEY.test(key) && !key.startsWith('_') && (!declared || declared.has(key))
}

HTMLElement.prototype.setProps = function (props = {}) {
  const restores = restorable(this)
  let propsObject = {}
  for (const key of Object.keys(props)) {
    if (restores(key)) propsObject[key] = props[key]
  }
  delete propsObject.tagName
  delete propsObject.constructorName
  // Special cases for some properties that need to be set early so they are set when Setters get called later.
  if (propsObject.hasOwnProperty('locked')) {
    this.locked = propsObject.locked
  }
  // Defer some properties being set.
  if (propsObject.hasOwnProperty('value')) {
    Object.assign(this, {...propsObject, value: this.value})
    this.value = propsObject.value
  } else {
    Object.assign(this, propsObject)
  }
}