import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'vitest'
import { MODELS } from '../src/keyboard/models/index.ts'
import { allowCommands, removeCommands } from '../src/keyboard/udev.ts'

test('README has the same Linux commands as the page', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  for (const commands of [allowCommands(MODELS), removeCommands(MODELS)])
    assert.ok(readme.includes(`\n${commands}\n`), commands)
})
