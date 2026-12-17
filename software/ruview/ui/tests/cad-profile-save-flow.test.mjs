import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';

import { ObservatoryControlCenter, defaultSetupProfileDocument } from '../components/ObservatoryControlCenter.js';
import { RoomGeometryEditor } from '../components/RoomGeometryEditor.js';

test('CAD save sends edited floor references through the real services and reloads the API revision', async (t) => {
  // Only the HTTP boundary is synthetic; editor, save, service and JSON encoding run unchanged.
  let stored = {
    id: 'synthetic-room', label: 'Synthetic room', version: 1,
    revision_id: 'synthetic-room-v1', profile_sha256: '1'.repeat(64),
    document: defaultSetupProfileDocument(),
  };
  const originalMount = structuredClone(stored.document.receivers[0].position_m);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname;
    requests.push({ path, method: options.method });
    if (path === '/api/v1/experiments/setup-profiles/synthetic-room' && options.method === 'PUT') {
      const payload = JSON.parse(options.body);
      stored = {
        ...stored, ...payload, version: 2,
        revision_id: 'synthetic-room-v2', profile_sha256: '2'.repeat(64),
        mmwave_transform_sync: {
          status: 'skipped',
          reason: 'an active sealed setup or calibration session keeps its immutable geometry; create a new setup for this profile',
        },
      };
      return Response.json(stored);
    }
    if (path === '/api/v1/experiments/setup-profiles' && options.method === 'GET') {
      assert.equal(options.cache, 'no-store');
      return Response.json({ profiles: [stored] });
    }
    const responses = {
      '/api/v1/control-center/status': { nodes: [] },
      '/api/v1/experiments/runs': { runs: [] },
      '/api/v1/recording/list': { recordings: [] },
      '/api/v1/models': { models: [] },
      '/api/v1/benchmarks/catalog': {},
      '/api/v1/classification/calibration/availability': { available: false },
    };
    assert.ok(Object.hasOwn(responses, path), `Unexpected request: ${options.method} ${path}`);
    assert.equal(options.method, 'GET');
    return Response.json(responses[path]);
  });

  const center = new ObservatoryControlCenter({ querySelector() { return null; } });
  center._selectProfile(structuredClone(stored), { forceDraft: true });
  const editor = new RoomGeometryEditor({ innerHTML: '' }, {
    document: center.profileDraft,
    onSave: (document) => center._saveGeometryDocument(document),
  });
  for (const [index, value] of [[0, '1.25'], [1, '0'], [2, '1.75']]) {
    const input = { dataset: { cadCoordinate: `RX1_CALIBRATION.${index}` }, value };
    editor._handleFormChange({ target: {
      value,
      closest: (selector) => selector === '[data-cad-coordinate]' ? input : null,
    } });
  }
  assert.deepEqual(editor.document.receivers[0].calibration_position_m, [1.25, 0, 1.75]);
  assert.equal(requests.length, 0, 'Editing alone must not save');

  editor._handleClick({
    preventDefault() {},
    target: { closest: () => ({ dataset: { cadAction: 'save-positions' } }) },
  });
  assert.equal(center.busy, true);
  for (let attempt = 0; center.busy && attempt < 20; attempt++) await setImmediate();
  assert.equal(center.busy, false);
  assert.equal(center.error, '');
  assert.equal(center.profileDraftDirty, false);
  assert.equal(center.message, 'Profil gespeichert. Der laufende Messaufbau behält seine versiegelte Geometrie.');
  assert.deepEqual(stored.document.receivers[0].calibration_position_m, [1.25, 0, 1.75]);
  assert.deepEqual(stored.document.receivers[0].position_m, originalMount);
  assert.equal(requests.filter((request) => request.method === 'PUT').length, 1);

  const reopened = new ObservatoryControlCenter({ innerHTML: '' });
  reopened._mounted = true;
  await reopened.refresh();
  assert.equal(reopened.selectedProfile.revision_id, 'synthetic-room-v2');
  assert.deepEqual(reopened.profileDraft.receivers[0].calibration_position_m, [1.25, 0, 1.75]);
  assert.deepEqual(reopened.profileDraft.receivers[0].position_m, originalMount);
});
