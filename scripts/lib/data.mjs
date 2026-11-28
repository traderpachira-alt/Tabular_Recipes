import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'data')

export function readData(name) {
  return JSON.parse(readFileSync(join(DATA_DIR, `${name}.json`), 'utf8'))
}

export function writeData(name, value) {
  writeFileSync(join(DATA_DIR, `${name}.json`), JSON.stringify(value, null, 2) + '\n')
}
