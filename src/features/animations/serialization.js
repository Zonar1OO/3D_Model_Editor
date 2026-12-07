const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isFiniteNumber = value => typeof value === 'number' && Number.isFinite(value);

function cleanVector(value, length, fallback) {
  if (!Array.isArray(value) || value.length !== length || !value.every(isFiniteNumber)) return fallback;
  return value.map(number => Math.round(number * 10000) / 10000);
}

function cleanTrack(track, { expressions = false } = {}) {
  if (!isRecord(track)) return {};
  const result = {};
  for (const [name, value] of Object.entries(track)) {
    if (!name || name.length > 200) continue;
    if (expressions) {
      const amount = typeof value === 'number' ? value : isRecord(value) ? Number(value.value) : Number.NaN;
      if (Number.isFinite(amount)) result[name] = Math.max(0, Math.min(1, amount));
      continue;
    }
    if (!isRecord(value)) continue;

    const entry = {};
    const rotation = cleanVector(value.rot, 4, null);
    const position = cleanVector(value.pos, 3, null);
    const scale = cleanVector(value.scl, 3, null);
    if (rotation && Math.hypot(...rotation) > 1e-8) {
      const length = Math.hypot(...rotation);
      entry.rot = rotation.map(component => Math.round((component / length) * 10000) / 10000);
    }
    if (position) entry.pos = position;
    if (scale) entry.scl = scale.map(component => Math.max(0.001, component));
    if (entry.rot || entry.pos || entry.scl) result[name] = entry;
  }
  return result;
}

function cleanKeyframe(keyframe, duration, { uid, preserveIds }) {
  if (!isRecord(keyframe) || !isFiniteNumber(keyframe.time)) return null;
  return {
    id: preserveIds && typeof keyframe.id === 'string' ? keyframe.id : uid(),
    time: Math.max(0, Math.min(duration, keyframe.time)),
    bones: cleanTrack(keyframe.bones),
    springs: cleanTrack(keyframe.springs),
    expressions: cleanTrack(keyframe.expressions, { expressions: true })
  };
}

/** Validate and normalize imported animation JSON before it enters app state. */
export function normalizeImportedAnimations(data, {
  uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
  minDuration = 0.5,
  maxDuration = 300,
  preserveIds = false
} = {}) {
  const source = Array.isArray(data)
    ? data
    : Array.isArray(data?.animations)
      ? data.animations
      : Array.isArray(data?.keyframes)
        ? [data]
        : [];

  const animations = [];
  for (const raw of source) {
    if (!isRecord(raw) || !Array.isArray(raw.keyframes)) continue;
    const parsedDuration = Number(raw.duration);
    const duration = Math.max(minDuration, Math.min(maxDuration,
      Number.isFinite(parsedDuration) && parsedDuration > 0 ? parsedDuration : 5));
    const animationId = preserveIds && typeof raw.id === 'string' ? raw.id : uid();

    // A malformed file can contain a huge timeline; cap it before allocating UI nodes.
    const keyframes = raw.keyframes
      .slice(0, 10000)
      .map(keyframe => cleanKeyframe(keyframe, duration, { uid, preserveIds }))
      .filter(Boolean)
      .sort((left, right) => left.time - right.time);

    // Keep the last key at a duplicate timestamp. This avoids zero-length interpolation spans.
    const uniqueKeyframes = [];
    for (const keyframe of keyframes) {
      const previous = uniqueKeyframes.at(-1);
      if (previous && Math.abs(previous.time - keyframe.time) < 0.0001) {
        uniqueKeyframes[uniqueKeyframes.length - 1] = keyframe;
      } else {
        uniqueKeyframes.push(keyframe);
      }
    }

    animations.push({
      id: animationId,
      name: String(raw.name || 'Импортированная').slice(0, 120),
      duration,
      easing: raw.easing === 'smooth' ? 'smooth' : 'linear',
      keyframes: uniqueKeyframes
    });
  }
  return animations;
}

/** Strip runtime caches before storing or exporting animation state. */
export function createAnimationExportDocument(animations) {
  const safeAnimations = (animations || []).map(animation => ({
    id: animation.id,
    name: animation.name,
    duration: animation.duration,
    easing: animation.easing === 'smooth' ? 'smooth' : 'linear',
    keyframes: (animation.keyframes || []).map(keyframe => ({
      id: keyframe.id,
      time: keyframe.time,
      bones: keyframe.bones || {},
      springs: keyframe.springs || {},
      expressions: keyframe.expressions || {}
    }))
  }));
  return { format: 'vrm-anim-studio', version: 2, animations: safeAnimations };
}
