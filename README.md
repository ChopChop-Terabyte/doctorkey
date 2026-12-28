# Doctor KEY

**Open the page: https://chopchop-terabyte.github.io/doctorkey/**

Web page to change the keymap of a keyboard over USB. Today it supports the Wave75s3, and other keyboards can be added. It reads the keymap from the keyboard, shows it as a keyboard, and saves the changes in the keyboard. Keymaps can also be opened from and exported to JSON files. The user interface is in Vietnamese.

It has no server: everything happens in the browser, through [WebHID](https://developer.mozilla.org/en-US/docs/Web/API/WebHID_API). That needs Chrome, Edge or another Chromium browser on a computer, and `https://` or `localhost`. Other browsers can only edit files.

## Use

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static files in dist/
npm test
npm run lint
npm run format
```

On Linux the browser may not be allowed to open the keyboard. To allow it, run this and plug the keyboard in again:

```bash
echo 'KERNEL=="hidraw*", IMPORT{builtin}="usb_id", ENV{ID_USB_VENDOR_ID}=="1601", ENV{ID_USB_MODEL_ID}=="0409", ENV{ID_USB_INTERFACE_NUM}=="02", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/70-wave75s3.rules
sudo udevadm control --reload
```

The rule is only needed to read or change the keymap: the saved keymap is in the keyboard and works without it. To remove the rule when the keymap is done, run this and plug the keyboard in again:

```bash
sudo rm /etc/udev/rules.d/70-wave75s3.rules
sudo udevadm control --reload
```

## Update the firmware

While a keyboard is connected, "Cập nhật firmware" installs a firmware file (`.bin`, for the Wave75s3 `build/wave75_s3.bin`). The user has to hold Fn on the keyboard to allow it. Keymap and settings stay. If the transfer is interrupted or the new firmware does not work, the keyboard goes on with the old one.

The first firmware with this function has to be installed by cable. The protocol is described in `docs/firmware_update.md` of the firmware repo.

## Publish

`.github/workflows/pages.yml` tests, builds and publishes the page on GitHub Pages after every push to `main` or `master`. This has to be allowed once: in the settings of the repo, under Pages, choose "GitHub Actions" as the source.

## Source

| Path                       | Contents                                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/keyboard/codes.ts`    | Names, codes and labels of everything a key can do; the choices offered on the page. The same for all keyboards                               |
| `src/keyboard/model.ts`    | What the page has to know about a kind of keyboard                                                                                            |
| `src/keyboard/models/`     | The supported keyboards, each with its default keymap. `wave75s3-default-keymap.json` is a copy of `keymap/default.json` in the firmware repo |
| `src/keyboard/keymap.ts`   | The keymap, its file format and rules                                                                                                         |
| `src/keyboard/usb.ts`      | The USB protocol                                                                                                                              |
| `src/keyboard/firmware.ts` | Checks a firmware file                                                                                                                        |
| `src/keyboard/udev.ts`     | The Linux commands shown on the start page                                                                                                    |
| `src/hooks/useKeyboard.ts` | The keymap being edited and the connected keyboard: connect, save, reset, unplugging                                                          |
| `src/components/`          | The page                                                                                                                                      |
| `test/`                    | Tests, with a simulated keyboard in `fake-keyboard.ts` and a second, small model in `small-model.ts`                                          |

`src/keyboard/` does not depend on React. The file format and the protocol are described in `keymap/README.md` of the firmware repo `wave75_s3`; change both sides together.

## Add a keyboard

1. Save its default keymap as `src/keyboard/models/<id>-default-keymap.json`, with `<id>-keymap` as `format`. The file also gives the size of the matrix and the locked keys.
2. Describe it in `src/keyboard/models/<id>.ts`, like `wave75s3.ts`: name, USB vendor and product ID, number of the HID interface for the page, and the shapes of the keys. `firmwareProject` is the project name inside its firmware file; leave it out if the page cannot update the firmware. `shapesFromMatrix` is for a matrix with the same rows and order as the keys; otherwise list the shapes by hand.
3. Add it to `MODELS` in `src/keyboard/models/index.ts`, and run `npm test`: it checks every model.
4. Update the Linux commands above. The start page shows them for every model by itself.

The firmware must use the same USB protocol and the same key codes, with the layers `base` and `fn`, at most 30 columns, and its own product ID. New `kb:*` functions go into `codes.ts`; the page offers all of them for every keyboard. Keys that are taller than one unit cannot be drawn yet.
