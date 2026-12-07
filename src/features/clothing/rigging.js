const aliases = new Map();
const aliasSets = {
  hips: ['hips', 'hip', 'pelvis', 'pelvisbone', 'root', 'rootjoint', 'cog', 'center', 'chips', 'chipsroot'],
  spine: ['spine', 'spine1', 'spine01', 'lowerback', 'abdomen', 'waist'],
  chest: ['chest', 'spine2', 'spine02', 'torso', 'upperbody'],
  upperChest: ['upperchest', 'spine3', 'spine03', 'chestupper'],
  neck: ['neck', 'neck1', 'neck01'],
  head: ['head', 'skull'],
  leftEye: ['lefteye', 'eye_l', 'eyel'],
  rightEye: ['righteye', 'eye_r', 'eyer'],
  jaw: ['jaw', 'mandible'],
  leftShoulder: ['leftshoulder', 'shoulder_l', 'shoulderl', 'lshoulder', 'leftclavicle', 'clavicle_l'],
  rightShoulder: ['rightshoulder', 'shoulder_r', 'shoulderr', 'rshoulder', 'rightclavicle', 'clavicle_r'],
  leftUpperArm: ['leftupperarm', 'leftarm', 'upperarm_l', 'upperarml', 'lupperarm', 'larm', 'j_bip_l_upperarm'],
  rightUpperArm: ['rightupperarm', 'rightarm', 'upperarm_r', 'upperarmr', 'rupperarm', 'rarm', 'j_bip_r_upperarm'],
  leftLowerArm: ['leftlowerarm', 'leftforearm', 'forearm_l', 'forearml', 'lowerarm_l', 'llowerarm', 'leftelbow'],
  rightLowerArm: ['rightlowerarm', 'rightforearm', 'forearm_r', 'forearmr', 'lowerarm_r', 'rlowerarm', 'rightelbow'],
  leftHand: ['lefthand', 'hand_l', 'handl', 'lhand', 'wrist_l'],
  rightHand: ['righthand', 'hand_r', 'handr', 'rhand', 'wrist_r'],
  leftUpperLeg: ['leftupperleg', 'leftupleg', 'leftthigh', 'upperleg_l', 'upperlegl', 'upleg_l', 'thigh_l', 'thighl', 'lupleg', 'lthigh'],
  rightUpperLeg: ['rightupperleg', 'rightupleg', 'rightthigh', 'upperleg_r', 'upperlegr', 'upleg_r', 'thigh_r', 'thighr', 'rupleg', 'rthigh'],
  leftLowerLeg: ['leftlowerleg', 'leftleg', 'leftcalf', 'leftshin', 'lowerleg_l', 'lowerlegl', 'leg_l', 'shin_l', 'calf_l', 'lleg', 'lshin'],
  rightLowerLeg: ['rightlowerleg', 'rightleg', 'rightcalf', 'rightshin', 'lowerleg_r', 'lowerlegr', 'leg_r', 'shin_r', 'calf_r', 'rleg', 'rshin'],
  leftFoot: ['leftfoot', 'foot_l', 'footl', 'lfoot', 'ankle_l'],
  rightFoot: ['rightfoot', 'foot_r', 'footr', 'rfoot', 'ankle_r'],
  leftToes: ['lefttoes', 'lefttoebase', 'toes_l', 'toebase_l', 'ltoes'],
  rightToes: ['righttoes', 'righttoebase', 'toes_r', 'toebase_r', 'rtoes']
};

for (const [humanoidName, names] of Object.entries(aliasSets)) {
  aliases.set(humanoidName.toLowerCase(), humanoidName);
  for (const name of names) aliases.set(name.replace(/[^a-z0-9]/gi, '').toLowerCase(), humanoidName);
}

const fingers = [
  ['Thumb', ['Metacarpal', 'Proximal', 'Distal'], ['1', '2', '3']],
  ['Index', ['Proximal', 'Intermediate', 'Distal'], ['1', '2', '3']],
  ['Middle', ['Proximal', 'Intermediate', 'Distal'], ['1', '2', '3']],
  ['Ring', ['Proximal', 'Intermediate', 'Distal'], ['1', '2', '3']],
  ['Little', ['Proximal', 'Intermediate', 'Distal'], ['1', '2', '3']]
];
for (const side of ['left', 'right']) {
  for (const [finger, parts, mixamoParts] of fingers) {
    parts.forEach((part, index) => {
      const humanoidName = `${side}${finger}${part}`;
      aliases.set(humanoidName.toLowerCase(), humanoidName);
      aliases.set(`${side}hand${finger.toLowerCase()}${mixamoParts[index]}`, humanoidName);
      aliases.set(`${side}${finger.toLowerCase()}${mixamoParts[index]}`, humanoidName);
      aliases.set(`${side[0]}${finger.toLowerCase()}${mixamoParts[index]}`, humanoidName);
    });
  }
}

export function normalizeBoneName(name) {
  if (!name) return '';
  const lastSegment = String(name).split(/[|:/\\]/).filter(Boolean).at(-1) || String(name);
  return lastSegment
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/^(mixamorig|armature|skeleton|rig|j_bip|jbip|bip\d*|joint)/, '');
}

/** Convert common VRM, Mixamo, Blender, and Unity bone labels to VRM humanoid names. */
export function resolveHumanoidBone(name) {
  const compact = normalizeBoneName(name);
  if (!compact) return null;
  if (aliases.has(compact)) return aliases.get(compact);
  const numbered = compact.replace(/[0-9]+$/, '');
  if (!compact.startsWith('spine') && aliases.has(numbered)) return aliases.get(numbered);

  const withoutHelpers = compact.replace(/(twist\d*|roll\d*|end|nub|helper|socket|ik\d*)$/, '');
  if (aliases.has(withoutHelpers)) return aliases.get(withoutHelpers);

  // Mixamo's LeftArm/LeftLeg names and common numbered spine chains.
  const spine = withoutHelpers.match(/^spine0?(\d+)$/);
  if (spine) {
    const index = Number(spine[1]);
    return index <= 1 ? 'spine' : index === 2 ? 'chest' : 'upperChest';
  }
  if (/^(root|pelvis|hip|hips|cog|center)$/.test(withoutHelpers)) return 'hips';
  if (/^(left|l)(upperarm|arm)$/.test(withoutHelpers)) return 'leftUpperArm';
  if (/^(right|r)(upperarm|arm)$/.test(withoutHelpers)) return 'rightUpperArm';
  if (/^(left|l)(forearm|lowerarm|elbow)$/.test(withoutHelpers)) return 'leftLowerArm';
  if (/^(right|r)(forearm|lowerarm|elbow)$/.test(withoutHelpers)) return 'rightLowerArm';
  if (/^(left|l)(thigh|upleg|upperleg)$/.test(withoutHelpers)) return 'leftUpperLeg';
  if (/^(right|r)(thigh|upleg|upperleg)$/.test(withoutHelpers)) return 'rightUpperLeg';
  if (/^(left|l)(calf|shin|leg|lowerleg)$/.test(withoutHelpers)) return 'leftLowerLeg';
  if (/^(right|r)(calf|shin|leg|lowerleg)$/.test(withoutHelpers)) return 'rightLowerLeg';
  return null;
}

function humanoidNode(character, name) {
  const entry = character.bones?.get(name);
  if (entry?.rawNode) return entry.rawNode;
  try {
    return character.vrm?.humanoid?.getRawBoneNode(name) || null;
  } catch {
    return null;
  }
}

/**
 * Map source skin joints onto the active VRM's raw humanoid bones. Unmatched joints
 * are reported instead of silently leaving garments bound to their source armature.
 */
export function mapSkinBones(sourceBones, character) {
  const mappedBones = [];
  const unmapped = [];
  const approximate = [];
  const nameLookup = new Map();

  for (const [name, entry] of character.bones || []) {
    const node = entry?.rawNode;
    if (node) {
      nameLookup.set(normalizeBoneName(name), node);
      nameLookup.set(normalizeBoneName(node.name), node);
    }
  }

  sourceBones.forEach((sourceBone, index) => {
    let target = null;
    let source = sourceBone;
    let usedAncestor = false;
    const helperJoint = /(twist[0-9]*|roll[0-9]*|end|nub|helper|socket|ik[0-9]*)$/.test(normalizeBoneName(sourceBone.name));
    while (source && !target) {
      const humanoidName = resolveHumanoidBone(source.name);
      if (humanoidName) target = humanoidNode(character, humanoidName);
      if (!target) target = nameLookup.get(normalizeBoneName(source.name)) || null;
      if (target && source !== sourceBone) usedAncestor = true;
      source = source.parent;
    }

    if (!target) {
      unmapped.push(sourceBone.name || `joint ${index + 1}`);
    } else {
      mappedBones.push(target);
      if (usedAncestor || helperJoint) approximate.push(sourceBone.name || `joint ${index + 1}`);
    }
  });

  return { bones: mappedBones, unmapped, approximate };
}

/** Rebind a GLTF clothing root's skinned meshes to the character's humanoid rig. */
export function retargetSkinnedMeshes(root, character, THREE) {
  const meshes = [];
  root.traverse(object => {
    if (object.isSkinnedMesh && object.skeleton?.bones?.length) meshes.push(object);
  });
  if (!meshes.length) return { skinnedMeshCount: 0, mappedJointCount: 0, unmapped: [], approximate: [] };

  const originalTransforms = new Map();
  for (const entry of character.bones?.values() || []) {
    const bone = entry.rawNode;
    if (!bone || originalTransforms.has(bone)) continue;
    originalTransforms.set(bone, {
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
      scale: bone.scale.clone()
    });
    bone.position.copy(entry.initialRawPos);
    bone.quaternion.copy(entry.initialRawQuat || entry.initialQuat);
    bone.scale.copy(entry.initialRawScale || bone.scale);
  }

  const unmapped = new Set();
  const approximate = new Set();
  let mappedJointCount = 0;
  try {
    character.group.updateWorldMatrix(true, true);
    root.updateWorldMatrix(true, true);

    for (const mesh of meshes) {
      const mapping = mapSkinBones(mesh.skeleton.bones, character);
      mapping.unmapped.forEach(name => unmapped.add(name));
      mapping.approximate.forEach(name => approximate.add(name));
      if (mapping.unmapped.length) continue;

      mappedJointCount += mapping.bones.length;
      const skeleton = new THREE.Skeleton(mapping.bones);
      mesh.updateWorldMatrix(true, false);
      mesh.bind(skeleton, mesh.matrixWorld.clone());
      mesh.frustumCulled = false;
    }
  } finally {
    for (const [bone, transform] of originalTransforms) {
      bone.position.copy(transform.position);
      bone.quaternion.copy(transform.quaternion);
      bone.scale.copy(transform.scale);
    }
    character.group.updateWorldMatrix(true, true);
    root.updateWorldMatrix(true, true);
  }

  return {
    skinnedMeshCount: meshes.length,
    mappedJointCount,
    unmapped: [...unmapped],
    approximate: [...approximate]
  };
}
