import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  MMWAVE_REJECTION_VISIBLE_MS,
  MMWAVE_STATUS_FRESH_MS,
  MMWAVE_DEBUG_HARDWARE_VISIBILITY_KEY,
  MmwaveDebugView,
  mmwavePositionToScene,
  normalizeMmwaveDebugStatus,
  normalizeRxDebugState,
  receiverDisplayLabel,
  readMmwaveDebugHardwareVisibility,
  roomPositionToScene,
  saveMmwaveDebugHardwareVisibility,
} from '../components/MmwaveDebugView.js';
import { displayCoordinatesForRoom } from '../components/gaussian-splats.js';

const room = [4.02, 2.59, 3.44];

test('missing or forbidden radar endpoint does not label a responding host offline', () => {
  const elements = new Map();
  const container = { querySelector(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      textContent: '', dataset: {}, classList: { remove() {}, add() {} }, closest() { return null; },
    });
    return elements.get(selector);
  } };
  const view = new MmwaveDebugView(container);
  view._mounted = true;
  view._refreshConfiguredGeometry = () => {};
  view._renderMarkers = () => {};
  for (const [code, expected] of [[404, /Radar-Dienst in diesem Host nicht verfügbar/], [403, /Zugriff auf den Radar-Dienst gesperrt/], [500, /Radar-Status: HTTP 500/]]) {
    view.setStatusError('Status request failed', code);
    assert.match(container.querySelector('[data-mmwave-debug="overlay"]').textContent, expected);
    assert.doesNotMatch(container.querySelector('[data-mmwave-debug="state"]').textContent, /SERVER OFFLINE/);
    assert.equal(view.status.accepted, false);
    assert.equal(view.status.targetPositionMm, null);
  }
  view.setStatusError('Network unreachable');
  assert.equal(container.querySelector('[data-mmwave-debug="state"]').textContent, 'SERVER OFFLINE');
  assert.match(container.querySelector('[data-mmwave-debug="overlay"]').textContent, /Server nicht erreichbar/);
});

test('debug normalization selects one sensor by node_id without combining equal slots', () => {
  const envelope = {
    sensors: [
      { configured_node_id: 'MMWAVE1', state: 'valid', target_count: 1, target_position_mm: [100, 200], packet_age_ms: 1, room_dimensions_m: room, targets: [{ target_slot: 1, inside_room: true, position_mm: [100, 200] }] },
      { configured_node_id: 'MMWAVE2', state: 'valid', target_count: 1, target_position_mm: [3000, 2000], packet_age_ms: 1, room_dimensions_m: room, targets: [{ target_slot: 1, inside_room: true, position_mm: [3000, 2000] }] },
    ],
  };

  assert.deepEqual(normalizeMmwaveDebugStatus(envelope, Date.now(), 'MMWAVE1').targetPositionMm, [100, 200]);
  assert.deepEqual(normalizeMmwaveDebugStatus(envelope, Date.now(), 'MMWAVE2').targetPositionMm, [3000, 2000]);
});

test('debug view does not render primary packets as an absent secondary sensor', () => {
  const primary = {
    node_id: 'MMWAVE1',
    state: 'valid',
    target_count: 1,
    target_position_mm: [100, 200],
    packet_age_ms: 1,
  };

  const missing = normalizeMmwaveDebugStatus({ sensors: [primary] }, Date.now(), 'MMWAVE2');
  assert.equal(missing.state, 'disconnected');
  assert.equal(missing.accepted, false);
  assert.equal(missing.targetPositionMm, null);
  assert.match(missing.reason, /MMWAVE2/);
});

test('room coordinates use the current UI orientation and stay centered', () => {
  assert.deepEqual(roomPositionToScene([0, 0, 0], room), [2.01, 0, -1.72]);
  assert.deepEqual(roomPositionToScene(room, room), [-2.01, 2.59, 1.72]);

  const sourcePosition = [0.75, 1.2, 2.1];
  const displayPosition = displayCoordinatesForRoom(sourcePosition, room);
  assert.deepEqual(roomPositionToScene(sourcePosition, room), [
    displayPosition[0] - room[0] / 2,
    displayPosition[1],
    displayPosition[2] - room[2] / 2,
  ]);
});

test('fresh single mmWave target becomes the valid reference marker', () => {
  const state = normalizeMmwaveDebugStatus({
    state: 'valid',
    room_dimensions_m: room,
    receiver_positions_m: [[0, 0.5, 0.28], [4.02, 0.87, 0.97]],
    target_count: 1,
    target_raw_position_mm: [0, 1580],
    target_position_mm: [2010, 1720],
    packet_age_ms: MMWAVE_STATUS_FRESH_MS,
    mounting_position_m: [0, 1.2, 1.72],
  }, 1000);

  assert.equal(state.accepted, true);
  assert.deepEqual(state.targetRawPositionMm, [0, 1580]);
  assert.deepEqual(state.targetPositionMm, [2010, 1720]);
  assert.deepEqual(state.diagnosticRawPositionMm, [0, 1580]);
  assert.deepEqual(state.diagnosticRoomPositionMm, [2010, 1720]);
  assert.ok(Math.abs(state.diagnosticScenePositionM[0]) < 1e-12);
  assert.deepEqual(state.diagnosticScenePositionM.slice(1), [0.08, 0]);
  assert.deepEqual(state.mountingPositionM, [0, 1.2, 1.72]);
  assert.deepEqual(state.receiverPositionsM, [[0, 0.5, 0.28], [4.02, 0.87, 0.97]]);
  assert.equal(state.rejectionVisible, false);
});

test('no target or stale target never produces a valid radar marker', () => {
  const noTarget = normalizeMmwaveDebugStatus({
    state: 'no_target',
    target_count: 0,
    target_position_mm: [2010, 1720],
    packet_age_ms: 20,
  });
  const stale = normalizeMmwaveDebugStatus({
    state: 'valid',
    room_dimensions_m: room,
    target_count: 1,
    target_position_mm: [2010, 1720],
    packet_age_ms: MMWAVE_STATUS_FRESH_MS + 1,
  });

  assert.equal(noTarget.accepted, false);
  assert.equal(noTarget.targetPositionMm, null);
  assert.equal(stale.accepted, false);
});

test('recent room-bounds rejects retain their diagnostic position', () => {
  const typed = normalizeMmwaveDebugStatus({
    state: 'valid',
    room_dimensions_m: room,
    target_count: 1,
    target_position_mm: [2010, 1720],
    packet_age_ms: 40,
    last_rejection: {
      category: 'room_bounds',
      reason: 'target [6162, 3665] mm is outside room',
      raw_position_mm: [365, 4112],
      position_mm: [6162, 3665],
      age_ms: MMWAVE_REJECTION_VISIBLE_MS,
    },
  });
  const legacy = normalizeMmwaveDebugStatus({
    last_rejection: {
      category: 'room_bounds',
      reason: 'target [4078, 2831] mm is outside room',
      age_ms: 10,
    },
  });

  assert.equal(typed.rejectionVisible, true);
  assert.deepEqual(typed.rejectedRawPositionMm, [365, 4112]);
  assert.deepEqual(typed.rejectedPositionMm, [6162, 3665]);
  assert.deepEqual(typed.diagnosticRawPositionMm, [365, 4112]);
  assert.deepEqual(typed.diagnosticRoomPositionMm, [6162, 3665]);
  assert.deepEqual(typed.diagnosticScenePositionM, [-4.152, 0.1, 1.945]);
  assert.equal(legacy.rejectionVisible, true);
  assert.deepEqual(legacy.rejectedPositionMm, [4078, 2831]);
});

test('all fresh outside-room targets retain positions beyond the room walls', () => {
  const state = normalizeMmwaveDebugStatus({
    state: 'invalid',
    room_dimensions_m: room,
    packet_age_ms: 40,
    targets: [
      { slot: 1, inside_room: false, raw_position_mm: [365, 4112], position_mm: [6162, 3665] },
      { slot: 2, inside_room: false, raw_position_mm: [-200, 900], position_mm: [-250, 900] },
    ],
  });

  assert.equal(state.rejectionVisible, true);
  assert.equal(state.label, 'OUTSIDE ROOM');
  assert.equal(state.outsideTargets.length, 2);
  assert.deepEqual(
    state.outsideTargets.map((target) => mmwavePositionToScene(target.positionMm, room, 0.1)),
    [[-4.152, 0.1, 1.945], [2.26, 0.1, -0.82]],
  );
});

test('old rejects disappear from the viewport after their diagnostic TTL', () => {
  const state = normalizeMmwaveDebugStatus({
    last_rejection: {
      category: 'room_bounds',
      reason: 'target [6162, 3665] mm is outside room',
      age_ms: MMWAVE_REJECTION_VISIBLE_MS + 1,
    },
  });
  assert.equal(state.rejectionVisible, false);
  assert.equal(state.rejectedPositionMm, null);
  assert.equal(state.rejectedRawPositionMm, null);
});

test('simulated frames cannot create an RX/CSI marker', () => {
  const state = normalizeRxDebugState({
    source: 'simulated',
    _simulated: true,
    room_dimensions: room,
    position_estimate: { state: 'position', coordinates_m: [2, 1, 1.7], point_id: 'P05' },
  }, 1000, 1200);
  assert.equal(state.simulated, true);
  assert.equal(state.validPosition, false);
  assert.equal(state.coordinates, null);
});

test('fresh live RX position is independent from the radar marker', () => {
  const state = normalizeRxDebugState({
    source: 'esp32',
    room_dimensions: room,
    nodes: [{ node_id: 1, position: [0, 1, 0] }],
    position_estimate: { state: 'position', coordinates_m: [2.4, 0, 1.9], point_id: 'P05' },
  }, 1000, 1200);
  assert.equal(state.validPosition, true);
  assert.deepEqual(state.coordinates, [2.4, 0, 1.9]);
  assert.deepEqual(state.nodes[0].position, [0, 1, 0]);
});

test('receiver labels do not duplicate an existing RX prefix', () => {
  assert.equal(receiverDisplayLabel('RX1'), 'RX1');
  assert.equal(receiverDisplayLabel('RXRX2'), 'RX2');
  assert.equal(receiverDisplayLabel(3), 'RX3');
  assert.equal(receiverDisplayLabel('unknown', 3), 'RX4');
});

test('RX/TX visibility preference survives a page reload', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  assert.equal(readMmwaveDebugHardwareVisibility(storage), false);
  saveMmwaveDebugHardwareVisibility(true, storage);
  assert.equal(values.get(MMWAVE_DEBUG_HARDWARE_VISIBILITY_KEY), 'true');
  assert.equal(readMmwaveDebugHardwareVisibility(storage), true);
  saveMmwaveDebugHardwareVisibility(false, storage);
  assert.equal(readMmwaveDebugHardwareVisibility(storage), false);
});

test('debug component keeps the source legend explicit', () => {
  const source = readFileSync(new URL('../components/MmwaveDebugView.js', import.meta.url), 'utf8');
  assert.match(source, /class="mmwave-assistant sensing-mmwave-debug"/);
  assert.match(source, /data-mmwave-debug-visual="samaritan-v2"/);
  assert.match(source, /class="mmwave-assistant-header sensing-mmwave-debug-header"/);
  assert.match(source, /data-mmwave-debug-hardware/);
  assert.match(source, /RX\/TX anzeigen/);
  assert.match(source, /getSetupGeometry/);
  assert.match(source, /_configuredGeometry/);
  assert.match(source, /mmWave · Ground Truth/);
  assert.match(source, /RX\/CSI · WiFi-Schätzung/);
  assert.match(source, /Radar verworfen · außerhalb Raum/);
  assert.match(source, /Draufsicht/);
  assert.match(source, /keine Fusion/);
  assert.match(source, /createMarkerLabel\(this\.nodeId, HARDWARE_GREY/);
  assert.doesNotMatch(source, /createMarkerLabel\('MMWAVE1', HARDWARE_GREY/);
  assert.match(source, /createRadarTargetFrame\(THREE, MMWAVE_FRAME_COLORS\.yellow\)/);
  assert.match(source, /receiverIdentity\(node\.id\)/);
  assert.match(source, /createMarkerLabel\(identity\?\.id \|\| 'RX\?'/);
  assert.match(source, /createMarkerLabel\('TX1'/);
  assert.doesNotMatch(source, /PlaneGeometry|CylinderGeometry|ConeGeometry|TorusGeometry/);
  assert.doesNotMatch(source, /0xffa62b|0x2dd4e8|0x7dd3fc/);
  assert.doesNotMatch(source, /children\[1\]\.scale/);
  assert.equal(typeof MmwaveDebugView, 'function');
});
