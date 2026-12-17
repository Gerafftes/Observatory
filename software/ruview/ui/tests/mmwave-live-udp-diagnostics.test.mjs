import assert from 'node:assert/strict';
import test from 'node:test';
import { MmwaveCalibrationAssistant, mmwaveConnectionHint, mmwaveTransportDiagnostic } from '../components/MmwaveCalibrationAssistant.js';
import { normalizeMmwaveDebugStatus } from '../components/MmwaveDebugView.js';

const status = {
  state: 'no_target', packets_received: 42, packet_age_ms: 1000,
  node_control: { reachable: false, last_error_kind: 'timeout' },
  connection: { hint: 'Kein Radar-Knoten erreichbar. Stromversorgung und gemeinsames WLAN prüfen.' },
};

test('fresh parsed radar packets remain visibly live when HTTP diagnostics fail', () => {
  const assistant = new MmwaveCalibrationAssistant({});
  for (const state of ['no_target', 'valid']) {
    const live = { ...status, state };
    const diagnostic = mmwaveTransportDiagnostic(live);
    assert.equal(diagnostic.state, 'streaming');
    assert.match(diagnostic.message, /Radar-UDP-Empfang aktiv/);
    assert.match(diagnostic.message, /HTTP-Diagnose nicht verfügbar/);
    const facts = assistant._transportFacts(live);
    const debug = normalizeMmwaveDebugStatus(live);
    for (const text of [facts, debug.reason]) {
      assert.match(text, /Radar-UDP-Empfang aktiv/);
      assert.doesNotMatch(text, /Kein Radar-Knoten erreichbar|Stromversorgung/);
    }
    assert.match(facts, /Status|timeout/);
  }
});

test('missing, stale, or unparsed packets keep failure guidance', () => {
  for (const change of [
    { packets_received: 0 }, { packet_age_ms: null },
    { packet_age_ms: -1 }, { packet_age_ms: 1001 },
    { state: 'disconnected' }, { state: 'invalid' },
  ]) {
    const offline = { ...status, ...change };
    assert.equal(mmwaveConnectionHint(offline), status.connection.hint);
    assert.equal(mmwaveTransportDiagnostic(offline).state, 'unavailable');
    assert.match(normalizeMmwaveDebugStatus(offline).reason, /Kein Radar-Knoten erreichbar/);
  }
});
