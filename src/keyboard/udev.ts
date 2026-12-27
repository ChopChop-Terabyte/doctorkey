import type { KeyboardModel } from './model.ts'

// Linux does not let the browser open a keyboard without such a rule
const RELOAD = 'sudo udevadm control --reload'
const pathOf = (model: KeyboardModel) => `/etc/udev/rules.d/70-${model.id}.rules`
const hex = (value: number, digits: number) => value.toString(16).padStart(digits, '0')

function ruleOf({ vendorId, productId, interfaceNumber }: KeyboardModel) {
  return [
    'KERNEL=="hidraw*"',
    'IMPORT{builtin}="usb_id"',
    `ENV{ID_USB_VENDOR_ID}=="${hex(vendorId, 4)}"`,
    `ENV{ID_USB_MODEL_ID}=="${hex(productId, 4)}"`,
    `ENV{ID_USB_INTERFACE_NUM}=="${hex(interfaceNumber, 2)}"`,
    'TAG+="uaccess"',
  ].join(', ')
}

/** Shell commands to allow these keyboards */
export const allowCommands = (models: KeyboardModel[]) =>
  [...models.map((m) => `echo '${ruleOf(m)}' | sudo tee ${pathOf(m)}`), RELOAD].join('\n')

/** Shell commands to undo that */
export const removeCommands = (models: KeyboardModel[]) =>
  [...models.map((m) => `sudo rm ${pathOf(m)}`), RELOAD].join('\n')
