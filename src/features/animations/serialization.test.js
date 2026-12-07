import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnimationExportDocument, normalizeImportedAnimations } from './serialization.js';

let nextId = 0;
const uid = () => `id-${++nextId}`;

test('normalizes, sorts, clamps, and deduplicates imported keyframes', () => {
  const [animation] = normalizeImportedAnimations({ animations: [{
    id: 'incoming',
    name: '  Walk  ',
    duration: 2,
    easing: 'smooth',
    keyframes: [
      { time: 3, bones: { hips: { rot: [0, 0, 0, 2], pos: [1, 2, 3] } } },
      { time: 1, expressions: { happy: 0.4 } },
      { time: 1, expressions: { happy: 0.8 } },
      { time: NaN, bones: {} },
      null
    ]
  }] }, { uid });

  assert.equal(animation.id, 'id-1');
  assert.equal(animation.name, '  Walk  ');
  assert.equal(animation.duration, 2);
  assert.equal(animation.easing, 'smooth');
  assert.equal(animation.keyframes.length, 2);
  assert.deepEqual(animation.keyframes.map(keyframe => keyframe.time), [1, 2]);
  assert.deepEqual(animation.keyframes[0].expressions, { happy: 0.8 });
  assert.deepEqual(animation.keyframes[1].bones.hips.rot, [0, 0, 0, 1]);
});

test('drops invalid tracks and clamps expression weights', () => {
  const [animation] = normalizeImportedAnimations([{ duration: 0, keyframes: [{
    time: 0,
    bones: {
      badRotation: { rot: [0, 0, 0] },
      goodPosition: { pos: [0.123456, 0, -0.5], scl: [1, 0, 1] }
    },
    expressions: { happy: 4, sad: -2, invalid: 'nope' }
  }] }], { uid });

  assert.equal(animation.duration, 5);
  assert.deepEqual(animation.keyframes[0].bones, {
    goodPosition: { pos: [0.1235, 0, -0.5], scl: [1, 0.001, 1] }
  });
  assert.deepEqual(animation.keyframes[0].expressions, { happy: 1, sad: 0 });
});

test('exports only public animation fields, not runtime caches', () => {
  const animation = {
    id: 'a', name: 'Test', duration: 1, easing: 'linear', _boneUnion: ['hips'],
    keyframes: [{ id: 'k', time: 0, bones: {}, springs: {}, expressions: {}, _internal: true }]
  };
  const exported = createAnimationExportDocument([animation]);

  assert.deepEqual(Object.keys(exported), ['format', 'version', 'animations']);
  assert.equal(exported.animations[0]._boneUnion, undefined);
  assert.equal(exported.animations[0].keyframes[0]._internal, undefined);
});
