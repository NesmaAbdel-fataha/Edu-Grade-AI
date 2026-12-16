import assert from 'node:assert/strict';
import test from 'node:test';
import { StorageService } from './StorageService.js';
import { LocalStorageProvider } from './LocalStorageProvider.js';
import { SupabaseStorageProvider } from './SupabaseStorageProvider.js';

test('StorageService initializes local provider by default', () => {
  const service = new StorageService({ provider: 'local' });
  assert.equal(service.providerName, 'local');
  assert.equal(service.isCloud, false);
});

test('LocalStorageProvider uploads, reads, checks existence, and deletes a buffer', async () => {
  const provider = new LocalStorageProvider();
  const testBuffer = Buffer.from('student-paper-data-1234');
  const fileName = `paper_test_${Date.now()}.png`;

  const uploaded = await provider.upload({
    folder: 'student-papers',
    fileName,
    buffer: testBuffer,
    mimeType: 'image/png',
  });

  assert.equal(uploaded.fileName, fileName);
  assert.equal(uploaded.folder, 'student-papers');
  assert.equal(uploaded.size, testBuffer.length);

  const existsBefore = await provider.exists('student-papers', fileName);
  assert.equal(existsBefore, true);

  const readBuffer = await provider.read('student-papers', fileName);
  assert.deepEqual(readBuffer, testBuffer);

  const parsed = provider.parseKey(`student-papers/${fileName}`);
  assert.equal(parsed.folder, 'student-papers');
  assert.equal(parsed.fileName, fileName);

  await provider.delete('student-papers', fileName);
  const existsAfter = await provider.exists('student-papers', fileName);
  assert.equal(existsAfter, false);
});

test('LocalStorageProvider prevents path traversal', async () => {
  const provider = new LocalStorageProvider();
  assert.throws(
    () => provider.resolvePath('student-papers', '../../evil.png'),
    /traversal|Invalid file name/i
  );
});

test('SupabaseStorageProvider fails with configuration error when credentials missing', () => {
  assert.throws(
    () => new SupabaseStorageProvider({ supabaseUrl: '', supabaseKey: '' }),
    /Storage configuration error/i
  );
});

test('SupabaseStorageProvider interacts correctly with mocked Supabase client', async () => {
  let uploadedKey = null;
  let downloadedKey = null;
  let removedKey = null;

  const mockClient = {
    storage: {
      from: (bucket) => ({
        upload: async (key, buffer, options) => {
          uploadedKey = key;
          return { data: { path: key }, error: null };
        },
        download: async (key) => {
          downloadedKey = key;
          return {
            data: {
              arrayBuffer: async () => Buffer.from('mock-supabase-bytes'),
            },
            error: null,
          };
        },
        remove: async (keys) => {
          removedKey = keys[0];
          return { data: {}, error: null };
        },
        createSignedUrl: async (key, expiresIn) => {
          return { data: { signedUrl: `https://mock.supabase.co/sign/${key}?token=xyz` }, error: null };
        },
        createSignedUploadUrl: async (key) => {
          return { data: { signedUrl: `https://mock.supabase.co/upload/${key}`, token: 'upload-token', path: key }, error: null };
        },
      }),
    },
  };

  const provider = new SupabaseStorageProvider({ client: mockClient, bucket: 'test-bucket' });
  assert.equal(provider.name, 'supabase');

  const uploadResult = await provider.upload({
    folder: 'assessment-exams',
    fileName: 'exam-123.pdf',
    buffer: Buffer.from('pdf-data'),
    mimeType: 'application/pdf',
  });

  assert.equal(uploadedKey, 'assessment-exams/exam-123.pdf');
  assert.equal(uploadResult.key, 'assessment-exams/exam-123.pdf');

  const bytes = await provider.read('assessment-exams/exam-123.pdf');
  assert.equal(downloadedKey, 'assessment-exams/exam-123.pdf');
  assert.equal(bytes.toString(), 'mock-supabase-bytes');

  const signedUrl = await provider.getSignedUrl('assessment-exams/exam-123.pdf', null, 1800);
  assert.match(signedUrl, /token=xyz/);

  const uploadUrl = await provider.createSignedUploadUrl({ folder: 'assessment-exams', fileName: 'exam-456.pdf' });
  assert.equal(uploadUrl.directUpload, true);
  assert.match(uploadUrl.uploadUrl, /upload\/assessment-exams\/exam-456\.pdf/);

  await provider.delete('assessment-exams/exam-123.pdf');
  assert.equal(removedKey, 'assessment-exams/exam-123.pdf');
});

test('SupabaseStorageProvider rejects unapproved storage folders and invalid filenames', async () => {
  const mockClient = { storage: { from: () => ({}) } };
  const provider = new SupabaseStorageProvider({ client: mockClient, bucket: 'test-bucket' });

  // Unapproved folder
  assert.throws(
    () => provider.parseKey('unapproved-folder/test.pdf'),
    /Invalid or unapproved storage folder/i
  );
  await assert.rejects(
    provider.upload({ folder: 'unapproved-folder', fileName: 'test.pdf', buffer: Buffer.from('data'), mimeType: 'application/pdf' }),
    /Invalid or unapproved storage folder/i
  );
  await assert.rejects(
    provider.createSignedUploadUrl({ folder: 'unapproved-folder', fileName: 'test.pdf' }),
    /Invalid or unapproved storage folder/i
  );

  // Path traversal and unsafe filenames
  assert.throws(
    () => provider.parseKey('student-papers/../../evil.png'),
    /path traversal|Invalid file name/i
  );
  await assert.rejects(
    provider.upload({ folder: 'student-papers', fileName: '../evil.png', buffer: Buffer.from('data'), mimeType: 'image/png' }),
    /path traversal|Invalid file name/i
  );
  await assert.rejects(
    provider.createSignedUploadUrl({ folder: 'student-papers', fileName: 'foo/bar.png' }),
    /path traversal|Invalid file name/i
  );
});

test('SupabaseStorageProvider handles signed-upload URL creation failures gracefully', async () => {
  const failingClient = {
    storage: {
      from: () => ({
        createSignedUploadUrl: async () => ({ data: null, error: { message: 'Upload service unavailable' } }),
      }),
    },
  };
  const provider = new SupabaseStorageProvider({ client: failingClient, bucket: 'test-bucket' });

  await assert.rejects(
    provider.createSignedUploadUrl({ folder: 'student-papers', fileName: 'paper_1_1.png' }),
    (err) => err.statusCode === 502 && err.type === 'STORAGE_UPLOAD_URL_ERROR' && /Upload service unavailable/.test(err.message)
  );

  const missingUrlClient = {
    storage: {
      from: () => ({
        createSignedUploadUrl: async () => ({ data: { signedUrl: null }, error: null }),
      }),
    },
  };
  const provider2 = new SupabaseStorageProvider({ client: missingUrlClient, bucket: 'test-bucket' });

  await assert.rejects(
    provider2.createSignedUploadUrl({ folder: 'student-papers', fileName: 'paper_1_1.png' }),
    (err) => err.statusCode === 502 && err.type === 'STORAGE_UPLOAD_URL_ERROR'
  );

  const throwingClient = {
    storage: {
      from: () => ({
        createSignedUploadUrl: async () => { throw new Error('Network failure'); },
      }),
    },
  };
  const provider3 = new SupabaseStorageProvider({ client: throwingClient, bucket: 'test-bucket' });

  await assert.rejects(
    provider3.createSignedUploadUrl({ folder: 'student-papers', fileName: 'paper_1_1.png' }),
    (err) => err.statusCode === 502 && err.type === 'STORAGE_UPLOAD_URL_ERROR' && /Network failure/.test(err.message)
  );
});

