// SPDX-License-Identifier: Apache-2.0
// Restore the one binary file in this text-only distribution.
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const local = name => new URL(name, import.meta.url);
const text = name => readFileSync(local(name), 'utf8');
const encoded = text('finish.v5.b64').replace(/\s/g, '');
const bytes = Buffer.from(encoded, 'base64');
assert.equal(bytes.toString('base64'), encoded, 'Malformed base64');
const hex = createHash('sha256').update(bytes).digest('hex');
assert.equal(hex, JSON.parse(text('pin.json')).sha256, 'Wrong image');
const path = local('finish.v5');
if (existsSync(path)) {
  assert.ok(bytes.equals(readFileSync(path)), 'Refusing to overwrite a different file');
} else {
  writeFileSync(path, bytes, {flag: 'wx'});
}
console.log('finish.v5', bytes.length, 'bytes', hex);
