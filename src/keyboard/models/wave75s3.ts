import { defineModel, shapesFromMatrix } from '../model.ts'
import defaultKeymap from './wave75s3-default-keymap.json' with { type: 'json' }

export const WAVE75S3 = defineModel({
  id: 'wave75s3',
  name: 'Wave75s3',
  vendorId: 0x1601,
  productId: 0x0409,
  interfaceNumber: 2,
  firmwareProject: 'wave75_s3',
  defaultKeymap,
  shapes: shapesFromMatrix(defaultKeymap.layers[0].keys, {
    gapBefore: '0,1 0,5 0,9 0,13 0,14 1,14 2,14 3,14 4,13 5,12',
    gapAbove: [1],
    accent: '0,0 3,12',
    modifier:
      '0,5 0,6 0,7 0,8 0,13 0,14 1,0 1,13 1,14 2,0 2,13 2,14 3,0 3,14 ' +
      '4,0 4,11 4,13 5,0 5,1 5,2 5,9 5,10 5,12 5,13 5,14',
    widths: {
      '1,13': 2,
      '2,0': 1.5,
      '2,13': 1.5,
      '3,0': 1.75,
      '3,12': 2.25,
      '4,0': 2.25,
      '4,11': 1.75,
      '5,0': 1.25,
      '5,1': 1.25,
      '5,2': 1.25,
      '5,5': 6.25,
      '5,9': 1.5,
      '5,10': 1.5,
    },
  }),
})
