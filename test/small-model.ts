import { defineModel, shapesFromMatrix, type Keys } from '../src/keyboard/model.ts'

const base: Keys = [
  ['Escape', 'KeyA', 'KeyB'],
  ['kb:fn', null, 'Space'],
]

/** A second keyboard, to test that nothing depends on the Wave75s3 */
export const SMALL = defineModel({
  id: 'small',
  name: 'Small',
  vendorId: 0x1601,
  productId: 0x0500,
  interfaceNumber: 1,
  defaultKeymap: {
    matrix: { rows: 2, columns: 3 },
    locked: [
      { layer: 'base', row: 1, column: 0 },
      { layer: 'fn', row: 1, column: 0 },
    ],
    layers: [
      { id: 'base', keys: base },
      { id: 'fn', keys: base.map((names) => names.map((name) => name && 'inherit')) },
    ],
  },
  shapes: shapesFromMatrix(base, { widths: { '1,2': 2 } }),
})
