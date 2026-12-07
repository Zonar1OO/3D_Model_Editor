import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mapSkinBones, normalizeBoneName, resolveHumanoidBone, retargetSkinnedMeshes } from './rigging.js';

function makeCharacter(names) {
  const bones = new Map(names.map(name => [name, { rawNode: { name, parent: null } }]));
  return {
    bones,
    vrm: {
      humanoid: {
        getRawBoneNode(name) { return bones.get(name)?.rawNode || null; }
      }
    }
  };
}

test('normalizes common VRM, Mixamo, and Blender bone labels', () => {
  assert.equal(normalizeBoneName('Armature|mixamorig:LeftArm'), 'leftarm');
  assert.equal(resolveHumanoidBone('mixamorig:LeftArm'), 'leftUpperArm');
  assert.equal(resolveHumanoidBone('J_Bip_L_UpperArm'), 'leftUpperArm');
  assert.equal(resolveHumanoidBone('J_Bip_C_Hips'), 'hips');
  assert.equal(resolveHumanoidBone('mixamorig:Spine2'), 'chest');
  assert.equal(resolveHumanoidBone('mixamorig:LeftArm2'), 'leftUpperArm');
  assert.equal(resolveHumanoidBone('LeftHandThumb1'), 'leftThumbMetacarpal');
});

test('maps clothing joints to target raw bones and reports unmapped joints', () => {
  const character = makeCharacter(['hips', 'spine', 'leftUpperArm', 'leftHand', 'leftThumbMetacarpal']);
  const sourceBones = [
    { name: 'mixamorig:Hips', parent: null },
    { name: 'mixamorig:LeftArm', parent: null },
    { name: 'LeftHandThumb1', parent: null },
    { name: 'mystery_joint', parent: null }
  ];
  const mapping = mapSkinBones(sourceBones, character);

  assert.deepEqual(mapping.bones, [
    character.bones.get('hips').rawNode,
    character.bones.get('leftUpperArm').rawNode,
    character.bones.get('leftThumbMetacarpal').rawNode
  ]);
  assert.deepEqual(mapping.unmapped, ['mystery_joint']);
});

test('uses the nearest recognized ancestor for helper/twist bones', () => {
  const character = makeCharacter(['leftUpperArm']);
  const shoulder = { name: 'mixamorig:LeftArm', parent: null };
  const twist = { name: 'LeftArmTwist', parent: shoulder };
  const mapping = mapSkinBones([twist], character);

  assert.deepEqual(mapping.bones, [character.bones.get('leftUpperArm').rawNode]);
  assert.deepEqual(mapping.unmapped, []);
  assert.deepEqual(mapping.approximate, ['LeftArmTwist']);
});

test('rebinds skinned meshes to the VRM raw rig and restores the active pose', () => {
  const characterRoot = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'hips';
  const leftArm = new THREE.Bone();
  leftArm.name = 'leftUpperArm';
  hips.add(leftArm);
  characterRoot.add(hips);
  const restHip = hips.position.clone();
  const restArm = leftArm.quaternion.clone();
  const character = {
    group: characterRoot,
    bones: new Map([
      ['hips', { rawNode: hips, initialRawPos: restHip, initialRawQuat: new THREE.Quaternion(), initialRawScale: new THREE.Vector3(1, 1, 1) }],
      ['leftUpperArm', { rawNode: leftArm, initialRawPos: leftArm.position.clone(), initialRawQuat: restArm, initialRawScale: leftArm.scale.clone() }]
    ])
  };

  leftArm.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.7);
  const posedArm = leftArm.quaternion.clone();
  const clothingRoot = new THREE.Group();
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  const sourceHips = new THREE.Bone();
  sourceHips.name = 'mixamorig:Hips';
  const sourceArm = new THREE.Bone();
  sourceArm.name = 'mixamorig:LeftArm';
  const sourceSkeleton = new THREE.Skeleton([sourceHips, sourceArm]);
  clothingRoot.add(mesh);
  mesh.bind(sourceSkeleton, new THREE.Matrix4());
  characterRoot.updateMatrixWorld(true);

  const result = retargetSkinnedMeshes(clothingRoot, character, THREE);

  assert.equal(result.skinnedMeshCount, 1);
  assert.equal(result.mappedJointCount, 2);
  assert.deepEqual(result.unmapped, []);
  assert.deepEqual(mesh.skeleton.bones, [hips, leftArm]);
  assert.ok(leftArm.quaternion.angleTo(posedArm) < 1e-7);
});
