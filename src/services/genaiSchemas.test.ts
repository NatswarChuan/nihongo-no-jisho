import test from 'node:test';
import assert from 'node:assert/strict';
import { ThinkingLevel, Type } from '@google/genai';
import { DEFAULT_ANALYSIS_FILTERS } from '../types/dictionary';
import { entrySatisfiesFilters } from '../utils/japanese';
import {
  HANDWRITING_SCHEMA,
  OCR_SCHEMA,
  STUDY_ENTRY_SCHEMA,
  buildCompactJsonTemplate,
  buildStudyEntrySchema,
  buildStudySystemInstruction,
  parseDataUrl,
  selectGemmaMaxOutputTokens,
  selectGemmaThinkingLevel,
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

test('buildStudyEntrySchema omits unchecked sections to keep payload minimal and fast', () => {
  const fastSchema = buildStudyEntrySchema(DEFAULT_ANALYSIS_FILTERS);
  assert.ok(fastSchema.properties?.tu_tieng_nhat);
  assert.ok(fastSchema.properties?.nghia_tieng_viet);
  assert.equal(fastSchema.properties?.chia_the, undefined);
  assert.equal(fastSchema.properties?.tach_tu_vung, undefined);
  assert.equal(fastSchema.properties?.ngu_phap, undefined);
  assert.equal(fastSchema.properties?.giai_thich, undefined);
  assert.equal(fastSchema.properties?.vi_du, undefined);
  assert.equal(fastSchema.properties?.cum_tu_luyen_viet, undefined);

  const customSchema = buildStudyEntrySchema({
    ...DEFAULT_ANALYSIS_FILTERS,
    chia_the: true,
    ngu_phap: true,
  });
  assert.equal(customSchema.properties?.chia_the?.type, Type.ARRAY);
  assert.equal(customSchema.properties?.ngu_phap?.type, Type.ARRAY);
  assert.equal(customSchema.properties?.tach_tu_vung, undefined);
  assert.equal(customSchema.properties?.giai_thich, undefined);
  assert.equal(customSchema.properties?.vi_du, undefined);
  assert.equal(customSchema.properties?.cum_tu_luyen_viet, undefined);
});

test('selectGemmaThinkingLevel only emits Gemma 4 supported tiers (MINIMAL or HIGH)', () => {
  for (let count = 0; count <= 6; count += 1) {
    const level = selectGemmaThinkingLevel(count);
    assert.ok(
      level === ThinkingLevel.MINIMAL || level === ThinkingLevel.HIGH,
      `Unexpected Gemma 4 thinkingLevel: ${level}`
    );
  }
  assert.equal(selectGemmaThinkingLevel(0), ThinkingLevel.MINIMAL);
  assert.equal(selectGemmaThinkingLevel(2), ThinkingLevel.MINIMAL);
  assert.equal(selectGemmaThinkingLevel(3), ThinkingLevel.HIGH);
  assert.equal(selectGemmaThinkingLevel(6), ThinkingLevel.HIGH);
});

test('selectGemmaMaxOutputTokens caps token budget tightly for fast and deep lookups', () => {
  assert.equal(selectGemmaMaxOutputTokens(0, ThinkingLevel.MINIMAL), 1024);
  assert.equal(selectGemmaMaxOutputTokens(2, ThinkingLevel.MINIMAL), 2048);
  assert.equal(selectGemmaMaxOutputTokens(3, ThinkingLevel.HIGH), 3072);
  assert.equal(selectGemmaMaxOutputTokens(6, ThinkingLevel.HIGH), 4096);
});

test('buildCompactJsonTemplate returns valid JSON containing only selected filter keys', () => {
  const minimalObj = JSON.parse(buildCompactJsonTemplate(DEFAULT_ANALYSIS_FILTERS)) as Record<
    string,
    unknown
  >;
  assert.ok(minimalObj.tu_tieng_nhat);
  assert.equal(minimalObj.chia_the, undefined);
  assert.equal(minimalObj.giai_thich, undefined);

  const customObj = JSON.parse(
    buildCompactJsonTemplate({
      ...DEFAULT_ANALYSIS_FILTERS,
      giai_thich_n5: true,
      vi_du: true,
    })
  ) as Record<string, unknown>;
  assert.ok(Array.isArray(customObj.giai_thich));
  assert.ok(Array.isArray(customObj.vi_du));
  assert.equal(customObj.ngu_phap, undefined);
});

test('entrySatisfiesFilters invalidates cache when user enables a filter missing from cached entry', () => {
  const fastEntry = {
    tu_tieng_nhat: '女優',
    cach_doc: 'じょゆう',
    am_han_viet: 'NỮ ƯU',
    nghia_tieng_viet: 'Nữ diễn viên',
    giai_thich: [],
    bo_loc_ap_dung: [],
  };

  assert.equal(entrySatisfiesFilters(fastEntry, DEFAULT_ANALYSIS_FILTERS), true);
  assert.equal(
    entrySatisfiesFilters(fastEntry, { ...DEFAULT_ANALYSIS_FILTERS, vi_du: true }),
    false
  );
  assert.equal(
    entrySatisfiesFilters(
      { ...fastEntry, bo_loc_ap_dung: ['vi_du', 'chia_the'] },
      { ...DEFAULT_ANALYSIS_FILTERS, vi_du: true }
    ),
    true
  );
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

test('buildStudySystemInstruction adapts to general, IT domains, and selected filters', () => {
  const itPrompt = buildStudySystemInstruction('it', DEFAULT_ANALYSIS_FILTERS);
  const generalPrompt = buildStudySystemInstruction('general', {
    ...DEFAULT_ANALYSIS_FILTERS,
    chia_the: true,
    ngu_phap: true,
  });
  assert.match(itPrompt, /Công nghệ Thông tin/);
  assert.match(itPrompt, /KHÔNG sinh thêm bảng chia thể/);
  assert.match(generalPrompt, /học tập và đời sống/);
  assert.match(generalPrompt, /chia_the/);
  assert.match(generalPrompt, /ngu_phap/);
  assert.doesNotMatch(generalPrompt, /- giai_thich:/);
});
