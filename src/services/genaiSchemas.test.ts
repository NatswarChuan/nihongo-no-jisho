import test from 'node:test';
import assert from 'node:assert/strict';
import { Type } from '@google/genai';
import {
  HANDWRITING_SCHEMA,
  OCR_SCHEMA,
  STUDY_ENTRY_SCHEMA,
  buildStudySystemInstruction,
  parseDataUrl,
} from './genaiSchemas';

test('STUDY_ENTRY_SCHEMA uses official @google/genai Type enums and required fields', () => {
  assert.equal(STUDY_ENTRY_SCHEMA.type, Type.OBJECT);
  assert.ok(STUDY_ENTRY_SCHEMA.properties?.tu_tieng_nhat);
  assert.equal(STUDY_ENTRY_SCHEMA.properties?.chia_the?.type, Type.ARRAY);
  assert.equal(STUDY_ENTRY_SCHEMA.properties?.tach_tu_vung?.type, Type.ARRAY);
  assert.equal(STUDY_ENTRY_SCHEMA.properties?.ngu_phap?.type, Type.ARRAY);
  assert.equal(STUDY_ENTRY_SCHEMA.properties?.cum_tu_luyen_viet?.type, Type.ARRAY);
  assert.deepEqual(STUDY_ENTRY_SCHEMA.properties?.loai_dau_vao?.enum, [
    'word',
    'sentence',
    'vn_to_jp',
  ]);
});

test('HANDWRITING_SCHEMA and OCR_SCHEMA define non-empty OBJECT schemas', () => {
  assert.equal(HANDWRITING_SCHEMA.type, Type.OBJECT);
  assert.equal(HANDWRITING_SCHEMA.properties?.candidates?.type, Type.ARRAY);
  assert.equal(OCR_SCHEMA.type, Type.OBJECT);
  assert.equal(OCR_SCHEMA.properties?.text?.type, Type.STRING);
  assert.equal(OCR_SCHEMA.properties?.lines?.type, Type.ARRAY);
});

test('parseDataUrl extracts MIME type and clean base64 payload', () => {
  const png = parseDataUrl('data:image/jpeg;base64, /9j/4AAQ\nSkZJRg== ');
  assert.equal(png.mimeType, 'image/jpeg');
  assert.equal(png.data, '/9j/4AAQSkZJRg==');

  const raw = parseDataUrl('iVBORw0KGgo=');
  assert.equal(raw.mimeType, 'image/png');
  assert.equal(raw.data, 'iVBORw0KGgo=');
});

test('buildStudySystemInstruction adapts to general and IT domains', () => {
  const itPrompt = buildStudySystemInstruction('it');
  const generalPrompt = buildStudySystemInstruction('general');
  assert.match(itPrompt, /Công nghệ Thông tin/);
  assert.match(generalPrompt, /đời sống và công việc/);
});
