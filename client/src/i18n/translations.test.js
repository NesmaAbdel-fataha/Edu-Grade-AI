import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { formatLocaleDate, formatLocaleNumber, localizeApiError, translate, translations } from './translations.js';

const require = createRequire(import.meta.url);
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

test('English and Arabic dictionaries have identical, non-empty keys', () => {
  const englishKeys = Object.keys(translations.en).sort();
  const arabicKeys = Object.keys(translations.ar).sort();
  assert.deepEqual(arabicKeys, englishKeys);
  for (const key of englishKeys) {
    assert.equal(typeof translations.ar[key], 'string', `Arabic translation missing for: ${key}`);
    assert.ok(translations.ar[key].trim(), `Arabic translation empty for: ${key}`);
  }
});

test('common interface labels translate both ways without changing technical content', () => {
  assert.equal(translate('Assessments', 'ar'), 'التقييمات');
  assert.equal(translate('التقييمات', 'en'), 'Assessments');
  assert.equal(translate('Max: 100 pts', 'ar'), 'الحد الأقصى: ١٠٠ درجة');
  assert.equal(translate('الحد الأقصى: ١٠٠ درجة', 'en'), 'Max: 100 pts');
  assert.equal(translate('3 assessments assigned to this classroom', 'ar'), 'تم تعيين ٣ تقييمات لهذا الفصل');
  assert.equal(translate('https://example.test', 'ar'), 'https://example.test');
  assert.equal(formatLocaleNumber(100, 'ar'), '١٠٠');
  assert.match(formatLocaleDate('2025-03-01T00:00:00.000Z', 'ar'), /٢٠٢٥/);
  assert.equal(localizeApiError({ response: { status: 429, data: { type: 'TOO_MANY_REQUESTS' } } }, 'ar').message, 'طلبات كثيرة جدًا');
  assert.equal(localizeApiError({ response: { status: 400, data: { message: 'Unmapped server detail' } } }, 'ar').message, 'طلب غير صالح');
});

test('static JSX interface text and accessibility labels have translation resources', () => {
  const exempt = new Set([
    'EduGrade', '-AI', 'EN', 'عربي', 'Gemini 3.5 Flash', 'KB',
    '••••••••', 'teacher@school.edu',
  ]);
  const sourceRoot = path.resolve('src');
  const files = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.(jsx|js)$/.test(file)) files.push(file);
    }
  };
  walk(sourceRoot);

  const missing = [];
  for (const file of files) {
    const ast = parser.parse(fs.readFileSync(file, 'utf8'), {
      sourceType: 'module',
      plugins: ['jsx'],
    });
    traverse(ast, {
      JSXText(nodePath) {
        const text = nodePath.node.value.replace(/\s+/g, ' ').trim();
        if (
          text.length > 1 &&
          !/^[\d\s%().,]+$/.test(text) &&
          text !== '404' &&
          !translations.en[text] &&
          !exempt.has(text)
        ) {
          missing.push(`${path.relative(sourceRoot, file)}: ${text}`);
        }
      },
      JSXAttribute(nodePath) {
        const name = nodePath.node.name?.name;
        const value = nodePath.node.value;
        if (
          [
            'aria-label',
            'aria-description',
            'title',
            'placeholder',
            'alt',
            'description',
            'label',
            'helperText',
            'emptyMessage',
            'successMessage',
            'errorMessage',
            'confirmText',
            'cancelText',
            'submitLabel',
            'buttonText',
            'tooltip',
            'loadingText',
          ].includes(name) &&
          value?.type === 'StringLiteral' &&
          !translations.en[value.value] &&
          !exempt.has(value.value)
        ) {
          missing.push(`${path.relative(sourceRoot, file)} ${name}: ${value.value}`);
        }
      },
    });
  }
  assert.deepEqual(missing, []);
});
