import { deviceColor, deviceIdentity } from '../device-identity.js';

const VIEWBOX = Object.freeze({
  width: 980,
  height: 600,
  plot: { x: 92, y: 62, width: 700, height: 420 },
});

const DEFAULT_ROOM = [4.02, 2.59, 3.44];
export const DEFAULT_SENSOR_MOUNT_RADIUS_M = 0.5;
export const MAX_SENSOR_MOUNT_RADIUS_M = 5;
export const MMWAVE_ID = 'MMWAVE1';
export const MMWAVE_IDS = Object.freeze(['MMWAVE1', 'MMWAVE2']);
const MMWAVE_COLORS = Object.freeze({ MMWAVE1: '#a86512', MMWAVE2: '#087f8c' });
export const MMWAVE_SENSOR = 'HLK-LD2450';
export const DEFAULT_MMWAVE_POSITION_M = Object.freeze([0.0, 1.2, 1.72]);
export const MMWAVE_HORIZONTAL_FOV_DEG = 120;
export const MMWAVE_MAX_RANGE_M = 6;
const EDITABLE_IDS = ['TX', 'RX1', 'RX2', 'RX3', 'RX4', ...MMWAVE_IDS];
const CALIBRATION_DEVICE_IDS = ['TX', 'RX1', 'RX2', 'RX3', 'RX4'];
const CALIBRATION_IDS = CALIBRATION_DEVICE_IDS.map((id) => `${id}_CALIBRATION`);
const WALL_IDS = ['WALL_X0', 'WALL_XMAX', 'WALL_Z0', 'WALL_ZMAX'];
const ACCEPTANCE_POINT_ID = /^[AJ][0-9]{2,}$/;
const PLACEMENT_EPSILON = 0.000001;

const WALL_LABELS = Object.freeze({
  WALL_X0: 'Wand links (X = 0)',
  WALL_XMAX: 'Wand rechts (X = L)',
  WALL_Z0: 'Wand oben (Z = 0)',
  WALL_ZMAX: 'Wand unten (Z = B)',
});

function escapeHTML(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function numberValue(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clone(value) {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));
}

function vector3(value, fallback = [0, 0, 0]) {
  return [0, 1, 2].map((index) => numberValue(value?.[index], fallback[index]));
}

function roomDimensions(document) {
  const room = vector3(document?.room_dimensions_m, DEFAULT_ROOM);
  return room.map((value, index) => value > 0 ? value : DEFAULT_ROOM[index]);
}

function defaultMmwavePosition(document) {
  const room = roomDimensions(document);
  return [
    DEFAULT_MMWAVE_POSITION_M[0],
    Math.min(DEFAULT_MMWAVE_POSITION_M[1], room[1]),
    Math.min(DEFAULT_MMWAVE_POSITION_M[2], room[2]),
  ];
}

export function mmwaveSensors(document) {
  if (Array.isArray(document?.mmwave_sensors)) {
    return document.mmwave_sensors.map((sensor) => (
      sensor?.node_id === 'MMWAVE1' && document?.mmwave
        ? { ...sensor, ...document.mmwave, node_id: 'MMWAVE1' }
        : sensor
    ));
  }
  return document?.mmwave ? [{ node_id: 'MMWAVE1', ...document.mmwave }] : [];
}

export function mmwaveSensor(document, nodeId = MMWAVE_ID) {
  return mmwaveSensors(document).find((sensor) => sensor?.node_id === nodeId) || null;
}

export function mmwaveMountingPosition(document, nodeId = MMWAVE_ID) {
  return vector3(mmwaveSensor(document, nodeId)?.mounting_position_m, defaultMmwavePosition(document));
}

function calibrationDeviceId(id) {
  return CALIBRATION_IDS.includes(id) ? id.replace(/_CALIBRATION$/, '') : null;
}

function calibrationPositionValue(document, deviceId) {
  if (deviceId === 'TX') return document?.transmitter?.calibration_position_m;
  return document?.receivers?.find((receiver) => receiver.id === deviceId)?.calibration_position_m;
}

function hasCalibrationPosition(document, deviceId) {
  return finitePosition(calibrationPositionValue(document, deviceId));
}

function calibrationPosition(document, deviceId) {
  const devicePosition = entityPosition(document, deviceId);
  const explicit = calibrationPositionValue(document, deviceId);
  return hasCalibrationPosition(document, deviceId) ? vector3(explicit) : devicePosition;
}

function calibrationEntities(document) {
  return CALIBRATION_DEVICE_IDS.map((deviceId) => ({
    id: `${deviceId}_CALIBRATION`,
    deviceId,
    role: 'calibration',
    explicit: hasCalibrationPosition(document, deviceId),
    position_m: calibrationPosition(document, deviceId),
  }));
}

function selectableLabel(id) {
  const deviceId = calibrationDeviceId(id);
  const label = deviceIdentity(deviceId || id)?.id || deviceId || wallLabel(id);
  return deviceId ? `${label} Kalibrierstandpunkt` : label;
}

function acceptancePoints(document) {
  return Array.isArray(document?.acceptance_points) ? document.acceptance_points : [];
}

function acceptancePoint(document, id) {
  if (typeof id !== 'string' || !ACCEPTANCE_POINT_ID.test(id)) return undefined;
  return acceptancePoints(document).find((point) => point?.id === id);
}

function positionInRoom(position, room) {
  return Array.isArray(position) && position.length === 3
    && [0, 1, 2].every((axis) => Number.isFinite(position[axis]) && position[axis] >= 0 && position[axis] <= room[axis]);
}

function deviceLegendItem(id) {
  const identity = deviceIdentity(id);
  const label = identity?.id || id;
  const colorStyle = ` style="--device-color:${MMWAVE_COLORS[id] || deviceColor(id)}"`;
  return `<span class="occ-cad-legend-item"><i class="occ-cad-swatch occ-cad-swatch-${id.toLowerCase()}"${colorStyle} aria-hidden="true"></i>${escapeHTML(label)}</span>`;
}

export function sensorMountRadius(document) {
  const value = Number(document?.sensor_mount_radius_m);
  return Number.isFinite(value) && value >= 0
    ? Math.min(value, MAX_SENSOR_MOUNT_RADIUS_M)
    : DEFAULT_SENSOR_MOUNT_RADIUS_M;
}

/**
 * Keep the historical exterior-radius behavior unless a profile explicitly
 * opts the mmWave mount into the room interior only.
 */
export function mmwaveExteriorAllowed(document, nodeId = MMWAVE_ID) {
  return mmwaveSensor(document, nodeId)?.allow_exterior !== false;
}

function sensorMountRadiusForEntity(document, id) {
  return acceptancePoint(document, id) || (MMWAVE_IDS.includes(id) && !mmwaveExteriorAllowed(document, id))
    ? 0
    : sensorMountRadius(document);
}

export function sensorOutsideDistance(position, room) {
  const dimensions = vector3(room, DEFAULT_ROOM);
  const x = numberValue(position?.[0]);
  const z = numberValue(position?.[2]);
  const dx = x < 0 ? -x : Math.max(0, x - dimensions[0]);
  const dz = z < 0 ? -z : Math.max(0, z - dimensions[2]);
  return Math.hypot(dx, dz);
}

function sensorPositionWithinBounds(position, room, radius) {
  return numberValue(position?.[1]) >= 0
    && numberValue(position?.[1]) <= room[1]
    && sensorOutsideDistance(position, room) <= radius + 0.000001;
}

function entityPosition(document, id) {
  const point = acceptancePoint(document, id);
  if (point) return vector3(point.coordinates_m);
  const deviceId = calibrationDeviceId(id);
  if (deviceId) return calibrationPosition(document, deviceId);
  if (id === 'TX') return vector3(document?.transmitter?.position_m);
  if (MMWAVE_IDS.includes(id)) return mmwaveMountingPosition(document, id);
  return vector3(document?.receivers?.find((receiver) => receiver.id === id)?.position_m);
}

function updateEntityPosition(document, id, position) {
  const next = clone(document || {});
  const point = acceptancePoint(next, id);
  if (point) {
    point.coordinates_m = [...position];
    return next;
  }
  const deviceId = calibrationDeviceId(id);
  if (deviceId === 'TX') {
    next.transmitter = {
      ...(next.transmitter || { id: 'TX', node_id: 'TX1' }),
      node_id: 'TX1',
      calibration_position_m: [...position],
    };
  } else if (deviceId) {
    next.receivers = (next.receivers || []).map((receiver) => receiver.id === deviceId
      ? { ...receiver, node_id: deviceId, calibration_position_m: [...position] }
      : receiver);
  } else if (id === 'TX') {
    next.transmitter = {
      ...(next.transmitter || { id: 'TX', node_id: 'TX1' }),
      node_id: 'TX1',
      position_m: [...position],
    };
  } else if (MMWAVE_IDS.includes(id)) {
    const sensors = mmwaveSensors(next).map((sensor) => ({ ...sensor }));
    const index = sensors.findIndex((sensor) => sensor.node_id === id);
    const updated = {
      ...(index >= 0 ? sensors[index] : { node_id: id, sensor: MMWAVE_SENSOR, mounting_revision: 'draft' }),
      mounting_position_m: [...position],
    };
    if (index >= 0) sensors[index] = updated;
    else sensors.push(updated);
    next.mmwave_sensors = sensors;
    if (id === 'MMWAVE1') next.mmwave = { ...updated };
  } else {
    next.receivers = (next.receivers || []).map((receiver) => receiver.id === id
      ? { ...receiver, node_id: id, position_m: [...position] }
      : receiver);
  }
  return next;
}

function updateRoomDimensions(document, dimensions) {
  const next = clone(document || {});
  next.room_dimensions_m = [...dimensions];
  return next;
}

export function planDistance(first, second) {
  return Math.hypot(
    numberValue(first?.[0]) - numberValue(second?.[0]),
    numberValue(first?.[2]) - numberValue(second?.[2]),
  );
}

function finitePosition(value) {
  return Array.isArray(value)
    && value.length === 3
    && value.every((coordinate) => Number.isFinite(Number(coordinate)));
}

function roomCorners(room) {
  return [
    [0, 0],
    [room[0], 0],
    [room[0], room[2]],
    [0, room[2]],
  ];
}

function normalizeRadians(angle) {
  const fullTurn = Math.PI * 2;
  return ((angle % fullTurn) + fullTurn) % fullTurn;
}

function normalizeSignedDegrees(angle) {
  return ((angle + 180) % 360 + 360) % 360 - 180;
}

export function mmwaveYawMdeg(document, nodeId = MMWAVE_ID) {
  const value = Number(mmwaveSensor(document, nodeId)?.yaw_mdeg);
  return Number.isInteger(value) && value >= -360000 && value <= 360000 ? value : 0;
}

export function mmwaveYawToReceiverMdeg(document, receiverId = 'RX1', nodeId = MMWAVE_ID) {
  const receiver = document?.receivers?.find((candidate) => candidate.id === receiverId);
  const position = receiver?.position_m;
  if (!Array.isArray(position) || position.length !== 3) return null;
  return mmwaveYawToPointMdeg(document, position, nodeId);
}

export function mmwaveYawToPointMdeg(document, position, nodeId = MMWAVE_ID) {
  const mounting = mmwaveMountingPosition(document, nodeId);
  const deltaX = Number(position[0]) - Number(mounting[0]);
  const deltaZ = Number(position[2]) - Number(mounting[2]);
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaZ) || Math.hypot(deltaX, deltaZ) < 0.001) {
    return null;
  }
  const yawDegrees = (Math.atan2(deltaZ, deltaX) * 180 / Math.PI + 360) % 360;
  return Math.round(yawDegrees * 1000);
}

function updateMmwaveOrientation(document, updates, nodeId = MMWAVE_ID) {
  const next = clone(document || {});
  const sensors = mmwaveSensors(next).map((sensor) => ({ ...sensor }));
  const index = sensors.findIndex((sensor) => sensor.node_id === nodeId);
  const updated = {
    ...(index >= 0 ? sensors[index] : { node_id: nodeId, sensor: MMWAVE_SENSOR, mounting_revision: 'draft' }),
    ...updates,
  };
  if (index >= 0) sensors[index] = updated;
  else sensors.push(updated);
  next.mmwave_sensors = sensors;
  if (nodeId === 'MMWAVE1') next.mmwave = { ...updated };
  return next;
}

function smallestViewingArc(origin, points) {
  const angles = points
    .filter((point) => Math.hypot(point[0] - origin[0], point[1] - origin[1]) > PLACEMENT_EPSILON)
    .map((point) => normalizeRadians(Math.atan2(point[1] - origin[1], point[0] - origin[0])))
    .sort((first, second) => first - second);
  if (angles.length === 0) return { centerDegrees: 0, spanDegrees: 0 };
  if (angles.length === 1) {
    return { centerDegrees: normalizeSignedDegrees(angles[0] * 180 / Math.PI), spanDegrees: 0 };
  }

  let largestGap = -1;
  let startIndex = 0;
  for (let index = 0; index < angles.length; index += 1) {
    const current = angles[index];
    const next = index === angles.length - 1 ? angles[0] + Math.PI * 2 : angles[index + 1];
    const gap = next - current;
    if (gap > largestGap) {
      largestGap = gap;
      startIndex = (index + 1) % angles.length;
    }
  }
  const span = Math.PI * 2 - largestGap;
  const center = angles[startIndex] + span / 2;
  return {
    centerDegrees: normalizeSignedDegrees(center * 180 / Math.PI),
    spanDegrees: span * 180 / Math.PI,
  };
}

function pointVisibleFromPlacement(point, origin, yawDegrees) {
  const deltaX = point[0] - origin[0];
  const deltaZ = point[1] - origin[1];
  const distance = Math.hypot(deltaX, deltaZ);
  if (distance <= PLACEMENT_EPSILON) return true;
  const bearing = Math.atan2(deltaZ, deltaX) * 180 / Math.PI;
  const offset = Math.abs(normalizeSignedDegrees(bearing - yawDegrees));
  return distance <= MMWAVE_MAX_RANGE_M + PLACEMENT_EPSILON
    && offset <= MMWAVE_HORIZONTAL_FOV_DEG / 2 + PLACEMENT_EPSILON;
}

function mmwavePlacementCandidates(room, height, outsideRadius) {
  const halfFovRadians = MMWAVE_HORIZONTAL_FOV_DEG * Math.PI / 360;
  const xWallStandoff = room[2] / (2 * Math.tan(halfFovRadians));
  const zWallStandoff = room[0] / (2 * Math.tan(halfFovRadians));
  const candidates = [
    { key: 'corner-x0-z0', label: 'Ecke X=0 / Z=0', positionM: [0, height, 0] },
    { key: 'corner-xmax-z0', label: 'Ecke X=L / Z=0', positionM: [room[0], height, 0] },
    { key: 'corner-xmax-zmax', label: 'Ecke X=L / Z=B', positionM: [room[0], height, room[2]] },
    { key: 'corner-x0-zmax', label: 'Ecke X=0 / Z=B', positionM: [0, height, room[2]] },
  ];
  if (xWallStandoff <= outsideRadius + PLACEMENT_EPSILON) {
    candidates.push(
      { key: 'outside-x0', label: 'Außen vor Wand X=0', positionM: [-xWallStandoff, height, room[2] / 2] },
      { key: 'outside-xmax', label: 'Außen vor Wand X=L', positionM: [room[0] + xWallStandoff, height, room[2] / 2] },
    );
  }
  if (zWallStandoff <= outsideRadius + PLACEMENT_EPSILON) {
    candidates.push(
      { key: 'outside-z0', label: 'Außen vor Wand Z=0', positionM: [room[0] / 2, height, -zWallStandoff] },
      { key: 'outside-zmax', label: 'Außen vor Wand Z=B', positionM: [room[0] / 2, height, room[2] + zWallStandoff] },
    );
  }
  return candidates;
}

/**
 * Find the shortest-range full-room placement for one LD2450 in a rectangular
 * room. Room corners are the coverage constraint; TX/RX break equal solutions.
 */
export function calculateOptimalMmwavePlacement(document, nodeId = MMWAVE_ID) {
  const rawRoom = document?.room_dimensions_m;
  if (!finitePosition(rawRoom) || rawRoom.some((dimension) => Number(dimension) <= 0)) {
    return { ok: false, error: 'Für die Berechnung werden drei gültige Raummaße größer als 0 benötigt.' };
  }
  const room = rawRoom.map(Number);
  const referenceValues = [document?.transmitter?.position_m]
    .concat((document?.receivers || []).map((receiver) => receiver?.position_m));
  if (referenceValues.some((position) => !finitePosition(position))) {
    return { ok: false, error: 'Für die Berechnung werden gültige TX- und RX-Koordinaten benötigt.' };
  }
  const references = referenceValues.map((position) => [Number(position[0]), Number(position[2])]);
  const currentHeight = Number(mmwaveMountingPosition(document, nodeId)[1]);
  const height = Math.min(room[1], Math.max(0, Number.isFinite(currentHeight) ? currentHeight : 0));
  const corners = roomCorners(room);
  const outsideRadius = mmwaveExteriorAllowed(document, nodeId) ? sensorMountRadius(document) : 0;
  const assessed = mmwavePlacementCandidates(room, height, outsideRadius).map((candidate) => {
    const origin = [candidate.positionM[0], candidate.positionM[2]];
    const viewingArc = smallestViewingArc(origin, corners);
    const roomDistances = corners.map((corner) => Math.hypot(corner[0] - origin[0], corner[1] - origin[1]));
    const referenceDistances = references.map((point) => Math.hypot(point[0] - origin[0], point[1] - origin[1]));
    const referencePointsCovered = references.filter((point) => (
      pointVisibleFromPlacement(point, origin, viewingArc.centerDegrees)
    )).length;
    return {
      ...candidate,
      yawMdeg: Math.round(viewingArc.centerDegrees * 1000),
      coverageAngleDeg: viewingArc.spanDegrees,
      maxRoomDistanceM: Math.max(...roomDistances),
      maxReferenceDistanceM: referenceDistances.length ? Math.max(...referenceDistances) : 0,
      outsideDistanceM: sensorOutsideDistance(candidate.positionM, room),
      referencePointsCovered,
      referencePointCount: references.length,
      fullRoomCoverage: viewingArc.spanDegrees <= MMWAVE_HORIZONTAL_FOV_DEG + PLACEMENT_EPSILON
        && Math.max(...roomDistances) <= MMWAVE_MAX_RANGE_M + PLACEMENT_EPSILON,
    };
  });
  const valid = assessed.filter((candidate) => candidate.fullRoomCoverage);
  if (valid.length === 0) {
    return {
      ok: false,
      error: `Mit einem ${MMWAVE_HORIZONTAL_FOV_DEG}°-Sensor und ${formatNumber(MMWAVE_MAX_RANGE_M)} m Reichweite ist innerhalb des ${mmwaveExteriorAllowed(document, nodeId) ? 'eingestellten Außenradius' : 'Innenraums'} keine vollständige Raumabdeckung möglich.`,
    };
  }
  valid.sort((first, second) => (
    first.maxRoomDistanceM - second.maxRoomDistanceM
    || second.referencePointsCovered - first.referencePointsCovered
    || first.maxReferenceDistanceM - second.maxReferenceDistanceM
    || first.outsideDistanceM - second.outsideDistanceM
    || first.key.localeCompare(second.key)
  ));
  return { ok: true, ...valid[0], roomCoveragePercent: 100 };
}

function isDistanceMarker(document, id) {
  return EDITABLE_IDS.includes(id) || Boolean(acceptancePoint(document, id));
}

function markerPositionWithinBounds(document, id, position, room) {
  return acceptancePoint(document, id)
    ? positionInRoom(position, room)
    : sensorPositionWithinBounds(position, room, sensorMountRadiusForEntity(document, id));
}

export function setPlanDistance(document, anchorId, movingId, requestedDistance) {
  const distance = Number(requestedDistance);
  if (!isDistanceMarker(document, anchorId) || !isDistanceMarker(document, movingId) || anchorId === movingId) {
    return { document: clone(document || {}), error: 'Für einen Abstand müssen zwei verschiedene Marker ausgewählt sein.' };
  }
  if (!Number.isFinite(distance) || distance <= 0) {
    return { document: clone(document || {}), error: 'Der Abstand muss ein endlicher Wert größer als 0 sein.' };
  }

  const room = vector3(document?.room_dimensions_m, [0, 0, 0]);
  if (room.some((value) => !Number.isFinite(value) || value <= 0)) {
    return { document: clone(document || {}), error: 'Der Abstand kann erst bei gültigen Raummaßen gesetzt werden.' };
  }

  const anchor = entityPosition(document, anchorId);
  const moving = entityPosition(document, movingId);
  const deltaX = moving[0] - anchor[0];
  const deltaZ = moving[2] - anchor[2];
  const currentDistance = Math.hypot(deltaX, deltaZ);
  const direction = currentDistance > 0.000001
    ? [deltaX / currentDistance, deltaZ / currentDistance]
    : [1, 0];
  const candidate = [
    anchor[0] + direction[0] * distance,
    moving[1],
    anchor[2] + direction[1] * distance,
  ];
  if (!markerPositionWithinBounds(document, movingId, candidate, room)) {
    return {
      document: clone(document || {}),
      error: 'Der gewünschte Abstand passt in der aktuellen Richtung nicht in den Raum oder Außenradius.',
    };
  }
  return { document: updateEntityPosition(document, movingId, candidate), error: '' };
}

export function geometryEntities(document) {
  return EDITABLE_IDS
    .filter((id) => !MMWAVE_IDS.includes(id) || mmwaveSensor(document, id))
    .map((id) => {
      let role = 'receiver';
      if (id === 'TX') role = 'transmitter';
      else if (MMWAVE_IDS.includes(id)) role = 'mmwave';
      return { id, role, position_m: entityPosition(document, id) };
    });
}

export function wallLabel(id) {
  return WALL_LABELS[id] || id;
}

export function markerWallDistance(position, wallId, room) {
  if (wallId === 'WALL_X0') return numberValue(position?.[0]);
  if (wallId === 'WALL_XMAX') return room[0] - numberValue(position?.[0]);
  if (wallId === 'WALL_Z0') return numberValue(position?.[2]);
  if (wallId === 'WALL_ZMAX') return room[2] - numberValue(position?.[2]);
  return NaN;
}

function wallPairAxis(firstWallId, secondWallId) {
  const pair = new Set([firstWallId, secondWallId]);
  if (pair.size !== 2) return null;
  if (pair.has('WALL_X0') && pair.has('WALL_XMAX')) return 0;
  if (pair.has('WALL_Z0') && pair.has('WALL_ZMAX')) return 2;
  return null;
}

export function wallPairDistance(document, firstWallId, secondWallId) {
  const axis = wallPairAxis(firstWallId, secondWallId);
  if (axis == null) return null;
  const room = vector3(document?.room_dimensions_m, [0, 0, 0]);
  return room[axis];
}

export function setWallDistance(document, firstWallId, secondWallId, requestedDistance) {
  const axis = wallPairAxis(firstWallId, secondWallId);
  if (axis == null) {
    return {
      document: clone(document || {}),
      error: 'Wähle zwei gegenüberliegende Wände: links + rechts oder oben + unten.',
    };
  }

  const distance = Number(requestedDistance);
  if (!Number.isFinite(distance) || distance < 0.1) {
    return {
      document: clone(document || {}),
      error: 'Der Wandabstand muss ein endlicher Wert von mindestens 0,10 m sein.',
    };
  }

  const room = vector3(document?.room_dimensions_m, [0, 0, 0]);
  if (room.some((value) => !Number.isFinite(value) || value <= 0)) {
    return {
      document: clone(document || {}),
      error: 'Der Wandabstand kann erst bei gültigen Raummaßen gesetzt werden.',
    };
  }

  const next = clone(document || {});
  next.room_dimensions_m = [...room];
  next.room_dimensions_m[axis] = distance;
  const validation = validateGeometryDraft(next);
  if (!validation.valid) {
    return {
      document: clone(document || {}),
      error: `Der Wandabstand würde die Geometrie ungültig machen: ${validation.errors.join(' ')}`,
    };
  }
  return { document: next, error: '' };
}

function wallEntities() {
  return WALL_IDS.map((id) => ({
    id,
    role: 'wall',
    label: wallLabel(id),
  }));
}

function selectableEntities(document) {
  const points = acceptancePoints(document)
    .filter((point) => typeof point?.id === 'string' && ACCEPTANCE_POINT_ID.test(point.id))
    .map((point) => ({ id: point.id, role: 'acceptance', position_m: vector3(point.coordinates_m) }));
  return [...geometryEntities(document), ...calibrationEntities(document), ...points, ...wallEntities()];
}

export function setMarkerWallDistance(document, markerId, wallId, requestedDistance) {
  const distance = Number(requestedDistance);
  if (!isDistanceMarker(document, markerId) || !WALL_IDS.includes(wallId)) {
    return { document: clone(document || {}), error: 'Wähle einen Gerätemarker oder Abnahmepunkt und eine Wand.' };
  }
  if (requestedDistance === '' || !Number.isFinite(distance)) {
    return { document: clone(document || {}), error: 'Der Abstand muss ein endlicher Wert sein.' };
  }

  const room = vector3(document?.room_dimensions_m, [0, 0, 0]);
  if (room.some((value) => !Number.isFinite(value) || value <= 0)) {
    return { document: clone(document || {}), error: 'Der Abstand kann erst bei gültigen Raummaßen gesetzt werden.' };
  }
  const marker = entityPosition(document, markerId);
  const candidate = [...marker];
  if (wallId === 'WALL_X0') candidate[0] = distance;
  if (wallId === 'WALL_XMAX') candidate[0] = room[0] - distance;
  if (wallId === 'WALL_Z0') candidate[2] = distance;
  if (wallId === 'WALL_ZMAX') candidate[2] = room[2] - distance;
  if (!markerPositionWithinBounds(document, markerId, candidate, room)) {
    return {
      document: clone(document || {}),
      error: acceptancePoint(document, markerId)
        ? 'Der gewünschte Wandabstand liegt außerhalb des Raums.'
        : 'Der gewünschte Wandabstand passt nicht in den Raum oder Außenradius.',
    };
  }
  return { document: updateEntityPosition(document, markerId, candidate), error: '' };
}

export function validateGeometryDraft(document) {
  const room = vector3(document?.room_dimensions_m, [0, 0, 0]);
  const errors = [];
  if (room.some((value) => !Number.isFinite(value) || value <= 0)) {
    errors.push('Raummaße müssen drei endliche Werte größer als 0 enthalten.');
  }

  if (Object.hasOwn(document || {}, 'acceptance_points') && !Array.isArray(document.acceptance_points)) {
    errors.push('Abnahmepunkte müssen eine Liste sein.');
  }
  const acceptanceIds = new Set();
  for (const point of acceptancePoints(document)) {
    if (typeof point?.id !== 'string' || !ACCEPTANCE_POINT_ID.test(point.id) || acceptanceIds.has(point.id)) {
      errors.push('Abnahmepunkte brauchen eindeutige Kennungen wie A01 oder J01.');
      continue;
    }
    acceptanceIds.add(point.id);
    if (!positionInRoom(point.coordinates_m, room)) {
      errors.push(`${point.id}: Erwartet drei endliche Koordinaten innerhalb des Raums.`);
    }
  }

  const rawRadius = document?.sensor_mount_radius_m;
  const radiusValue = rawRadius == null || rawRadius === '' ? DEFAULT_SENSOR_MOUNT_RADIUS_M : Number(rawRadius);
  if (!Number.isFinite(radiusValue) || radiusValue < 0 || radiusValue > MAX_SENSOR_MOUNT_RADIUS_M) {
    errors.push(`Außenradius muss zwischen 0 und ${MAX_SENSOR_MOUNT_RADIUS_M} m liegen.`);
  }
  const radius = Number.isFinite(radiusValue) && radiusValue >= 0
    ? radiusValue
    : DEFAULT_SENSOR_MOUNT_RADIUS_M;
  const sensors = mmwaveSensors(document);
  if (sensors.length > 2) errors.push('Es werden höchstens MMWAVE1 und MMWAVE2 unterstützt.');
  if (new Set(sensors.map((sensor) => sensor?.node_id)).size !== sensors.length) {
    errors.push('mmWave node_id Werte müssen eindeutig sein.');
  }
  for (const sensor of sensors) {
    const label = sensor?.node_id || 'mmWave';
    if (!MMWAVE_IDS.includes(sensor?.node_id)) errors.push(`${label}: unbekannte node_id.`);
    if (sensor?.allow_exterior != null && typeof sensor.allow_exterior !== 'boolean') {
      errors.push(`${label}.allow_exterior muss ein boolescher Wert sein.`);
    }
    const yaw = sensor?.yaw_mdeg;
    if (yaw != null && (typeof yaw !== 'number' || !Number.isInteger(yaw) || yaw < -360000 || yaw > 360000)) {
      errors.push(`${label}.yaw_mdeg muss eine ganze Zahl zwischen -360000 und 360000 sein.`);
    }
    if (sensor?.raw_x_inverted != null && typeof sensor.raw_x_inverted !== 'boolean') {
      errors.push(`${label}.raw_x_inverted muss ein boolescher Wert sein.`);
    }
  }

  const entities = geometryEntities(document);
  const receiverIds = (document?.receivers || []).map((receiver) => receiver.id);
  if (receiverIds.join(',') !== 'RX1,RX2,RX3,RX4') {
    errors.push('Es werden genau RX1, RX2, RX3 und RX4 in dieser Reihenfolge benötigt.');
  }

  for (const entity of entities) {
    if (entity.position_m.some((value) => !Number.isFinite(value))) {
      errors.push(`${entity.id}: Koordinaten müssen endlich sein.`);
      continue;
    }
    if (room.every((value) => Number.isFinite(value) && value > 0)) {
      if (entity.position_m[1] < 0 || entity.position_m[1] > room[1]) {
        errors.push(`${entity.id}: Höhe liegt außerhalb des Raums.`);
      } else {
        const entityRadius = sensorMountRadiusForEntity(document, entity.id);
        if (sensorOutsideDistance(entity.position_m, room) > entityRadius + 0.000001) {
          errors.push(entity.role === 'mmwave' && !mmwaveExteriorAllowed(document, entity.id)
            ? `${entity.id}: Montage ist auf den Innenraum beschränkt.`
            : `${entity.id}: Außenradius von ${formatNumber(entityRadius)} m überschritten.`);
        }
      }
    }
  }

  const receiverPositions = entities
    .filter((entity) => entity.role === 'receiver')
    .map((entity) => entity.position_m.join('|'));
  if (new Set(receiverPositions).size !== receiverPositions.length) {
    errors.push('RX-Positionen müssen eindeutig sein.');
  }

  if (room.every((value) => Number.isFinite(value) && value > 0)) {
    for (const entity of calibrationEntities(document)) {
      if (!entity.explicit) continue;
      if (entity.position_m.some((value) => !Number.isFinite(value))) {
        errors.push(`${entity.deviceId} Kalibrierstandpunkt: Koordinaten müssen endlich sein.`);
      } else if (entity.position_m.some((value, index) => value < 0 || value > room[index])) {
        errors.push(`${entity.deviceId} Kalibrierstandpunkt: Position liegt außerhalb des Raums.`);
      }
    }
  }

  return { valid: errors.length === 0, errors, room, entities };
}

function formatNumber(value) {
  return numberValue(value).toFixed(2);
}

function gridStep(value) {
  if (value <= 5) return 0.5;
  if (value <= 12) return 1;
  if (value <= 24) return 2;
  return 5;
}

function cadBounds(room, radius) {
  const margin = Math.max(0, numberValue(radius, DEFAULT_SENSOR_MOUNT_RADIUS_M));
  return {
    xMin: -margin,
    xMax: room[0] + margin,
    zMin: -margin,
    zMax: room[2] + margin,
  };
}

function worldToSvg(position, room, radius = DEFAULT_SENSOR_MOUNT_RADIUS_M) {
  const bounds = cadBounds(room, radius);
  return {
    x: VIEWBOX.plot.x + ((numberValue(position?.[0]) - bounds.xMin) / (bounds.xMax - bounds.xMin)) * VIEWBOX.plot.width,
    y: VIEWBOX.plot.y + ((numberValue(position?.[2]) - bounds.zMin) / (bounds.zMax - bounds.zMin)) * VIEWBOX.plot.height,
  };
}

function svgToWorld(x, y, room, radius = DEFAULT_SENSOR_MOUNT_RADIUS_M) {
  const bounds = cadBounds(room, radius);
  return [
    Math.max(bounds.xMin, Math.min(bounds.xMax, bounds.xMin + ((x - VIEWBOX.plot.x) / VIEWBOX.plot.width) * (bounds.xMax - bounds.xMin))),
    0,
    Math.max(bounds.zMin, Math.min(bounds.zMax, bounds.zMin + ((y - VIEWBOX.plot.y) / VIEWBOX.plot.height) * (bounds.zMax - bounds.zMin))),
  ];
}

export function layoutCadMarkerLabels(labels) {
  const occupied = [];
  return labels.map(({ x, y, box }) => {
    const row = box.height + 8;
    const left = -box.width - 28;
    const offsets = [[0, 0], [0, row], [left, 0], [left, row]];
    for (let level = 2; level <= labels.length + 1; level += 1) {
      offsets.push([0, -row * (level - 1)], [0, row * level], [left, -row * (level - 1)], [left, row * level]);
    }
    const boundsAt = ([dx, dy]) => ({
      x: x + box.x + dx - 3,
      y: y + box.y + dy - 3,
      width: box.width + 6,
      height: box.height + 6,
    });
    const [dx, dy] = offsets.find((offset) => {
      const bounds = boundsAt(offset);
      return bounds.x >= 0 && bounds.y >= 0
        && bounds.x + bounds.width <= VIEWBOX.width && bounds.y + bounds.height <= VIEWBOX.height
        && occupied.every((other) => bounds.x + bounds.width <= other.x || other.x + other.width <= bounds.x
          || bounds.y + bounds.height <= other.y || other.y + other.height <= bounds.y);
    }) || offsets[0];
    occupied.push(boundsAt([dx, dy]));
    return { x: 14 + dx, y: -10 + dy };
  });
}

function markerMarkup(entity, room, selectedIds, radius) {
  const point = worldToSvg(entity.position_m, room, radius);
  const selected = selectedIds.includes(entity.id);
  const calibration = entity.role === 'calibration';
  let kind = 'rx';
  if (entity.role === 'transmitter') kind = 'tx';
  else if (entity.role === 'mmwave') kind = 'mmwave';
  else if (calibration) kind = 'calibration';
  else if (entity.role === 'acceptance') kind = 'acceptance';
  const colorClass = entity.id.toLowerCase();
  let markerRadius = 7;
  if (kind === 'tx') markerRadius = 9;
  else if (kind === 'mmwave') markerRadius = 8;
  else if (calibration || kind === 'acceptance') markerRadius = 5;
  const handleAttributes = calibration
    ? `data-calibration-handle data-calibration-id="${escapeHTML(entity.id)}"`
    : `data-geometry-handle data-geometry-id="${escapeHTML(entity.id)}"`;
  const identity = deviceIdentity(entity.deviceId || entity.id);
  const deviceLabel = identity?.id || entity.deviceId || entity.id;
  const markerLabel = calibration ? `${deviceLabel} Kalibrierstandpunkt` : deviceLabel;
  const markerText = calibration ? `${deviceLabel}·K` : deviceLabel;
  const color = kind === 'acceptance' && entity.id.startsWith('J')
    ? '#a21667'
    : MMWAVE_COLORS[entity.id] || identity?.color;
  const identityStyle = color ? `style="--device-color:${color}"` : '';
  return `
    <g class="occ-cad-marker occ-cad-marker-${kind} occ-cad-marker-${colorClass} ${entity.explicit === false ? 'is-fallback' : ''} ${selected ? 'is-selected' : ''}"
       ${handleAttributes}
       ${identityStyle}
       tabindex="0" role="button" aria-label="${escapeHTML(`${markerLabel} bei ${formatNumber(entity.position_m[0])} x ${formatNumber(entity.position_m[2])} m`)}"
      transform="translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})">
     <circle class="occ-cad-marker-hit" r="18"></circle>
     <circle class="occ-cad-marker-core" r="${markerRadius}"></circle>
      <text data-cad-marker-label="${escapeHTML(entity.id)}" x="14" y="-10">${escapeHTML(markerText)}</text>
   </g>`;
}

function effectiveMmwaveYawMdeg(document, yawCalibration, nodeId = MMWAVE_ID) {
  const documentYaw = mmwaveYawMdeg(document, nodeId);
  if ((yawCalibration?.node_id || MMWAVE_ID) !== nodeId) return documentYaw;
  if (Number(yawCalibration?.base_yaw_mdeg) !== documentYaw) return documentYaw;
  const optimized = Number(yawCalibration?.optimized_yaw_mdeg);
  return Number.isInteger(optimized) ? optimized : documentYaw;
}

function mmwaveOrientationGeometry(document, room, radius, yawCalibration = null, nodeId = MMWAVE_ID) {
  const mounting = mmwaveMountingPosition(document, nodeId);
  const yawDegrees = effectiveMmwaveYawMdeg(document, yawCalibration, nodeId) / 1000;
  const pointAt = (angleDegrees, distance) => {
    const radians = angleDegrees * Math.PI / 180;
    return worldToSvg([
      mounting[0] + Math.cos(radians) * distance,
      mounting[1],
      mounting[2] + Math.sin(radians) * distance,
    ], room, radius);
  };
  const origin = worldToSvg(mounting, room, radius);
  const arc = [];
  const start = yawDegrees - MMWAVE_HORIZONTAL_FOV_DEG / 2;
  for (let offset = 0; offset <= MMWAVE_HORIZONTAL_FOV_DEG; offset += 5) {
    arc.push(pointAt(start + offset, MMWAVE_MAX_RANGE_M));
  }
  const sectorPath = [`M ${origin.x.toFixed(2)} ${origin.y.toFixed(2)}`]
    .concat(arc.map((point) => `L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`), 'Z')
    .join(' ');
  const arrowTip = pointAt(yawDegrees, 1.1);
  const arrowTail = pointAt(yawDegrees + 6, 0.98);
  return {
    origin,
    centerEnd: pointAt(yawDegrees, MMWAVE_MAX_RANGE_M),
    handle: pointAt(yawDegrees, 0.65),
    sectorPath,
    directionPath: `M ${arrowTail.x.toFixed(2)} ${arrowTail.y.toFixed(2)} L ${arrowTip.x.toFixed(2)} ${arrowTip.y.toFixed(2)}`,
    yawDegrees,
  };
}

function mmwaveOrientationMarkup(document, room, radius, selected, yawCalibration = null, nodeId = MMWAVE_ID) {
  const geometry = mmwaveOrientationGeometry(document, room, radius, yawCalibration, nodeId);
  return `<g class="occ-cad-mmwave-view ${selected ? 'is-selected' : ''}" style="--device-color:${MMWAVE_COLORS[nodeId]}" data-cad-mmwave-view="${nodeId}" aria-hidden="${selected ? 'false' : 'true'}">
    <path class="occ-cad-mmwave-fov" data-cad-mmwave-fov="${nodeId}" d="${geometry.sectorPath}"></path>
    <line class="occ-cad-mmwave-centerline" data-cad-mmwave-centerline="${nodeId}" x1="${geometry.origin.x.toFixed(2)}" y1="${geometry.origin.y.toFixed(2)}" x2="${geometry.centerEnd.x.toFixed(2)}" y2="${geometry.centerEnd.y.toFixed(2)}"></line>
    <path class="occ-cad-mmwave-direction" data-cad-mmwave-direction="${nodeId}" d="${geometry.directionPath}"></path>
    ${selected ? `<g class="occ-cad-yaw-handle" data-cad-yaw-handle data-cad-yaw-node="${nodeId}" tabindex="0" role="slider" aria-label="${nodeId}-Blickrichtung" aria-valuemin="0" aria-valuemax="359.999" aria-valuenow="${geometry.yawDegrees.toFixed(3)}" transform="translate(${geometry.handle.x.toFixed(2)} ${geometry.handle.y.toFixed(2)})"><circle class="occ-cad-yaw-handle-hit" r="18"></circle><circle class="occ-cad-yaw-handle-core" r="7"></circle></g>` : ''}
  </g>`;
}

function wallProjection(position, wallId, room) {
  const point = vector3(position);
  if (wallId === 'WALL_X0') return [0, point[1], Math.max(0, Math.min(room[2], point[2]))];
  if (wallId === 'WALL_XMAX') return [room[0], point[1], Math.max(0, Math.min(room[2], point[2]))];
  if (wallId === 'WALL_Z0') return [Math.max(0, Math.min(room[0], point[0])), point[1], 0];
  if (wallId === 'WALL_ZMAX') return [Math.max(0, Math.min(room[0], point[0])), point[1], room[2]];
  return null;
}

function mmwaveWallAngle(document, selectedEntities, yawCalibration) {
  if (selectedEntities.length !== 2) return null;
  const sensor = selectedEntities.find((entity) => MMWAVE_IDS.includes(entity.id));
  const wall = selectedEntities.find((entity) => entity.role === 'wall');
  if (!sensor || !wall) return null;
  const room = roomDimensions(document);
  const normalAxis = wall.id.startsWith('WALL_X') ? 0 : 2;
  const wallCoordinate = wall.id.endsWith('MAX') ? room[normalAxis] : 0;
  const yaw = effectiveMmwaveYawMdeg(document, yawCalibration, sensor.id) / 1000;
  const radians = yaw * Math.PI / 180;
  const direction = [Math.cos(radians), 0, Math.sin(radians)];
  const parallel = Math.abs(direction[normalAxis]) < 1e-8;
  const distance = parallel ? null : (wallCoordinate - sensor.position_m[normalAxis]) / direction[normalAxis];
  const intersection = parallel ? null : sensor.position_m.map((value, index) => value + distance * direction[index]);
  const angle = Math.asin(Math.min(1, Math.abs(direction[normalAxis]))) * 180 / Math.PI;
  return { sensor, wall, yaw, direction, normalAxis, distance, intersection, angle: Number(angle.toFixed(3)) };
}

function mmwaveWallAngleMarkup(selection, room, radius) {
  const { sensor, direction, normalAxis, distance, intersection, angle } = selection;
  if (!intersection) return '';
  const vertex = worldToSvg(intersection, room, radius);
  if (vertex.x < VIEWBOX.plot.x || vertex.x > VIEWBOX.plot.x + VIEWBOX.plot.width
    || vertex.y < VIEWBOX.plot.y || vertex.y > VIEWBOX.plot.y + VIEWBOX.plot.height) return '';
  const tangentAxis = normalAxis === 0 ? 2 : 0;
  const beamSide = distance > 0.000001 ? -1 : 1;
  const tangentComponent = direction[tangentAxis] * beamSide;
  const wallSide = Math.abs(tangentComponent) > 1e-8 ? Math.sign(tangentComponent)
    : intersection[tangentAxis] <= room[tangentAxis] / 2 ? 1 : -1;
  const wallBearing = normalAxis === 0 ? (wallSide > 0 ? 90 : 270) : (wallSide > 0 ? 0 : 180);
  const beamBearing = selection.yaw + (beamSide < 0 ? 180 : 0);
  const sweep = normalizeSignedDegrees(beamBearing - wallBearing);
  const dimensionRadius = 0.55;
  const pointAt = (degrees, distance) => {
    const radians = degrees * Math.PI / 180;
    return worldToSvg([
      intersection[0] + Math.cos(radians) * distance,
      intersection[1],
      intersection[2] + Math.sin(radians) * distance,
    ], room, radius);
  };
  const point = (position) => `${position.x.toFixed(2)} ${position.y.toFixed(2)}`;
  const arrow = (tip, neighbor) => {
    const length = Math.hypot(neighbor.x - tip.x, neighbor.y - tip.y);
    if (length < 0.001) return '';
    const dx = (neighbor.x - tip.x) / length;
    const dy = (neighbor.y - tip.y) / length;
    return `M ${point({ x: tip.x + dx * 7 - dy * 3, y: tip.y + dy * 7 + dx * 3 })} L ${point(tip)} L ${point({ x: tip.x + dx * 7 + dy * 3, y: tip.y + dy * 7 - dx * 3 })}`;
  };
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / 5));
  const points = Array.from({ length: steps + 1 }, (_, index) => pointAt(wallBearing + sweep * index / steps, dimensionRadius));
  const arc = points.map((position, index) => `${index ? 'L' : 'M'} ${point(position)}`).join(' ');
  const label = pointAt(wallBearing + sweep / 2, dimensionRadius + 0.18);
  const extensions = [];
  const extension = (first, second) => extensions.push(`M ${point(worldToSvg(first, room, radius))} L ${point(worldToSvg(second, room, radius))}`);
  // Extend only the dimension's supporting lines; the sensor beam still ends at 6 m.
  const beamEnd = distance + beamSide * (dimensionRadius + 0.08);
  for (const value of [Math.min(distance, beamEnd), Math.max(distance, beamEnd)]) {
    const clipped = Math.max(0, Math.min(MMWAVE_MAX_RANGE_M, value));
    if (clipped !== value) extension(
      sensor.position_m.map((coordinate, index) => coordinate + clipped * direction[index]),
      sensor.position_m.map((coordinate, index) => coordinate + value * direction[index]),
    );
  }
  const wallEnd = [...intersection];
  wallEnd[tangentAxis] += wallSide * (dimensionRadius + 0.08);
  for (const position of [intersection, wallEnd]) {
    const clipped = [...position];
    clipped[tangentAxis] = Math.max(0, Math.min(room[tangentAxis], position[tangentAxis]));
    if (clipped[tangentAxis] !== position[tangentAxis]) extension(clipped, position);
  }
  return `<path class="occ-cad-wall-angle-extension" d="${extensions.join(' ')}"></path>
    <path class="occ-cad-wall-angle-arc" data-cad-wall-angle-arc d="${arc}"></path>
    <path class="occ-cad-wall-angle-arc" d="${arrow(points[0], points[1])} ${arrow(points.at(-1), points.at(-2))}"></path>
    <text data-cad-wall-angle-label x="${label.x.toFixed(2)}" y="${label.y.toFixed(2)}">${angle}°</text>`;
}

function mmwaveWallAngleHint(selection, drawing) {
  if (!selection.intersection) return 'Strahl und Wand sind parallel (0°); es gibt keinen eindeutigen Schnittpunkt für einen Winkelbogen.';
  if (!drawing) return 'Der Schnittpunkt von Strahllinie und Wand liegt außerhalb der CAD-Ansicht. Der Winkel bleibt einstellbar.';
  return 'Bogen zwischen Strahllinie und gewählter Wand. Dünne gestrichelte Hilfslinien verlängern sie bei Bedarf für die Bemaßung. Die Sensorreichweite bleibt 6 m.';
}

function selectionConnectionPoints(selectedEntities, room, radius) {
  const markers = selectedEntities.filter((entity) => entity.role !== 'wall');
  const walls = selectedEntities.filter((entity) => entity.role === 'wall');
  const wall = selectedEntities.find((entity) => entity.role === 'wall');
  if (markers.length === 2) {
    return [markers[0].position_m, markers[1].position_m]
      .map((position) => worldToSvg(position, room, radius));
  }
  if (walls.length === 2) {
    const axis = wallPairAxis(walls[0].id, walls[1].id);
    if (axis === 0) {
      return [[0, 0, room[2] / 2], [room[0], 0, room[2] / 2]]
        .map((position) => worldToSvg(position, room, radius));
    }
    if (axis === 2) {
      return [[room[0] / 2, 0, 0], [room[0] / 2, 0, room[2]]]
        .map((position) => worldToSvg(position, room, radius));
    }
    return null;
  }
  if (markers.length === 1 && wall) {
    const projection = wallProjection(markers[0].position_m, wall.id, room);
    return projection
      ? [markers[0].position_m, projection].map((position) => worldToSvg(position, room, radius))
      : null;
  }
  return null;
}

function selectionLineMarkup(selectedEntities, room, radius) {
  const points = selectionConnectionPoints(selectedEntities, room, radius);
  if (!points) return '';
  const [first, second] = points;
  const coordinates = `x1="${first.x.toFixed(2)}" y1="${first.y.toFixed(2)}" x2="${second.x.toFixed(2)}" y2="${second.y.toFixed(2)}"`;
  return `<line class="occ-cad-selection-line-backdrop" data-cad-selection-line aria-hidden="true" ${coordinates} /><line class="occ-cad-selection-line" aria-hidden="true" ${coordinates} />`;
}

function wallMarkup(room, selectedIds, radius) {
  const x0z0 = worldToSvg([0, 0, 0], room, radius);
  const xMaxz0 = worldToSvg([room[0], 0, 0], room, radius);
  const x0zMax = worldToSvg([0, 0, room[2]], room, radius);
  const xMaxzMax = worldToSvg([room[0], 0, room[2]], room, radius);
  const edges = {
    WALL_X0: [x0z0.x, x0z0.y, x0zMax.x, x0zMax.y],
    WALL_XMAX: [xMaxz0.x, xMaxz0.y, xMaxzMax.x, xMaxzMax.y],
    WALL_Z0: [x0z0.x, x0z0.y, xMaxz0.x, xMaxz0.y],
    WALL_ZMAX: [x0zMax.x, x0zMax.y, xMaxzMax.x, xMaxzMax.y],
  };
  return WALL_IDS.map((id) => {
    const [x1, y1, x2, y2] = edges[id];
    const selected = selectedIds.includes(id);
    return `<line class="occ-cad-wall-hit ${selected ? 'is-selected' : ''}" data-wall-handle data-wall-id="${id}" tabindex="0" role="button" aria-label="${escapeHTML(wallLabel(id))}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" /><line class="occ-cad-wall-edge" aria-hidden="true" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`;
  }).join('');
}

function axisTicks(max, step, radius, minimumPixelGap) {
  const values = [];
  const min = -radius;
  const end = max + radius;
  for (let value = min; value <= end + 0.0001; value += step) values.push(Number(value.toFixed(6)));
  [0, max].forEach((value) => {
    if (!values.some((candidate) => Math.abs(candidate - value) < 0.0001)) values.push(value);
  });
  const sorted = values.sort((first, second) => first - second);
  const scale = VIEWBOX.plot.width / (max + (radius * 2));
  const kept = [];
  sorted.forEach((value) => {
    const previous = kept.at(-1);
    if (previous == null || (value - previous) * scale >= minimumPixelGap) kept.push(value);
  });
  return kept;
}

function rulerMarkup(room, radius) {
  const xStep = gridStep(room[0]);
  const zStep = gridStep(room[2]);
  const xTicks = [];
  const zTicks = [];
  for (const value of axisTicks(room[0], xStep, radius, 30)) {
    const point = worldToSvg([value, 0, 0], room, radius);
    xTicks.push(`<line x1="${point.x}" y1="${VIEWBOX.plot.y - 8}" x2="${point.x}" y2="${VIEWBOX.plot.y - 1}" /><text class="occ-cad-axis-tick" data-cad-axis-tick="x" data-cad-axis-value="${formatNumber(value)}" x="${point.x}" y="${VIEWBOX.plot.y - 18}" text-anchor="middle">${formatNumber(value)}</text>`);
  }
  for (const value of axisTicks(room[2], zStep, radius, 18)) {
    const point = worldToSvg([0, 0, value], room, radius);
    zTicks.push(`<line x1="${VIEWBOX.plot.x - 8}" y1="${point.y}" x2="${VIEWBOX.plot.x - 1}" y2="${point.y}" /><text class="occ-cad-axis-tick" data-cad-axis-tick="z" data-cad-axis-value="${formatNumber(value)}" x="${VIEWBOX.plot.x - 16}" y="${point.y + 3}" text-anchor="end">${formatNumber(value)}</text>`);
  }
  return `<g class="occ-cad-rulers"><g>${xTicks.join('')}</g><g>${zTicks.join('')}</g><text class="occ-cad-axis-label" x="${VIEWBOX.plot.x + VIEWBOX.plot.width / 2}" y="${VIEWBOX.plot.y - 39}" text-anchor="middle">X / LÄNGE (m)</text><text class="occ-cad-axis-label" x="${VIEWBOX.plot.x - 62}" y="${VIEWBOX.plot.y + VIEWBOX.plot.height / 2}" text-anchor="middle" transform="rotate(-90 ${VIEWBOX.plot.x - 62} ${VIEWBOX.plot.y + VIEWBOX.plot.height / 2})">Z / BREITE (m)</text></g>`;
}

function roomTitleMarkup(room, setupSource = 'fallback') {
  const sourceLabel = setupSource === 'fallback' ? 'FALLBACK-SETUP' : 'SQLITE-SETUP GELADEN';
  const sourceClass = setupSource === 'fallback' ? 'is-fallback' : 'is-sqlite';
  const titleY = VIEWBOX.plot.y - 49;
  return `<text class="occ-cad-room-title" x="${VIEWBOX.plot.x + VIEWBOX.plot.width / 2}" y="${titleY}" text-anchor="middle">RAUM · ${formatNumber(room[0])} × ${formatNumber(room[2])} m · H ${formatNumber(room[1])} m</text><text class="occ-cad-setup-source ${sourceClass}" x="${VIEWBOX.width - 14}" y="${titleY}" text-anchor="end">${sourceLabel}</text>`;
}

function axisMarkup(room, radius) {
  const origin = worldToSvg([0, 0, 0], room, radius);
  const originX = origin.x;
  const originY = origin.y;
  return `<g class="occ-cad-axes" aria-label="Achsenkonvention: X und Z in der Draufsicht, Y als Höhe">
    <line class="occ-cad-axis" data-axis="x" x1="${originX}" y1="${originY}" x2="${originX + 42}" y2="${originY}"></line>
    <line class="occ-cad-axis" data-axis="z" x1="${originX}" y1="${originY}" x2="${originX}" y2="${originY + 34}"></line>
    <line class="occ-cad-axis occ-cad-axis-height" data-axis="y" x1="${originX}" y1="${originY}" x2="${originX + 24}" y2="${originY - 24}"></line>
    <text class="occ-cad-axis-caption" x="${originX + 48}" y="${originY + 4}">+X</text>
    <text class="occ-cad-axis-caption" x="${originX - 6}" y="${originY + 48}">+Z</text>
    <text class="occ-cad-axis-caption occ-cad-axis-height-caption" x="${originX + 29}" y="${originY - 27}">+Y / H</text>
  </g>`;
}

function roomRectMarkup(room, radius) {
  const first = worldToSvg([0, 0, 0], room, radius);
  const second = worldToSvg([room[0], 0, room[2]], room, radius);
  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);
  const width = Math.abs(second.x - first.x);
  const height = Math.abs(second.y - first.y);
  return `<rect class="occ-cad-room" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${width.toFixed(2)}" height="${height.toFixed(2)}"></rect>`;
}

function sensorZoneMarkup(radius) {
  return `<rect class="occ-cad-sensor-zone" data-cad-sensor-zone x="${VIEWBOX.plot.x}" y="${VIEWBOX.plot.y}" width="${VIEWBOX.plot.width}" height="${VIEWBOX.plot.height}"></rect><text class="occ-cad-sensor-zone-label" x="${VIEWBOX.plot.x + 10}" y="${VIEWBOX.plot.y + 15}">SENSORZONE ±${formatNumber(radius)} m</text>`;
}

function inspectorInput(label, value, attributeName) {
  return `<label class="occ-cad-input"><span>${label}</span><input type="number" step="0.01" data-cad-coordinate="${attributeName}" value="${escapeHTML(formatNumber(value))}"></label>`;
}

export class RoomGeometryEditor {
  constructor(container, { document, onChange, onSelect, onSave, saveDisabled = false, setupDraftActionMarkup = '', selectedIds, setupSource = 'fallback', yawCalibration = null } = {}) {
    this.container = container;
    this.document = clone(document || {});
    this.onChange = onChange;
    this.onSelect = onSelect;
    this.onSave = onSave;
    this.setupDraftActionMarkup = setupDraftActionMarkup;
    this.saveDisabled = saveDisabled || typeof onSave !== 'function';
    this.setupSource = setupSource;
    this.yawCalibration = yawCalibration;
    this.selectedIds = (Array.isArray(selectedIds) ? selectedIds : ['TX'])
      .slice(0, 2);
    this.selectedId = this.selectedIds[0] || null;
    this.snap = true;
    this.drag = null;
    this.placingAcceptancePoint = false;
    this.distanceDraft = null;
    this.distanceError = '';
    this.placementRecommendation = null;
    this.placementError = '';
    this._mounted = false;
    this._onClick = (event) => this._handleClick(event);
    this._onPointerDown = (event) => this._handlePointerDown(event);
    this._onPointerMove = (event) => this._handlePointerMove(event);
    this._onPointerUp = (event) => this._handlePointerUp(event);
    this._onKeyDown = (event) => this._handleKeyDown(event);
    this._onChange = (event) => this._handleFormChange(event);
  }

  mount() {
    if (!this.container || this._mounted) return;
    this._mounted = true;
    this.container.addEventListener('click', this._onClick);
    this.container.addEventListener('pointerdown', this._onPointerDown);
    this.container.addEventListener('pointermove', this._onPointerMove);
    this.container.addEventListener('pointerup', this._onPointerUp);
    this.container.addEventListener('pointercancel', this._onPointerUp);
    this.container.addEventListener('keydown', this._onKeyDown);
    this.container.addEventListener('change', this._onChange);
    this.render();
  }

  dispose() {
    if (!this.container || !this._mounted) return;
    this.container.removeEventListener('click', this._onClick);
    this.container.removeEventListener('pointerdown', this._onPointerDown);
    this.container.removeEventListener('pointermove', this._onPointerMove);
    this.container.removeEventListener('pointerup', this._onPointerUp);
    this.container.removeEventListener('pointercancel', this._onPointerUp);
    this.container.removeEventListener('keydown', this._onKeyDown);
    this.container.removeEventListener('change', this._onChange);
    this._mounted = false;
    this.drag = null;
  }

  setDocument(document) {
    this.document = clone(document || {});
    this.placementRecommendation = null;
    this.placementError = '';
    if (this._mounted && !this.drag) this.render();
  }

  _emitChange() {
    if (typeof this.onChange === 'function') this.onChange(clone(this.document));
  }

  _clearCalibrationPosition(id) {
    const deviceId = calibrationDeviceId(id);
    if (!deviceId) return;
    const next = clone(this.document);
    if (deviceId === 'TX') {
      if (next.transmitter) delete next.transmitter.calibration_position_m;
    } else {
      const receiver = next.receivers?.find((candidate) => candidate.id === deviceId);
      if (receiver) delete receiver.calibration_position_m;
    }
    this.document = next;
    this.render();
    this._emitChange();
  }

  _select(id, additive = false) {
    if (!selectableEntities(this.document).some((entity) => entity.id === id)) return;
    const previous = Array.isArray(this.selectedIds) ? this.selectedIds : [];
    let next = [id];
    if (additive) {
      if (previous.includes(id)) {
        next = [...previous];
      } else if (previous.length >= 2) {
        next = [previous[0], id];
      } else {
        next = [...previous, id];
      }
    }
    this._setSelection(next, id);
  }

  _setSelection(ids, clickedId = ids[0]) {
    this.selectedIds = ids;
    this.selectedId = ids[0];
    this.distanceDraft = null;
    this.distanceError = '';
    if (typeof this.onSelect === 'function') this.onSelect(clickedId);
    this.render();
  }

  _clearSelection() {
    if (!this.selectedIds.length && this.selectedId == null) return;
    this.selectedIds = [];
    this.selectedId = null;
    this.distanceDraft = null;
    this.distanceError = '';
    if (typeof this.onSelect === 'function') this.onSelect(null);
    this.render();
  }

  _handleClick(event) {
    // Selection rerenders the SVG on pointerdown; its click can then land on the empty viewport.
    if (this._ignoreSelectionClick) {
      this._ignoreSelectionClick = false;
      return;
    }
    const action = event.target.closest?.('[data-cad-action]')?.dataset.cadAction;
    if (action === 'add-acceptance-point') {
      this.placingAcceptancePoint = !this.placingAcceptancePoint;
      this.render();
      return;
    }
    if (action === 'rename-acceptance-point') {
      this._renameAcceptancePoint();
      return;
    }
    if (action === 'swap-distance-roles') {
      const selected = this._selectedEntities();
      if (selected.length === 2 && selected.every((entity) => isDistanceMarker(this.document, entity.id))) {
        this._setSelection([selected[1].id, selected[0].id]);
      }
      return;
    }
    if (action === 'calculate-mmwave-placement') {
      event.preventDefault();
      this._applyOptimalMmwavePlacement();
      return;
    }
    if (action === 'save-positions') {
      event.preventDefault();
      if (!this.saveDisabled && typeof this.onSave === 'function') this.onSave(clone(this.document));
      return;
    }
    if (action === 'toggle-snap') {
      this.snap = !this.snap;
      this._updateToolbar();
      return;
    }
    if (action === 'set-distance') {
      event.preventDefault();
      this._setSelectedDistance();
      return;
    }
    if (action === 'set-wall-angle') {
      event.preventDefault();
      this._setSelectedWallAngle();
      return;
    }
    if (action === 'aim-mmwave-rx1') {
      event.preventDefault();
      this._aimMmwaveAtReceiver('RX1');
      return;
    }
    if (action === 'aim-mmwave-pair') {
      event.preventDefault();
      this._aimMmwaveAtEachOther();
      return;
    }
    if (action === 'clear-calibration-position') {
      event.preventDefault();
      this._clearCalibrationPosition(this.selectedId);
      return;
    }
    if (this.placingAcceptancePoint && event.target.closest?.('[data-cad-svg]')) {
      this._placeAcceptancePoint(event);
      return;
    }
    const yawHandle = event.target.closest?.('[data-cad-yaw-handle]');
    if (yawHandle) {
      const nodeId = yawHandle.dataset.cadYawNode || MMWAVE_ID;
      this._select(nodeId, this.selectedIds.includes(nodeId));
      return;
    }
    const calibrationHandle = event.target.closest?.('[data-calibration-handle]');
    if (calibrationHandle) {
      this._select(calibrationHandle.dataset.calibrationId);
      return;
    }
    const handle = event.target.closest?.('[data-geometry-handle]');
    if (handle) {
      this._select(handle.dataset.geometryId, event.shiftKey);
      return;
    }
    const wall = event.target.closest?.('[data-wall-handle]');
    if (wall) {
      this._select(wall.dataset.wallId, event.shiftKey);
      return;
    }
    const cadViewport = event.target.closest?.('[data-cad-viewport]')
      || event.target.closest?.('[data-cad-svg]');
    if (cadViewport) this._clearSelection();
  }

  _handlePointerDown(event) {
    this._ignoreSelectionClick = false;
    if (this.placingAcceptancePoint && event.target.closest?.('[data-cad-svg]')) return;
    const yawHandle = event.target.closest?.('[data-cad-yaw-handle]');
    if (yawHandle && event.button === 0) {
      event.preventDefault();
      this._ignoreSelectionClick = true;
      const nodeId = yawHandle.dataset.cadYawNode || MMWAVE_ID;
      this._select(nodeId, this.selectedIds.includes(nodeId));
      this.drag = { kind: 'yaw', id: nodeId, pointerId: event.pointerId };
      this.container.querySelector('[data-cad-svg]')?.setPointerCapture?.(event.pointerId);
      return;
    }
    const calibrationHandle = event.target.closest?.('[data-calibration-handle]');
    if (calibrationHandle && event.button === 0) {
      event.preventDefault();
      this._ignoreSelectionClick = true;
      const id = calibrationHandle.dataset.calibrationId;
      this._select(id);
      this.drag = { kind: 'calibration-position', id, pointerId: event.pointerId };
      this.container.querySelector('[data-cad-svg]')?.setPointerCapture?.(event.pointerId);
      return;
    }
    const handle = event.target.closest?.('[data-geometry-handle]');
    const wall = event.target.closest?.('[data-wall-handle]');
    if (wall) {
      if (event.button === 0) {
        event.preventDefault();
        this._ignoreSelectionClick = true;
        this._select(wall.dataset.wallId, event.shiftKey);
      }
      return;
    }
    if (!handle || event.button !== 0) return;
    event.preventDefault();
    this._ignoreSelectionClick = true;
    const id = handle.dataset.geometryId;
    this.drag = { kind: 'position', id, pointerId: event.pointerId };
    this._select(id, event.shiftKey);
    this.container.querySelector('[data-cad-svg]')?.setPointerCapture?.(event.pointerId);
  }

  _placeAcceptancePoint(event) {
    const rect = this.container.querySelector('.occ-cad-room')?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    const room = roomDimensions(this.document);
    const position = [
      ((event.clientX - rect.left) / rect.width) * room[0],
      0,
      ((event.clientY - rect.top) / rect.height) * room[2],
    ];
    if (!positionInRoom(position, room)) return;

    const points = acceptancePoints(this.document);
    const ids = new Set(points.map((point) => point?.id));
    let index = 0;
    let id;
    do {
      id = `A${String(++index).padStart(2, '0')}`;
    } while (ids.has(id));
    this.document = { ...this.document, acceptance_points: [...points, { id, coordinates_m: position }] };
    this.placingAcceptancePoint = false;
    this._select(id);
    this._emitChange();
  }

  _renameAcceptancePoint() {
    const input = this.container.querySelector('[data-cad-acceptance-id]');
    const point = acceptancePoint(this.document, this.selectedId);
    if (!input || !point) return;
    const id = input.value;
    input.setCustomValidity('');
    if (id === point.id) return;
    if (!ACCEPTANCE_POINT_ID.test(id) || acceptancePoint(this.document, id)) {
      input.setCustomValidity('Gib eine eindeutige Kennung wie A01 oder J01 ein.');
      input.reportValidity();
      return;
    }
    point.id = id;
    this._select(id);
    this._emitChange();
  }

  _svgPoint(event) {
    const svg = this.container.querySelector('[data-cad-svg]');
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEWBOX.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEWBOX.height,
    };
  }

  _handlePointerMove(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    const point = this._svgPoint(event);
    if (!point) return;
    const room = roomDimensions(this.document);
    const radius = sensorMountRadius(this.document);
    if (this.drag.kind === 'calibration-position') {
      let position = svgToWorld(point.x, point.y, room, radius);
      position[0] = Math.min(room[0], Math.max(0, position[0]));
      position[2] = Math.min(room[2], Math.max(0, position[2]));
      if (this.snap) {
        position[0] = Math.round(position[0] / 0.05) * 0.05;
        position[2] = Math.round(position[2] / 0.05) * 0.05;
      }
      position[0] = Math.min(room[0], Math.max(0, position[0]));
      position[2] = Math.min(room[2], Math.max(0, position[2]));
      this.document = updateEntityPosition(this.document, this.drag.id, position);
      this._updateLiveMarker(this.drag.id);
      this._updateInspector();
      this._emitChange();
      return;
    }
    if (this.drag.kind === 'yaw') {
      const position = svgToWorld(point.x, point.y, room, radius);
      const yawMdeg = mmwaveYawToPointMdeg(this.document, position, this.drag.id);
      if (yawMdeg == null) return;
      this.document = updateMmwaveOrientation(this.document, { yaw_mdeg: yawMdeg }, this.drag.id);
      this.yawCalibration = null;
      this.placementRecommendation = null;
      this.placementError = '';
      this._updateMmwaveOrientation(this.drag.id);
      this._updateInspector();
      this._emitChange();
      return;
    }
    const position = svgToWorld(point.x, point.y, room, radius);
    const acceptance = acceptancePoint(this.document, this.drag.id);
    const interior = acceptance || (MMWAVE_IDS.includes(this.drag.id) && !mmwaveExteriorAllowed(this.document, this.drag.id));
    if (interior) {
      position[0] = Math.min(room[0], Math.max(0, position[0]));
      position[2] = Math.min(room[2], Math.max(0, position[2]));
    }
    if (this.snap) {
      position[0] = Math.round(position[0] / 0.05) * 0.05;
      position[2] = Math.round(position[2] / 0.05) * 0.05;
    }
    if (interior) {
      position[0] = Math.min(room[0], Math.max(0, position[0]));
      position[2] = Math.min(room[2], Math.max(0, position[2]));
    }
    if (acceptance) position[1] = entityPosition(this.document, this.drag.id)[1];
    this.placementRecommendation = null;
    this.placementError = '';
    this.document = updateEntityPosition(this.document, this.drag.id, position);
    this._updateLiveMarker(this.drag.id);
    this._updateInspector();
    this._emitChange();
  }

  _handlePointerUp(event) {
    if (event.type === 'pointercancel') this._ignoreSelectionClick = false;
    if (!this.drag || (event.pointerId != null && event.pointerId !== this.drag.pointerId)) return;
    this.drag = null;
    this._emitChange();
    this._updateValidation();
  }

  _handleKeyDown(event) {
    this._ignoreSelectionClick = false;
    if (event.key === 'Enter' && event.target.closest?.('[data-cad-acceptance-id]')) {
      event.preventDefault();
      this._renameAcceptancePoint();
      return;
    }
    if (event.key === 'Enter' && event.target.closest?.('[data-cad-wall-angle-input]')) {
      event.preventDefault();
      this._setSelectedWallAngle();
      return;
    }
    const yawHandle = event.target.closest?.('[data-cad-yaw-handle]');
    if (yawHandle && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const stepMdeg = event.shiftKey ? 10000 : 1000;
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      const nodeId = yawHandle.dataset.cadYawNode || MMWAVE_ID;
      const current = effectiveMmwaveYawMdeg(this.document, this.yawCalibration, nodeId);
      const next = ((current + direction * stepMdeg) % 360000 + 360000) % 360000;
      this.document = updateMmwaveOrientation(this.document, { yaw_mdeg: next }, nodeId);
      this.yawCalibration = null;
      this.placementRecommendation = null;
      this.placementError = '';
      this.render();
      this._emitChange();
      return;
    }
    const calibrationHandle = event.target.closest?.('[data-calibration-handle]');
    if (calibrationHandle && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const id = calibrationHandle.dataset.calibrationId;
      const current = entityPosition(this.document, id);
      const step = this.snap ? 0.05 : 0.01;
      if (event.key === 'ArrowUp') current[2] -= step;
      if (event.key === 'ArrowDown') current[2] += step;
      if (event.key === 'ArrowLeft') current[0] -= step;
      if (event.key === 'ArrowRight') current[0] += step;
      const room = roomDimensions(this.document);
      current[0] = Math.min(room[0], Math.max(0, current[0]));
      current[2] = Math.min(room[2], Math.max(0, current[2]));
      this.document = updateEntityPosition(this.document, id, current);
      this.render();
      this._emitChange();
      return;
    }
    const wall = event.target.closest?.('[data-wall-handle]');
    if (wall && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      this._select(wall.dataset.wallId, event.shiftKey);
      return;
    }
    const handle = event.target.closest?.('[data-geometry-handle]');
    if (!handle) return;
    if (['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      this._select(handle.dataset.geometryId, event.shiftKey);
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const id = handle.dataset.geometryId;
    const current = entityPosition(this.document, id);
    const step = this.snap ? 0.05 : 0.01;
    if (event.key === 'ArrowUp') current[2] -= step;
    if (event.key === 'ArrowDown') current[2] += step;
    if (event.key === 'ArrowLeft') current[0] -= step;
    if (event.key === 'ArrowRight') current[0] += step;
    const room = roomDimensions(this.document);
    const radius = sensorMountRadiusForEntity(this.document, id);
    current[0] = Math.min(room[0] + radius, Math.max(-radius, current[0]));
    current[2] = Math.min(room[2] + radius, Math.max(-radius, current[2]));
    this.placementRecommendation = null;
    this.placementError = '';
    this.document = updateEntityPosition(this.document, id, current);
    this.render();
    this._emitChange();
  }

  _handleFormChange(event) {
    if (event.target.closest?.('[data-cad-wall-angle-input]')) return;
    const distanceInput = event.target.closest?.('[data-cad-distance-input]');
    if (distanceInput) {
      this.distanceDraft = distanceInput.value;
      return;
    }
    const mmwaveYawInput = event.target.closest?.('[data-cad-mmwave-yaw]');
    if (mmwaveYawInput) {
      const nodeId = this.selectedId && MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
      const yawDegrees = numberValue(mmwaveYawInput.value, mmwaveYawMdeg(this.document, nodeId) / 1000);
      this.document = updateMmwaveOrientation(this.document, {
        yaw_mdeg: Math.max(-360000, Math.min(360000, Math.round(yawDegrees * 1000))),
      }, nodeId);
      this.yawCalibration = null;
      this.placementRecommendation = null;
      this.placementError = '';
      this._emitChange();
      this.render();
      return;
    }
    const mmwaveRawXInput = event.target.closest?.('[data-cad-mmwave-raw-x]');
    if (mmwaveRawXInput) {
      const nodeId = this.selectedId && MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
      this.document = updateMmwaveOrientation(this.document, {
        raw_x_inverted: Boolean(mmwaveRawXInput.checked),
      }, nodeId);
      this._emitChange();
      this.render();
      return;
    }
    const mmwaveExteriorInput = event.target.closest?.('[data-cad-mmwave-exterior]');
    if (mmwaveExteriorInput) {
      const nodeId = this.selectedId && MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
      this.document = updateMmwaveOrientation(this.document, {
        allow_exterior: Boolean(mmwaveExteriorInput.checked),
      }, nodeId);
      this.distanceDraft = null;
      this.distanceError = '';
      this.placementRecommendation = null;
      this.placementError = '';
      this._emitChange();
      this.render();
      return;
    }
    const sensorRadius = event.target.closest?.('[data-cad-sensor-radius]');
    if (sensorRadius) {
      const raw = sensorRadius.value;
      this.document = {
        ...this.document,
        sensor_mount_radius_m: raw === '' ? raw : numberValue(raw, sensorMountRadius(this.document)),
      };
      this.distanceDraft = null;
      this.distanceError = '';
      this.placementRecommendation = null;
      this.placementError = '';
      this._emitChange();
      this.render();
      return;
    }
    const coordinate = event.target.closest?.('[data-cad-coordinate]')?.dataset.cadCoordinate;
    if (coordinate) {
      const [id, indexText] = coordinate.split('.');
      const index = Number(indexText);
      if ((isDistanceMarker(this.document, id) || CALIBRATION_IDS.includes(id)) && [0, 1, 2].includes(index)) {
        const position = entityPosition(this.document, id);
        position[index] = numberValue(event.target.value, position[index]);
        this.document = updateEntityPosition(this.document, id, position);
        this.distanceDraft = null;
        this.distanceError = '';
        this.placementRecommendation = null;
        this.placementError = '';
        this._emitChange();
        this.render();
      }
      return;
    }
    const dimension = event.target.closest?.('[data-cad-dimension]')?.dataset.cadDimension;
    if (dimension != null) {
      const index = Number(dimension);
      if ([0, 1, 2].includes(index)) {
        const dimensions = roomDimensions(this.document);
        dimensions[index] = numberValue(event.target.value, dimensions[index]);
        this.document = updateRoomDimensions(this.document, dimensions);
        this.distanceDraft = null;
        this.distanceError = '';
        this.placementRecommendation = null;
        this.placementError = '';
        this._emitChange();
        this.render();
      }
    }
  }

  _selectedEntities(entities = selectableEntities(this.document)) {
    return this.selectedIds.map((id) => entities.find((entity) => entity.id === id)).filter(Boolean);
  }

  _validationState() {
    const validation = validateGeometryDraft(this.document);
    const errors = [...validation.errors];
    if (this.distanceError) errors.push(this.distanceError);
    return { ...validation, errors, valid: errors.length === 0 };
  }

  _setSelectedWallAngle() {
    const selection = mmwaveWallAngle(this.document, this._selectedEntities(), this.yawCalibration);
    const input = this.container.querySelector('[data-cad-wall-angle-input]');
    if (!selection || !input) return;
    const angle = Number(input.value);
    if (input.value.trim() === '' || !Number.isFinite(angle) || angle < 0 || angle > 90) {
      input.setCustomValidity('Bitte einen Winkel zwischen 0° und 90° eingeben.');
      input.reportValidity();
      input.setCustomValidity('');
      return;
    }
    // Of the four equivalent headings, keep the one nearest the current beam.
    // At a parallel/perpendicular tie, prefer the heading into the room.
    const wallYaw = { WALL_X0: 270, WALL_XMAX: 90, WALL_Z0: 0, WALL_ZMAX: 180 }[selection.wall.id];
    const candidates = [angle, 180 - angle, 180 + angle, 360 - angle].map((offset) => wallYaw + offset);
    const yaw = candidates.reduce((nearest, candidate) =>
      Math.abs(normalizeSignedDegrees(candidate - selection.yaw)) < Math.abs(normalizeSignedDegrees(nearest - selection.yaw)) - 1e-8
        ? candidate : nearest);
    const yawMdeg = ((Math.round(yaw * 1000) % 360000) + 360000) % 360000;
    this.document = updateMmwaveOrientation(this.document, { yaw_mdeg: yawMdeg }, selection.sensor.id);
    this.yawCalibration = null;
    this.placementRecommendation = null;
    this.placementError = '';
    this.render();
    this._emitChange();
  }

  _setSelectedDistance() {
    const selected = this._selectedEntities();
    if (selected.length !== 2) return;
    const input = this.container.querySelector('[data-cad-distance-input]');
    const raw = this.distanceDraft ?? input?.value ?? '';
    const marker = selected.find((entity) => entity.role !== 'wall');
    const walls = selected.filter((entity) => entity.role === 'wall');
    const wall = walls[0];
    const result = walls.length === 1
      ? setMarkerWallDistance(this.document, marker.id, wall.id, raw)
      : walls.length === 2
        ? setWallDistance(this.document, walls[0].id, walls[1].id, raw)
        : setPlanDistance(this.document, selected[0].id, selected[1].id, raw);
    if (result.error) {
      this.distanceDraft = raw;
      this.distanceError = result.error;
      this.render();
      return;
    }
    this.document = result.document;
    this.distanceDraft = formatNumber(Number(raw));
    this.distanceError = '';
    this.placementRecommendation = null;
    this.placementError = '';
    this.render();
    this._emitChange();
  }

  _applyOptimalMmwavePlacement() {
    const nodeId = this.selectedId && MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
    const result = calculateOptimalMmwavePlacement(this.document, nodeId);
    if (!result.ok) {
      this.placementRecommendation = null;
      this.placementError = result.error;
      this.render();
      return result;
    }
    const positioned = updateEntityPosition(this.document, nodeId, result.positionM);
    this.document = updateMmwaveOrientation(positioned, { yaw_mdeg: result.yawMdeg }, nodeId);
    this.yawCalibration = null;
    this.selectedIds = [nodeId];
    this.selectedId = nodeId;
    this.distanceDraft = null;
    this.distanceError = '';
    this.placementRecommendation = result;
    this.placementError = '';
    this.render();
    this._emitChange();
    return result;
  }

  _aimMmwaveAtReceiver(receiverId) {
    const nodeId = this.selectedId && MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
    const yawMdeg = mmwaveYawToReceiverMdeg(this.document, receiverId, nodeId);
    if (yawMdeg == null) {
      this.placementError = `Blickrichtung konnte nicht berechnet werden. Prüfe mmWave und ${receiverId}.`;
      this.render();
      return null;
    }
    this.document = updateMmwaveOrientation(this.document, { yaw_mdeg: yawMdeg }, nodeId);
    this.yawCalibration = null;
    this.selectedIds = [nodeId];
    this.selectedId = nodeId;
    this.placementRecommendation = null;
    this.placementError = '';
    this.render();
    this._emitChange();
    return yawMdeg;
  }

  _aimMmwaveAtEachOther() {
    const sensors = MMWAVE_IDS.map((nodeId) => mmwaveSensor(this.document, nodeId));
    const yawMdeg = sensors.every((sensor) => finitePosition(sensor?.mounting_position_m)
      && sensor.mounting_position_m.every(Number.isFinite))
      ? mmwaveYawToPointMdeg(this.document, sensors[1].mounting_position_m, MMWAVE_IDS[0])
      : null;
    if (yawMdeg == null) {
      this.placementRecommendation = null;
      this.placementError = 'Zum gegenseitigen Ausrichten werden zwei mmWave-Sensoren an verschiedenen gültigen x/z-Positionen benötigt.';
      this.render();
      return;
    }
    let next = updateMmwaveOrientation(this.document, { yaw_mdeg: yawMdeg % 360000 }, MMWAVE_IDS[0]);
    next = updateMmwaveOrientation(next, { yaw_mdeg: (yawMdeg + 180000) % 360000 }, MMWAVE_IDS[1]);
    this.document = next;
    this.yawCalibration = null;
    this.selectedId = MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
    this.selectedIds = [this.selectedId];
    this.placementRecommendation = null;
    this.placementError = '';
    this.distanceDraft = null;
    this.distanceError = '';
    this._emitChange();
    this.render();
  }

  /**
   * Recalculate the mmWave mount from the current room and node geometry.
   * This small public wrapper lets the surrounding setup form expose the same
   * action without reaching into the editor's event handler.
   */
  calculateOptimalMmwavePlacement() {
    return this._applyOptimalMmwavePlacement();
  }

  _updateLiveMarker(id) {
    const calibration = Boolean(calibrationDeviceId(id));
    const selector = calibration
      ? `[data-calibration-id="${CSS.escape(id)}"]`
      : `[data-geometry-id="${CSS.escape(id)}"]`;
    const marker = this.container.querySelector(selector);
    if (!marker) return;
    const point = worldToSvg(entityPosition(this.document, id), roomDimensions(this.document), sensorMountRadius(this.document));
    marker.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`);
    const label = calibration ? `${calibrationDeviceId(id)} Kalibrierstandpunkt` : id;
    marker.setAttribute('aria-label', `${label} bei ${formatNumber(entityPosition(this.document, id)[0])} x ${formatNumber(entityPosition(this.document, id)[2])} m`);
    this._updateMarkerLabels();
    this._updateSelectionLine();
    if (MMWAVE_IDS.includes(id)) this._updateMmwaveOrientation(id);
  }

  _updateMarkerLabels() {
    // Device labels come first in the SVG, so calibration labels yield to them.
    const labels = [...(this.container.querySelectorAll?.('[data-cad-marker-label]') || [])];
    const measured = labels.map((label) => {
      label.setAttribute('x', '14');
      label.setAttribute('y', '-10');
      const transform = label.parentElement.transform.baseVal.consolidate().matrix;
      return { x: transform.e, y: transform.f, box: label.getBBox() };
    });
    layoutCadMarkerLabels(measured).forEach((position, index) => {
      labels[index].setAttribute('x', position.x);
      labels[index].setAttribute('y', position.y);
    });
  }

  _updateMmwaveOrientation(nodeId = MMWAVE_ID) {
    const geometry = mmwaveOrientationGeometry(
      this.document,
      roomDimensions(this.document),
      sensorMountRadius(this.document),
      this.yawCalibration,
      nodeId,
    );
    this.container.querySelector(`[data-cad-mmwave-fov="${nodeId}"]`)?.setAttribute('d', geometry.sectorPath);
    this.container.querySelector(`[data-cad-mmwave-direction="${nodeId}"]`)?.setAttribute('d', geometry.directionPath);
    const centerline = this.container.querySelector(`[data-cad-mmwave-centerline="${nodeId}"]`);
    if (centerline) {
      centerline.setAttribute('x1', geometry.origin.x.toFixed(2));
      centerline.setAttribute('y1', geometry.origin.y.toFixed(2));
      centerline.setAttribute('x2', geometry.centerEnd.x.toFixed(2));
      centerline.setAttribute('y2', geometry.centerEnd.y.toFixed(2));
    }
    const handle = this.container.querySelector(`[data-cad-yaw-handle][data-cad-yaw-node="${nodeId}"]`);
    if (handle) {
      handle.setAttribute('transform', `translate(${geometry.handle.x.toFixed(2)} ${geometry.handle.y.toFixed(2)})`);
      handle.setAttribute('aria-valuenow', geometry.yawDegrees.toFixed(3));
    }
    const wallAngle = mmwaveWallAngle(this.document, this._selectedEntities(), this.yawCalibration);
    if (wallAngle?.sensor.id === nodeId) {
      const drawing = mmwaveWallAngleMarkup(wallAngle, roomDimensions(this.document), sensorMountRadius(this.document));
      const overlay = this.container.querySelector('[data-cad-wall-angle]');
      if (overlay) overlay.innerHTML = drawing;
      const hint = this.container.querySelector('[data-cad-wall-angle-hint]');
      if (hint) hint.textContent = mmwaveWallAngleHint(wallAngle, drawing);
    }
  }

  _updateSelectionLine() {
    const line = this.container.querySelector('[data-cad-selection-line]');
    if (!line) return;
    const points = selectionConnectionPoints(this._selectedEntities(), roomDimensions(this.document), sensorMountRadius(this.document));
    if (!points) return;
    const [first, second] = points;
    const attributes = {
      x1: first.x.toFixed(2),
      y1: first.y.toFixed(2),
      x2: second.x.toFixed(2),
      y2: second.y.toFixed(2),
    };
    this.container.querySelectorAll('[data-cad-selection-line]').forEach((selectionLine) => {
      Object.entries(attributes).forEach(([name, value]) => selectionLine.setAttribute(name, value));
    });
  }

 _updateInspector() {
    const entity = selectableEntities(this.document).find((candidate) => candidate.id === this.selectedId);
    if (!entity) return;
    const selectedMmwaveId = MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
    const ownerDocument = this.container.ownerDocument ?? globalThis.document;
    [0, 1, 2].forEach((index) => {
      const input = this.container.querySelector(`[data-cad-coordinate="${this.selectedId}.${index}"]`);
      if (input && ownerDocument?.activeElement !== input) input.value = formatNumber(entity.position_m[index]);
    });
    const radiusInput = this.container.querySelector('[data-cad-sensor-radius]');
    if (radiusInput && ownerDocument?.activeElement !== radiusInput) radiusInput.value = formatNumber(sensorMountRadius(this.document));
    const mmwaveExteriorInput = this.container.querySelector('[data-cad-mmwave-exterior]');
    if (mmwaveExteriorInput && ownerDocument?.activeElement !== mmwaveExteriorInput) {
      mmwaveExteriorInput.checked = mmwaveExteriorAllowed(this.document, selectedMmwaveId);
    }
    const yawInput = this.container.querySelector('[data-cad-mmwave-yaw]');
    if (yawInput && ownerDocument?.activeElement !== yawInput) yawInput.value = mmwaveYawMdeg(this.document, selectedMmwaveId) / 1000;
    const wallAngle = mmwaveWallAngle(this.document, this._selectedEntities(), this.yawCalibration);
    const wallAngleInput = this.container.querySelector('[data-cad-wall-angle-input]');
    if (wallAngleInput && wallAngle && ownerDocument?.activeElement !== wallAngleInput) wallAngleInput.value = wallAngle.angle;
    const rawXInput = this.container.querySelector('[data-cad-mmwave-raw-x]');
    if (rawXInput && ownerDocument?.activeElement !== rawXInput) {
      rawXInput.checked = mmwaveSensor(this.document, selectedMmwaveId)?.raw_x_inverted === true;
    }
    const selection = this.container.querySelector('[data-cad-selection]');
    if (selection) selection.textContent = this.selectedIds.map((id) => selectableLabel(id)).join(' · ');
    const point = acceptancePoint(this.document, this.drag?.id);
    if (point) {
      const room = roomDimensions(this.document);
      for (const wallId of WALL_IDS) {
        const value = this.container.querySelector(`[data-cad-acceptance-distance="${point.id}.${wallId}"]`);
        if (value) value.textContent = `${formatNumber(markerWallDistance(point.coordinates_m, wallId, room))} m`;
      }
    }
   this._updateValidation();
 }

  _updateValidation() {
    const validation = this._validationState();
    const status = this.container.querySelector('[data-cad-validation]');
    if (status) {
      status.textContent = validation.valid ? 'GEOMETRIE GÜLTIG' : `${validation.errors.length} BLOCKER`;
      status.className = `occ-cad-validation ${validation.valid ? 'is-valid' : 'is-invalid'}`;
    }
    const errors = this.container.querySelector('[data-cad-errors]');
    if (errors) {
      errors.className = `occ-cad-errors ${validation.valid ? 'is-valid' : 'is-invalid'}`;
      errors.innerHTML = validation.errors.length
        ? validation.errors.map((error) => `<li>${escapeHTML(error)}</li>`).join('')
        : mmwaveExteriorAllowed(this.document)
          ? '<li>Marker liegen im Raum oder im Außenradius.</li>'
          : '<li>mmWave liegt im Innenraum; TX/RX dürfen den Außenradius nutzen.</li>';
    }
  }

  _updateToolbar() {
    const button = this.container.querySelector('[data-cad-action="toggle-snap"]');
    if (button) button.textContent = `Rasterfang ${this.snap ? 'AN' : 'AUS'}`;
  }

  render() {
    if (!this.container) return;
    const room = roomDimensions(this.document);
    const radius = sensorMountRadius(this.document);
    const entities = selectableEntities(this.document);
    const selectedEntities = this._selectedEntities(entities);
    this.selectedIds = selectedEntities.map((entity) => entity.id);
    this.selectedId = this.selectedIds[0] ?? null;
    const activeMmwaveIds = entities.filter((entity) => entity.role === 'mmwave').map((entity) => entity.id);
    const selectedMmwaveId = this.selectedId && MMWAVE_IDS.includes(this.selectedId) ? this.selectedId : MMWAVE_ID;
    const allowMmwaveExterior = mmwaveExteriorAllowed(this.document, selectedMmwaveId);
    const markersMarkup = entities.filter((entity) => entity.role !== 'wall')
      .map((entity) => markerMarkup(entity, room, this.selectedIds, radius)).join('');
    const wallAngle = mmwaveWallAngle(this.document, selectedEntities, this.yawCalibration);
    const wallAngleDrawing = wallAngle ? mmwaveWallAngleMarkup(wallAngle, room, radius) : '';
    const validation = this._validationState();
    const selectedPair = selectedEntities.length === 2 ? selectedEntities : null;
    const selectionLine = wallAngle ? '' : selectionLineMarkup(selectedEntities, room, radius);
    const pairMarker = selectedPair?.find((entity) => entity.role !== 'wall');
    const pairWall = selectedPair?.find((entity) => entity.role === 'wall');
    const wallPair = selectedPair?.every((entity) => entity.role === 'wall') ? selectedPair : null;
    const markerPair = selectedPair?.every((entity) => isDistanceMarker(this.document, entity.id)) ? selectedPair : null;
    const wallPairAxisIndex = wallPair ? wallPairAxis(wallPair[0].id, wallPair[1].id) : null;
    const wallPairDimensionLabel = wallPairAxisIndex === 0
      ? 'Raumlänge L'
      : wallPairAxisIndex === 2
        ? 'Raumbreite B'
        : null;
    const pairDistance = pairWall && pairMarker && isDistanceMarker(this.document, pairMarker.id)
      ? markerWallDistance(pairMarker.position_m, pairWall.id, room)
      : wallPair
        ? wallPairDistance(this.document, wallPair[0].id, wallPair[1].id)
        : markerPair
        ? planDistance(markerPair[0].position_m, markerPair[1].position_m)
        : null;
    const distanceValue = this.distanceDraft ?? (pairDistance == null ? '' : formatNumber(pairDistance));
    const coordinateMarker = selectedEntities.find((entity) => isDistanceMarker(this.document, entity.id))
      || (selectedEntities.length === 1 && selectedEntities[0].role === 'calibration' ? selectedEntities[0] : null);
    const selectedPosition = coordinateMarker?.position_m || [0, 0, 0];
    const selectionLabel = this.selectedIds.length
      ? this.selectedIds.map((id) => selectableLabel(id)).join(' · ')
      : 'Keine Auswahl';
    const pairLabel = selectedPair?.map((entity) => selectableLabel(entity.id)).join(' · ');
    const fixedEntity = wallPairDimensionLabel ? wallPair.find((entity) => entity.id.endsWith('0')) : pairWall || markerPair?.[0];
    const movingEntity = wallPairDimensionLabel
      ? wallPair.find((entity) => entity.id.endsWith('MAX'))
      : pairWall ? pairMarker : markerPair?.[1];
    const wallAxis = pairWall?.id.startsWith('WALL_X') ? 0 : 2;
    const markerRadius = pairMarker ? sensorMountRadiusForEntity(this.document, pairMarker.id) : 0;
    const distanceBounds = wallPair ? 'min="0.1"' : pairWall
      ? `min="${-markerRadius}" max="${room[wallAxis] + markerRadius}"`
      : 'min="0.01"';
    const pairRoles = fixedEntity && movingEntity
      ? `<span>Bleibt fest · ${escapeHTML(selectableLabel(fixedEntity.id))}</span><span>Wird verschoben · ${escapeHTML(selectableLabel(movingEntity.id))}</span>`
      : '';
    const pairDistanceMarkup = selectedPair
      ? wallPair && pairDistance == null
        ? `<div class="occ-cad-distance-selection"><strong>${escapeHTML(pairLabel)}</strong><span>Für einen Raumabstand müssen die linke/rechte oder obere/untere Wand gemeinsam gewählt werden.</span>${this.distanceError ? `<p class="occ-cad-distance-error" role="alert">${escapeHTML(this.distanceError)}</p>` : ''}</div>`
        : pairDistance == null
        ? `<div class="occ-cad-distance-selection"><strong>${escapeHTML(pairLabel)}</strong><span>Für diesen Abstand sind zwei passende Elemente erforderlich.</span></div>`
        : `<div class="occ-cad-distance-selection">${pairRoles}<span>${wallPairDimensionLabel ? `Abstand = ${wallPairDimensionLabel}` : 'aktuell'} · ${formatNumber(pairDistance)} m</span></div>
          ${markerPair ? '<button type="button" class="occ-button occ-button-quiet" data-cad-action="swap-distance-roles">Rollen tauschen</button>' : ''}
          <label class="occ-cad-input"><span>${wallPairDimensionLabel || (pairWall ? 'Wandabstand' : 'Abstand x/z')} (m)</span><input type="number" ${distanceBounds} step="0.01" data-cad-distance-input value="${escapeHTML(distanceValue)}"></label>
          <button type="button" class="occ-button occ-button-primary" data-cad-action="set-distance">Setzen</button>
          ${this.distanceError ? `<p class="occ-cad-distance-error" role="alert">${escapeHTML(this.distanceError)}</p>` : ''}
          ${wallPairDimensionLabel ? `<p class="occ-cad-helper">Ändert ${wallPairDimensionLabel}. Marker bleiben unverändert.</p>` : pairWall ? `<p class="occ-cad-helper">Senkrecht zur Wand${markerRadius > 0 ? ' · negativ = außen' : ''}.</p>` : ''}`
      : '';
    const coordinateMarkup = coordinateMarker
      ? `<div class="occ-cad-inspector-section"><span class="occ-cad-section-label">${escapeHTML(coordinateMarker.id)} [x / y / z] m</span><div class="occ-cad-dimension-grid">${inspectorInput('x', selectedPosition[0], `${coordinateMarker.id}.0`)}${inspectorInput('y', selectedPosition[1], `${coordinateMarker.id}.1`)}${inspectorInput('z', selectedPosition[2], `${coordinateMarker.id}.2`)}</div></div>`
      : `<div class="occ-cad-inspector-section"><span class="occ-cad-section-label">${escapeHTML(selectionLabel)}</span><p class="occ-cad-helper">Mit Shift zwei Marker, einen Marker und eine Wand oder zwei gegenüberliegende Wände auswählen.</p></div>`;
    const acceptanceMarkup = selectedEntities.filter((entity) => entity.role === 'acceptance').map((entity) =>
      `<div class="occ-cad-inspector-section">
        ${selectedEntities.length === 1 ? `<label class="occ-cad-input"><span>Kennung</span><input type="text" data-cad-acceptance-id value="${escapeHTML(entity.id)}"></label>
        <button type="button" class="occ-button occ-button-quiet" data-cad-action="rename-acceptance-point">Kennung übernehmen</button>` : ''}
        <span class="occ-cad-section-label">${entity.id} · Wandabstände</span>
        <div class="occ-cad-distance-selection">${WALL_IDS.map((id) => `<span>${wallLabel(id)} · <strong data-cad-acceptance-distance="${entity.id}.${id}">${formatNumber(markerWallDistance(entity.position_m, id, room))} m</strong></span>`).join('')}</div>
        ${selectedEntities.length === 1 ? '<p class="occ-cad-helper">Mit Shift eine X- oder Z-Wand wählen und den gemessenen Abstand setzen.</p>' : ''}
      </div>`).join('');
    const calibrationDevice = calibrationDeviceId(coordinateMarker?.id);
    const calibrationMarkup = calibrationDevice
      ? `<div class="occ-cad-inspector-section"><span class="occ-cad-section-label">${escapeHTML(calibrationDevice)} · optionaler Ground Truth</span><p class="occ-cad-helper">Die kleine Bodenmarkierung beschreibt deinen tatsächlichen Standpunkt. Ohne eigene Position wird die Geräteposition verwendet.</p>${hasCalibrationPosition(this.document, calibrationDevice) ? '<button type="button" class="occ-button occ-button-quiet" data-cad-action="clear-calibration-position">Geräteposition wieder als Fallback verwenden</button>' : '<p class="occ-cad-helper">Aktuell: Geräteposition als Fallback. Ziehe die Markierung, um den Standpunkt festzulegen.</p>'}</div>`
      : '';
    const mmwaveOrientationInspector = MMWAVE_IDS.includes(coordinateMarker?.id)
      ? `<div class="occ-cad-inspector-section" data-cad-mmwave-orientation><span class="occ-cad-section-label">${escapeHTML(coordinateMarker.id)} Blickrichtung</span><label class="occ-cad-input"><span>Basis-Yaw (°)</span><input type="number" min="-360" max="360" step="0.001" data-cad-mmwave-yaw value="${escapeHTML(mmwaveYawMdeg(this.document, coordinateMarker.id) / 1000)}"></label><button type="button" class="occ-button occ-button-quiet" data-cad-action="aim-mmwave-rx1">Auf RX1 ausrichten</button>${activeMmwaveIds.length === 2 ? '<button type="button" class="occ-button occ-button-quiet" data-cad-action="aim-mmwave-pair">Beide aufeinander ausrichten</button>' : ''}<label class="occ-cad-checkbox"><input type="checkbox" data-cad-mmwave-raw-x ${mmwaveSensor(this.document, coordinateMarker.id)?.raw_x_inverted === true ? 'checked' : ''}><span>Radar-Links/Rechts spiegeln</span></label>${this.yawCalibration?.node_id === coordinateMarker.id && Number(this.yawCalibration.base_yaw_mdeg) === mmwaveYawMdeg(this.document, coordinateMarker.id) ? `<p class="occ-cad-helper"><strong>Kalibriert wirksam: ${(Number(this.yawCalibration.optimized_yaw_mdeg) / 1000).toFixed(1)}°</strong> · Korrektur ${(Number(this.yawCalibration.correction_mdeg) / 1000).toFixed(1)}° aus ${escapeHTML(this.yawCalibration.point_count)} RX/TX-Punkten.</p>` : ''}<p class="occ-cad-helper">Linie + halbe Pfeilspitze = Blickrichtung · Fläche = ${MMWAVE_HORIZONTAL_FOV_DEG}° Sichtfeld bis max. ${MMWAVE_MAX_RANGE_M} m · Griff ziehen oder Basiswinkel exakt eingeben. Sensor wählen + Shift-Klick auf eine Wand: Winkel zur Wand einstellen. Eine manuelle Änderung ersetzt die angezeigte Kalibrierkorrektur im Entwurf. Die Spiegelung bleibt unabhängig vom Winkel.</p></div>`
      : '';
    const placementMarkup = this.placementRecommendation
      ? `<div class="occ-cad-inspector-section" data-cad-mmwave-placement role="status"><span class="occ-cad-section-label">BERECHNETE MMWAVE-POSITION</span><div class="occ-cad-distance-selection"><strong>100% geometrische 2D-Abdeckung</strong><span>${escapeHTML(this.placementRecommendation.label)} · yaw ${formatNumber(this.placementRecommendation.yawMdeg / 1000)}°</span></div><p class="occ-cad-helper">Max. Raumdistanz ${formatNumber(this.placementRecommendation.maxRoomDistanceM)} m · Sichtwinkel ${formatNumber(this.placementRecommendation.coverageAngleDeg)}° · TX/RX ${this.placementRecommendation.referencePointsCovered}/${this.placementRecommendation.referencePointCount} im Sichtfeld.</p><p class="occ-cad-helper">Idealmodell ohne Möbel, Abschattung und vertikale Einschränkungen. Position erst nach realer Prüfung speichern.</p></div>`
      : this.placementError
        ? `<p class="occ-cad-distance-error" data-cad-mmwave-placement-error role="alert">${escapeHTML(this.placementError)}</p>`
        : '';
    this.container.innerHTML = `
      <div class="occ-cad-toolbar">
          <div><span class="occ-cad-kicker">CAD / TOPPLAN</span><strong>Raum</strong><small>Klick: Auswahl · Leer: löschen · Shift: zweites Element · Drag: x/z · y: Höhe</small><div class="occ-cad-legend">${['TX', 'RX1', 'RX2', 'RX3', 'RX4', ...activeMmwaveIds].map(deviceLegendItem).join('')}<span class="occ-cad-legend-item">·K = Kalibrierstandpunkt</span><span class="occ-cad-legend-item">mmWave: ${MMWAVE_HORIZONTAL_FOV_DEG}° · max. ${MMWAVE_MAX_RANGE_M} m</span></div></div>
        <div class="occ-cad-toolbar-actions"><span data-cad-validation class="occ-cad-validation ${validation.valid ? 'is-valid' : 'is-invalid'}">${validation.valid ? 'GEOMETRIE GÜLTIG' : `${validation.errors.length} BLOCKER`}</span>
          <button type="button" class="occ-button occ-button-quiet" data-cad-action="add-acceptance-point">${this.placingAcceptancePoint ? 'Platzierung abbrechen' : '+ Abnahmepunkt'}</button>
          <button type="button" class="occ-button occ-button-primary" data-cad-action="calculate-mmwave-placement">mmWave-Position berechnen</button><button type="button" class="occ-button occ-button-primary" data-cad-action="save-positions" ${this.saveDisabled ? 'disabled' : ''}>Geometrie speichern</button>${this.setupDraftActionMarkup}<button type="button" class="occ-button occ-button-quiet" data-cad-action="toggle-snap">Rasterfang ${this.snap ? 'AN' : 'AUS'}</button></div>
      </div>
      ${this.placingAcceptancePoint ? '<p class="occ-cad-helper" role="status">Für den Abnahmepunkt in den Raum klicken.</p>' : ''}
      <div class="occ-cad-layout">
        <div class="occ-cad-viewport" data-cad-viewport>
          <svg data-cad-svg viewBox="0 0 ${VIEWBOX.width} ${VIEWBOX.height}" role="img" aria-label="CAD-Draufsicht des Raum-Setups. Klick auf eine freie Fläche, auch außerhalb des Raums, hebt die Auswahl auf.">
            <defs><pattern id="occCadHexGrid" width="48" height="27.7128" patternUnits="userSpaceOnUse"><path d="M 8 0 H 24 L 32 13.8564 L 24 27.7128 H 8 L 0 13.8564 Z M 32 13.8564 H 48" fill="none" stroke="rgba(17,17,17,.14)" stroke-width="1" /></pattern><clipPath id="occCadPlotClip"><rect x="${VIEWBOX.plot.x}" y="${VIEWBOX.plot.y}" width="${VIEWBOX.plot.width}" height="${VIEWBOX.plot.height}"></rect></clipPath></defs>
            <rect class="occ-cad-surface" x="0" y="0" width="${VIEWBOX.width}" height="${VIEWBOX.height}"></rect>
            ${sensorZoneMarkup(radius)}
            <rect class="occ-cad-minor-grid" x="${VIEWBOX.plot.x}" y="${VIEWBOX.plot.y}" width="${VIEWBOX.plot.width}" height="${VIEWBOX.plot.height}" fill="url(#occCadHexGrid)"></rect>
            ${roomTitleMarkup(room, this.setupSource)}
            ${rulerMarkup(room, radius)}
            ${roomRectMarkup(room, radius)}
            <g clip-path="url(#occCadPlotClip)">${activeMmwaveIds.map((nodeId) => mmwaveOrientationMarkup(this.document, room, radius, this.selectedIds.includes(nodeId), this.yawCalibration, nodeId)).join('')}</g>
            <g class="occ-cad-walls">${wallMarkup(room, this.selectedIds, radius)}</g>
            ${axisMarkup(room, radius)}
            ${selectionLine}
            ${wallAngle ? `<g class="occ-cad-wall-angle" data-cad-wall-angle style="--device-color: ${MMWAVE_COLORS[wallAngle.sensor.id]}" aria-hidden="true">${wallAngleDrawing}</g>` : ''}
            <g class="occ-cad-markers">${markersMarkup}</g>
          </svg>
        </div>
        <aside class="occ-cad-inspector" aria-label="CAD Inspector">
          <div class="occ-cad-inspector-kicker">INSPECTOR</div>
          <div class="occ-cad-selection-row"><span>Auswahl</span><strong data-cad-selection>${escapeHTML(selectionLabel)}</strong></div>
          ${wallAngle ? `<div class="occ-cad-inspector-section">
            <span class="occ-cad-section-label">${escapeHTML(wallAngle.sensor.id)} · ${escapeHTML(wallAngle.wall.label)}</span>
            <label class="occ-cad-input"><span>Winkel zur Wand (°)</span><input type="number" min="0" max="90" step="0.001" required data-cad-wall-angle-input aria-describedby="occCadWallAngleHelp" value="${wallAngle.angle}"></label>
            <button type="button" class="occ-button occ-button-primary" data-cad-action="set-wall-angle">Winkel setzen</button>
            <p class="occ-cad-helper" id="occCadWallAngleHelp">Kleiner Winkel zwischen Strahl und Wand: 0° parallel, 90° senkrecht. Die bisherige Ausrichtungsseite bleibt erhalten.</p>
            <p class="occ-cad-helper" data-cad-wall-angle-hint>${mmwaveWallAngleHint(wallAngle, wallAngleDrawing)}</p>
          </div>` : ''}
          <div class="occ-cad-inspector-section"><span class="occ-cad-section-label">Raum [L / H / B] m</span><div class="occ-cad-dimension-grid">${[0, 1, 2].map((index) => `<label class="occ-cad-input"><span>${['L', 'H', 'B'][index]}</span><input type="number" min="0.1" step="0.01" data-cad-dimension="${index}" value="${escapeHTML(formatNumber(room[index]))}"></label>`).join('')}</div></div>
          <div class="occ-cad-inspector-section"><span class="occ-cad-section-label">Sensorzone</span><label class="occ-cad-input"><span>Außenradius (m)</span><input type="number" min="0" max="${MAX_SENSOR_MOUNT_RADIUS_M}" step="0.05" data-cad-sensor-radius value="${escapeHTML(formatNumber(radius))}"></label><label class="occ-cad-checkbox"><input type="checkbox" data-cad-mmwave-exterior ${allowMmwaveExterior ? 'checked' : ''}><span>mmWave darf außerhalb des Raums montiert werden</span></label><p class="occ-cad-helper">${allowMmwaveExterior ? 'TX, RX und mmWave dürfen den eingestellten Außenradius nutzen; Y bleibt im Raum.' : 'Innenraum-only: mmWave muss vollständig innerhalb der Raumgrenzen liegen. TX/RX behalten den Außenradius.'}</p></div>
          ${selectedPair ? `<div class="occ-cad-inspector-section occ-cad-distance-section"><span class="occ-cad-section-label">${wallPair ? 'Abstand zwischen Wänden' : pairWall ? 'Abstand zur Wand' : 'Abstand in der Draufsicht'}</span>${pairDistanceMarkup}</div>` : ''}
          ${coordinateMarkup}
          ${acceptanceMarkup}
          ${calibrationMarkup}
          ${mmwaveOrientationInspector}
          ${placementMarkup}
          <p class="occ-cad-helper">Ziehen/Pfeile. Raster 5 cm. Speichern übernimmt.</p>
          <ul class="occ-cad-errors ${validation.valid ? 'is-valid' : 'is-invalid'}" data-cad-errors>${validation.errors.length ? validation.errors.map((error) => `<li>${escapeHTML(error)}</li>`).join('') : allowMmwaveExterior ? '<li>Marker liegen im Raum oder im Außenradius.</li>' : '<li>mmWave liegt im Innenraum; TX/RX dürfen den Außenradius nutzen.</li>'}</ul>
        </aside>
      </div>
    `;
    this._updateMarkerLabels();
  }
}

export default RoomGeometryEditor;
