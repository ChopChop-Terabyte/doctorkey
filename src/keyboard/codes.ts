// Names of what a key can do, as used in keymap files, and the 16-bit codes the keyboard uses for them.
// The same for all keyboards. Same tables as keymap/wave75s3.js and main/keyboard/keymap.h in the firmware repo.

const words = (text: string) => text.split(' ')
const range = (first: number, names: string[]) => names.map((name, i): [string, number] => [name, first + i])
const count = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`)

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => `Key${c}`)
const DIGITS = [...count('Digit', 1, 9), 'Digit0']
const NUMPAD = [
  ...words('NumLock NumpadDivide NumpadMultiply NumpadSubtract NumpadAdd NumpadEnter'),
  ...count('Numpad', 1, 9),
  ...words('Numpad0 NumpadDecimal'),
]

// Same names as KeyboardEvent.code
const HID_KEYS = [
  ...range(0x04, LETTERS),
  ...range(0x1e, DIGITS),
  ...range(0x28, words('Enter Escape Backspace Tab Space Minus Equal BracketLeft BracketRight Backslash')),
  ...range(0x33, words('Semicolon Quote Backquote Comma Period Slash CapsLock')),
  ...range(0x3a, count('F', 1, 12)),
  ...range(0x46, words('PrintScreen ScrollLock Pause Insert Home PageUp Delete End PageDown')),
  ...range(0x4f, words('ArrowRight ArrowLeft ArrowDown ArrowUp')),
  ...range(0x53, NUMPAD),
  ...range(0x64, words('IntlBackslash ContextMenu')),
  ...range(0x67, ['NumpadEqual']),
  ...range(0x68, count('F', 13, 24)),
  ...range(0xe0, words('ControlLeft ShiftLeft AltLeft MetaLeft ControlRight ShiftRight AltRight MetaRight')),
]

const MEDIA_BASE = 0x1000
const MEDIA_USAGE_MAX = 0x3ff
// Name: HID consumer usage, label on the keycap, description
const MEDIA: Record<string, [number, string, string]> = {
  'media:screen-down': [0x70, 'BRI-', 'Giảm độ sáng màn hình'],
  'media:screen-up': [0x6f, 'BRI+', 'Tăng độ sáng màn hình'],
  'media:browser-home': [0x223, 'WEB', 'Mở trang chủ trình duyệt'],
  'media:mail': [0x18a, 'MAIL', 'Mở ứng dụng e-mail'],
  'media:calculator': [0x192, 'CALC', 'Mở máy tính bỏ túi'],
  'media:player': [0x183, 'MUS', 'Mở trình phát nhạc'],
  'media:files': [0x194, 'FILES', 'Mở trình quản lý file'],
  'media:previous': [0xb6, 'PREV', 'Bài trước'],
  'media:play-pause': [0xcd, 'PLAY', 'Phát / tạm dừng'],
  'media:next': [0xb5, 'NEXT', 'Bài tiếp theo'],
  'media:stop': [0xb7, 'STOP', 'Dừng phát'],
  'media:mute': [0xe2, 'MUTE', 'Tắt tiếng'],
  'media:volume-down': [0xea, 'VOL-', 'Giảm âm lượng'],
  'media:volume-up': [0xe9, 'VOL+', 'Tăng âm lượng'],
  'media:browser-search': [0x221, 'SRCH', 'Tìm kiếm trong trình duyệt'],
  'media:browser-back': [0x224, 'BACK', 'Trang trước'],
  'media:browser-forward': [0x225, 'FWD', 'Trang sau'],
  'media:browser-refresh': [0x227, 'RELOAD', 'Tải lại trang'],
}

const KEYBOARD: Record<string, [number, string, string]> = {
  'kb:fn': [0xf0, 'FN', 'Giữ để dùng lớp Fn'],
  'kb:slot1': [0xf1, 'BT 1', 'Bluetooth thiết bị 1 (giữ 3 giây để ghép đôi mới)'],
  'kb:slot2': [0xf2, 'BT 2', 'Bluetooth thiết bị 2 (giữ 3 giây để ghép đôi mới)'],
  'kb:slot3': [0xf3, 'BT 3', 'Bluetooth thiết bị 3 (giữ 3 giây để ghép đôi mới)'],
  'kb:rf': [0xf4, '2.4G', 'Kết nối dongle 2.4 GHz, giữ 3 giây để ghép đôi (firmware từ v2.3.0)'],
  'kb:win-lock': [0xf6, 'LOCK', 'Khóa / mở khóa phím Windows'],
  'kb:battery': [0xf7, 'BAT%', 'Giữ để xem mức pin trên đèn Esc'],
  'kb:led-down': [0xf8, 'LED-', 'Giảm độ sáng đèn'],
  'kb:led-up': [0xf9, 'LED+', 'Tăng độ sáng đèn'],
  'kb:factory-reset': [0xfa, 'RESET', 'Giữ 10 giây cùng Fn để khôi phục cài đặt gốc'],
}

const OTHER: Record<string, [number, string, string]> = {
  none: [0x00, '∅', 'Phím không làm gì'],
  inherit: [0xff, '▽', 'Giống lớp Base'],
}

const SPECIAL = { ...MEDIA, ...KEYBOARD, ...OTHER }

const CODES = new Map<string, number>([
  ...HID_KEYS,
  ...Object.entries(MEDIA).map(([name, [usage]]): [string, number] => [name, MEDIA_BASE + usage]),
  ...Object.entries({ ...KEYBOARD, ...OTHER }).map(([name, [code]]): [string, number] => [name, code]),
])
const NAMES = new Map([...CODES].map(([name, code]) => [code, name]))

const hex = (value: number, digits: number) => `0x${value.toString(16).toUpperCase().padStart(digits, '0')}`

/** Code of a name, or undefined for an unknown name. Any other usage is written 'hid:0x32' or 'media:0x0194'. */
export function codeOf(name: string): number | undefined {
  const code = CODES.get(name)
  if (code !== undefined) return code
  const number = /^(hid|media):(0x[0-9a-f]{1,4})$/i.exec(name)
  if (!number) return undefined
  return Number(number[2]) + (number[1].toLowerCase() === 'media' ? MEDIA_BASE : 0)
}

export function nameOf(code: number): string {
  return NAMES.get(code) ?? (code > MEDIA_BASE ? `media:${hex(code - MEDIA_BASE, 4)}` : `hid:${hex(code, 2)}`)
}

/** Can a key be set to this code? Same rule as allowed() in the firmware, for keys that are not locked. */
export function isAssignable(code: number, isFnLayer: boolean): boolean {
  if (code === OTHER.inherit[0]) return isFnLayer
  return (
    code === OTHER.none[0] ||
    (code >= 0x04 && code <= 0x7f) ||
    (code >= 0xe0 && code <= 0xe7) ||
    (code >= 0xf1 && code <= 0xf9 && code !== 0xf5) ||
    (code > MEDIA_BASE && code <= MEDIA_BASE + MEDIA_USAGE_MAX)
  )
}

const LABELS: Record<string, string> = {
  Escape: 'ESC',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  Backspace: 'BKSP',
  Tab: 'TAB',
  CapsLock: 'CAPS',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Enter: 'ENTER',
  Space: 'SPACE',
  IntlBackslash: 'INTL \\',
  ContextMenu: 'MENU',
  ShiftLeft: 'SHIFT',
  ControlLeft: 'CTRL',
  MetaLeft: 'WIN',
  AltLeft: 'ALT',
  ShiftRight: 'RSHFT',
  ControlRight: 'RCTRL',
  MetaRight: 'RWIN',
  AltRight: 'RALT',
  Insert: 'INS',
  Delete: 'DEL',
  Home: 'HOME',
  End: 'END',
  PageUp: 'PGUP',
  PageDown: 'PGDN',
  PrintScreen: 'PRTSC',
  ScrollLock: 'SCRLK',
  Pause: 'PAUSE',
  NumLock: 'NUMLK',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  NumpadDivide: 'N /',
  NumpadMultiply: 'N *',
  NumpadSubtract: 'N -',
  NumpadAdd: 'N +',
  NumpadEnter: 'N ENT',
  NumpadDecimal: 'N .',
  NumpadEqual: 'N =',
}

/** Short text for the keycap */
export function labelOf(name: string): string {
  if (Object.hasOwn(SPECIAL, name)) return SPECIAL[name][1]
  if (Object.hasOwn(LABELS, name)) return LABELS[name]
  if (/^Key[A-Z]$/.test(name)) return name.slice(3)
  if (/^Digit\d$/.test(name)) return name.slice(5)
  if (/^Numpad\d$/.test(name)) return `N ${name.slice(6)}`
  return name
}

/** What the key does, in words, for names that do not explain themselves */
export function describe(name: string): string {
  return Object.hasOwn(SPECIAL, name) ? SPECIAL[name][2] : name
}

// Media keys the browser reports in KeyboardEvent.code
const BROWSER_CODES: Record<string, string> = {
  AudioVolumeMute: 'media:mute',
  AudioVolumeDown: 'media:volume-down',
  AudioVolumeUp: 'media:volume-up',
  MediaTrackPrevious: 'media:previous',
  MediaTrackNext: 'media:next',
  MediaPlayPause: 'media:play-pause',
  MediaStop: 'media:stop',
  LaunchMail: 'media:mail',
  LaunchApp2: 'media:calculator',
}

/** Name for a pressed key, or undefined if the keyboard has no code for it */
export function nameOfPressedKey(code: string): string | undefined {
  const name = BROWSER_CODES[code] ?? code
  return CODES.has(name) ? name : undefined
}

export type PaletteId = 'basic' | 'control' | 'numpad' | 'media' | 'system'

export const PALETTE: Record<PaletteId, { label: string; names: string[] }> = {
  basic: {
    label: 'Chữ & Số',
    names: [
      ...LETTERS,
      ...DIGITS,
      ...words('Minus Equal Backquote BracketLeft BracketRight Backslash Semicolon Quote Comma Period Slash'),
    ],
  },
  control: {
    label: 'Điều khiển',
    names: [
      ...words('Escape Tab CapsLock Space Enter Backspace ContextMenu'),
      ...words('ShiftLeft ShiftRight ControlLeft ControlRight AltLeft AltRight MetaLeft MetaRight'),
      ...words('Insert Delete Home End PageUp PageDown ArrowUp ArrowDown ArrowLeft ArrowRight'),
      ...words('PrintScreen ScrollLock Pause'),
      ...count('F', 1, 12),
    ],
  },
  numpad: {
    label: 'Numpad & F13+',
    names: [...NUMPAD, 'NumpadEqual', 'IntlBackslash', ...count('F', 13, 24)],
  },
  media: { label: 'Media', names: Object.keys(MEDIA) },
  system: {
    label: 'Hệ thống',
    names: [
      'inherit',
      'none',
      ...Object.keys(KEYBOARD).filter((name) => name !== 'kb:fn' && name !== 'kb:factory-reset'),
    ],
  },
}
