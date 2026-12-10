// Messages and confirms from inputs go to the host app's modal when it provides window.tangyDialog
// ({ alert(message): Promise, confirm(message): Promise<boolean> }); otherwise the browser's own.
export const tangyAlert = (message) =>
  window.tangyDialog ? window.tangyDialog.alert(message) : Promise.resolve(window.alert(message))

export const tangyConfirm = (message) =>
  window.tangyDialog ? window.tangyDialog.confirm(message) : Promise.resolve(window.confirm(message))
