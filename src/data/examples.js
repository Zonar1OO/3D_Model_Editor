export function createExampleCatalog({ THREE, uid, r4 }) {
  const deg2rad = THREE.MathUtils.degToRad;
  const _euler = new THREE.Euler();
  const _qa = new THREE.Quaternion();
function E(x, y, z){
  _euler.set(deg2rad(x), deg2rad(y), deg2rad(z), 'XYZ');
  _qa.setFromEuler(_euler);
  return [r4(_qa.x), r4(_qa.y), r4(_qa.z), r4(_qa.w)];
}
const R  = (x, y, z) => ({ rot: E(x, y, z) });
const RP = (x, y, z, px, py, pz) => ({ rot: E(x, y, z), pos: [px, py, pz] });

const EXAMPLES = [
  {
    name: '👋 Приветствие (машет рукой)',
    desc: 'Правая рука поднята и машет, корпус и голова слегка реагируют, на лице радость.',
    duration: 3.5,
    build: () => [
      { t: 0.0, b: {}, e: {} },
      { t: 0.5, b: {
        hips: RP(3, 0, 2, 0.02, 0, 0),
        spine: R(0, 0, 3), chest: R(0, 0, 2), neck: R(0, 0, 2), head: R(0, 0, 7),
        leftShoulder: R(0, 0, 4), leftUpperArm: R(0, 0, 9), leftLowerArm: R(0, 0, 5),
        rightShoulder: R(0, 0, -8), rightUpperArm: R(0, 0, -80), rightLowerArm: R(0, 0, -12), rightHand: R(0, 0, -5),
        leftUpperLeg: R(0, 0, 2), rightUpperLeg: R(0, 0, -2), rightLowerLeg: R(2, 0, 0)
      }, e: { happy: 0.6 } },
      { t: 0.9, b: { rightLowerArm: R(0, 0, -50), rightHand: R(0, 0, 12), head: R(0, 0, 9) }, e: { happy: 0.7 } },
      { t: 1.3, b: { rightLowerArm: R(0, 0, -15), rightHand: R(0, 0, -10) }, e: {} },
      { t: 1.7, b: { rightLowerArm: R(0, 0, -50), rightHand: R(0, 0, 12) }, e: {} },
      { t: 2.1, b: { rightLowerArm: R(0, 0, -15), head: R(0, 0, 7) }, e: { happy: 0.6 } },
      { t: 2.8, b: {
        hips: RP(1, 0, 1, 0.01, 0, 0),
        spine: R(0, 0, 1), head: R(0, 0, 3),
        rightShoulder: R(0, 0, -4), rightUpperArm: R(0, 0, -30), rightLowerArm: R(0, 0, -8), rightHand: R(0, 0, 0)
      }, e: { happy: 0.35 } },
      { t: 3.5, b: {}, e: {} }
    ]
  },
  {
    name: '🙇 Вежливый поклон',
    desc: 'Глубокий наклон всем корпусом, колени чуть мягкие, руки вдоль тела.',
    duration: 3.2,
    build: () => [
      { t: 0.0, b: {}, e: {} },
      { t: 0.7, b: {
        hips: RP(6, 0, 0, 0, -0.02, 0.02),
        leftUpperLeg: R(-10, 0, 0), rightUpperLeg: R(-10, 0, 0),
        leftLowerLeg: R(12, 0, 0), rightLowerLeg: R(12, 0, 0),
        leftFoot: R(4, 0, 0), rightFoot: R(4, 0, 0),
        spine: R(18, 0, 0), chest: R(12, 0, 0), neck: R(10, 0, 0), head: R(8, 0, 0),
        leftShoulder: R(0, 0, 3), rightShoulder: R(0, 0, -3),
        leftUpperArm: R(12, 0, 6), rightUpperArm: R(12, 0, -6),
        leftHand: R(10, 0, 0), rightHand: R(10, 0, 0)
      }, e: { relaxed: 0.3 } },
      { t: 1.4, b: {
        hips: RP(8, 0, 0, 0, -0.04, 0.03),
        leftUpperLeg: R(-14, 0, 0), rightUpperLeg: R(-14, 0, 0),
        leftLowerLeg: R(16, 0, 0), rightLowerLeg: R(16, 0, 0),
        spine: R(28, 0, 0), chest: R(18, 0, 0), neck: R(12, 0, 0), head: R(10, 0, 0),
        leftUpperArm: R(18, 0, 7), rightUpperArm: R(18, 0, -7)
      }, e: { relaxed: 0.4 } },
      { t: 2.2, b: {
        spine: R(26, 0, 0), chest: R(16, 0, 0), neck: R(11, 0, 0), head: R(9, 0, 0)
      }, e: {} },
      { t: 3.2, b: {}, e: {} }
    ]
  },
  {
    name: '🏋️ Приседание',
    desc: 'Полный присед: таз вниз, спина наклонена, руки вытянуты вперёд для баланса.',
    duration: 4.5,
    build: () => [
      { t: 0.0, b: {}, e: {} },
      { t: 1.2, b: {
        hips: RP(10, 0, 0, 0, -0.36, 0),
        leftUpperLeg: R(-72, 0, 6), rightUpperLeg: R(-72, 0, -6),
        leftLowerLeg: R(92, 0, 0), rightLowerLeg: R(92, 0, 0),
        leftFoot: R(-22, 0, 0), rightFoot: R(-22, 0, 0),
        leftToes: R(6, 0, 0), rightToes: R(6, 0, 0),
        spine: R(14, 0, 0), chest: R(8, 0, 0), neck: R(-6, 0, 0), head: R(-4, 0, 0),
        leftShoulder: R(0, 0, 5), rightShoulder: R(0, 0, -5),
        leftUpperArm: R(0, -78, 0), rightUpperArm: R(0, 78, 0),
        leftLowerArm: R(0, 0, 8), rightLowerArm: R(0, 0, -8),
        leftHand: R(0, 0, 5), rightHand: R(0, 0, -5)
      }, e: {} },
      { t: 2.4, b: {
        hips: RP(10, 0, 0, 0, -0.36, 0),
        spine: R(13, 0, 0), head: R(-3, 0, 0)
      }, e: {} },
      { t: 4.5, b: {}, e: {} }
    ]
  },
  {
    name: '🏆 Поза победы',
    desc: 'Руки-кулаки вверх, грудь колесом, лёгкий подскок и радость на лице.',
    duration: 3.2,
    build: () => [
      { t: 0.0, b: {}, e: {} },
      { t: 0.5, b: {
        hips: RP(0, 0, 0, 0, 0.02, 0),
        spine: R(-3, 0, 0), chest: R(-4, 0, 0), neck: R(-4, 0, 0), head: R(-10, 0, 0),
        leftShoulder: R(0, 0, 10), rightShoulder: R(0, 0, -10),
        leftUpperArm: R(0, 0, 65), rightUpperArm: R(0, 0, -65),
        leftLowerArm: R(0, 0, 35), rightLowerArm: R(0, 0, -35),
        leftHand: R(0, 0, 10), rightHand: R(0, 0, -10),
        leftUpperLeg: R(0, 0, 4), rightUpperLeg: R(0, 0, -4)
      }, e: { happy: 0.7 } },
      { t: 1.0, b: {
        hips: RP(0, 0, 0, 0, 0.05, 0),
        head: R(-12, 0, 0),
        leftUpperArm: R(0, 0, 85), rightUpperArm: R(0, 0, -85),
        leftLowerArm: R(0, 0, 55), rightLowerArm: R(0, 0, -55)
      }, e: { happy: 0.9 } },
      { t: 1.6, b: {
        hips: RP(0, 0, 0, 0, 0.03, 0),
        leftUpperArm: R(0, 0, 80), rightUpperArm: R(0, 0, -80),
        leftLowerArm: R(0, 0, 50), rightLowerArm: R(0, 0, -50)
      }, e: {} },
      { t: 2.3, b: {
        leftUpperArm: R(0, 0, 75), rightUpperArm: R(0, 0, -75),
        leftLowerArm: R(0, 0, 45), rightLowerArm: R(0, 0, -45),
        head: R(-10, 0, 0)
      }, e: { happy: 0.6 } },
      { t: 3.2, b: {}, e: {} }
    ]
  },
  {
    name: '💃 Танец: покачивание',
    desc: 'Бёдра ходят влево-вправо с приседанием, корпус и руки качают в такт.',
    duration: 4,
    build: () => [
      { t: 0.0, b: {
        hips: RP(0, 0, 4, 0.08, -0.02, 0),
        spine: R(0, 0, 7), chest: R(0, 0, 4), neck: R(0, 0, 3), head: R(0, 0, 6),
        leftUpperLeg: R(-6, 0, 5), rightUpperLeg: R(0, 0, -4), leftLowerLeg: R(8, 0, 0),
        leftShoulder: R(0, 0, 6), rightShoulder: R(0, 0, -6),
        leftUpperArm: R(0, 0, 42), rightUpperArm: R(0, 0, 18),
        leftLowerArm: R(0, 0, 25), rightLowerArm: R(0, 0, -15)
      }, e: { happy: 0.5 } },
      { t: 1.0, b: {
        hips: RP(0, 0, -4, -0.08, -0.02, 0),
        spine: R(0, 0, -7), chest: R(0, 0, -4), neck: R(0, 0, -3), head: R(0, 0, -6),
        leftUpperLeg: R(0, 0, 4), rightUpperLeg: R(-6, 0, -5), leftLowerLeg: R(0, 0, 0), rightLowerLeg: R(8, 0, 0),
        leftUpperArm: R(0, 0, 18), rightUpperArm: R(0, 0, 42),
        leftLowerArm: R(0, 0, 15), rightLowerArm: R(0, 0, -25)
      }, e: {} },
      { t: 2.0, b: {
        hips: RP(0, 0, 4, 0.08, -0.04, 0),
        spine: R(2, 0, 7), head: R(0, 0, 7),
        leftUpperLeg: R(-8, 0, 5), leftLowerLeg: R(10, 0, 0),
        leftUpperArm: R(0, 0, 45), rightUpperArm: R(0, 0, 20)
      }, e: { happy: 0.6 } },
      { t: 3.0, b: {
        hips: RP(0, 0, -4, -0.08, -0.04, 0),
        spine: R(2, 0, -7), head: R(0, 0, -7),
        leftUpperLeg: R(0, 0, 4), rightUpperLeg: R(-8, 0, -5),
        leftLowerLeg: R(0, 0, 0), rightLowerLeg: R(10, 0, 0),
        leftUpperArm: R(0, 0, 20), rightUpperArm: R(0, 0, 45)
      }, e: {} },
      { t: 4.0, b: {}, e: {} }
    ]
  },
  {
    name: '🏃 Бег на месте',
    desc: 'Попеременные колени, работа рук в противофазе, корпус чуть наклонён вперёд.',
    duration: 2,
    build: () => [
      { t: 0.0, b: {
        hips: RP(8, 0, 0, 0, 0.03, 0),
        spine: R(10, 0, 0), chest: R(5, 0, 0), neck: R(-4, 0, 0), head: R(-3, 0, 0),
        leftUpperLeg: R(-48, 0, 0), rightUpperLeg: R(22, 0, 0),
        leftLowerLeg: R(72, 0, 0), rightLowerLeg: R(18, 0, 0),
        leftFoot: R(-10, 0, 0), rightFoot: R(18, 0, 0),
        leftShoulder: R(0, 0, 4), rightShoulder: R(0, 0, -4),
        leftUpperArm: R(0, -35, 10), rightUpperArm: R(0, 35, -10),
        leftLowerArm: R(0, 0, 65), rightLowerArm: R(0, 0, -65)
      }, e: {} },
      { t: 0.5, b: {
        hips: RP(8, 0, 0, 0, 0.06, 0),
        leftUpperLeg: R(22, 0, 0), rightUpperLeg: R(-48, 0, 0),
        leftLowerLeg: R(18, 0, 0), rightLowerLeg: R(72, 0, 0),
        leftFoot: R(18, 0, 0), rightFoot: R(-10, 0, 0),
        leftUpperArm: R(0, 35, 10), rightUpperArm: R(0, -35, -10)
      }, e: {} },
      { t: 1.0, b: {
        hips: RP(8, 0, 0, 0, 0.03, 0),
        leftUpperLeg: R(-48, 0, 0), rightUpperLeg: R(22, 0, 0),
        leftLowerLeg: R(72, 0, 0), rightLowerLeg: R(18, 0, 0),
        leftFoot: R(-10, 0, 0), rightFoot: R(18, 0, 0),
        leftUpperArm: R(0, -35, 10), rightUpperArm: R(0, 35, -10)
      }, e: {} },
      { t: 1.5, b: {
        hips: RP(8, 0, 0, 0, 0.06, 0),
        leftUpperLeg: R(22, 0, 0), rightUpperLeg: R(-48, 0, 0),
        leftLowerLeg: R(18, 0, 0), rightLowerLeg: R(72, 0, 0),
        leftFoot: R(18, 0, 0), rightFoot: R(-10, 0, 0),
        leftUpperArm: R(0, 35, 10), rightUpperArm: R(0, -35, -10)
      }, e: {} },
      { t: 2.0, b: {}, e: {} }
    ]
  },
  {
    name: '🤔 Задумчивость',
    desc: 'Рука у подбородка, вес смещён, взгляд чуть вверх, лёгкое покачивание головой.',
    duration: 4.5,
    build: () => [
      { t: 0.0, b: {}, e: {} },
      { t: 0.8, b: {
        hips: RP(0, 0, 3, 0.03, -0.01, 0),
        leftUpperLeg: R(0, 0, 3), rightUpperLeg: R(-4, 0, -3), rightLowerLeg: R(6, 0, 0),
        spine: R(2, 0, 5), chest: R(2, 0, 3), neck: R(4, 0, 6), head: R(7, 5, 10),
        leftShoulder: R(0, 0, 3), leftUpperArm: R(-8, 0, 14), leftLowerArm: R(0, 0, 12),
        rightShoulder: R(0, 0, -6), rightUpperArm: R(15, 40, -30), rightLowerArm: R(0, 0, -102), rightHand: R(25, 0, 10)
      }, e: { lookUp: 0.25 } },
      { t: 2.0, b: { head: R(9, 5, 12), neck: R(5, 0, 7) }, e: { lookUp: 0.3 } },
      { t: 3.2, b: { head: R(6, 0, 8), rightLowerArm: R(0, 0, -96), spine: R(2, 0, 4) }, e: { lookUp: 0.2 } },
      { t: 4.5, b: {}, e: {} }
    ]
  },
  {
    name: '🦘 Прыжок',
    desc: 'Присед-замах, взлёт с поджатыми ногами и руками вверх, приземление в присед.',
    duration: 2.6,
    build: () => [
      { t: 0.0, b: {}, e: {} },
      { t: 0.45, b: {
        hips: RP(12, 0, 0, 0, -0.26, 0),
        leftUpperLeg: R(-58, 0, 5), rightUpperLeg: R(-58, 0, -5),
        leftLowerLeg: R(78, 0, 0), rightLowerLeg: R(78, 0, 0),
        leftFoot: R(-20, 0, 0), rightFoot: R(-20, 0, 0),
        spine: R(16, 0, 0), chest: R(8, 0, 0), neck: R(-6, 0, 0), head: R(-5, 0, 0),
        leftUpperArm: R(18, 0, 10), rightUpperArm: R(18, 0, -10),
        leftLowerArm: R(0, 0, 10), rightLowerArm: R(0, 0, -10)
      }, e: { surprised: 0.2 } },
      { t: 0.7, b: {
        hips: RP(-6, 0, 0, 0, 0.3, 0),
        leftUpperLeg: R(-35, 0, 4), rightUpperLeg: R(-35, 0, -4),
        leftLowerLeg: R(45, 0, 0), rightLowerLeg: R(45, 0, 0),
        leftFoot: R(-15, 0, 0), rightFoot: R(-15, 0, 0),
        spine: R(-8, 0, 0), chest: R(-6, 0, 0), neck: R(-4, 0, 0), head: R(-10, 0, 0),
        leftShoulder: R(0, 0, 8), rightShoulder: R(0, 0, -8),
        leftUpperArm: R(0, 0, 80), rightUpperArm: R(0, 0, -80),
        leftLowerArm: R(0, 0, 25), rightLowerArm: R(0, 0, -25)
      }, e: { surprised: 0.6 } },
      { t: 1.0, b: {
        hips: RP(-8, 0, 0, 0, 0.4, 0),
        leftUpperLeg: R(-55, 0, 4), rightUpperLeg: R(-55, 0, -4),
        leftLowerLeg: R(75, 0, 0), rightLowerLeg: R(75, 0, 0),
        spine: R(-10, 0, 0), head: R(-12, 0, 0),
        leftUpperArm: R(0, 0, 95), rightUpperArm: R(0, 0, -95)
      }, e: {} },
      { t: 1.3, b: {
        hips: RP(0, 0, 0, 0, 0.15, 0),
        leftUpperLeg: R(-25, 0, 3), rightUpperLeg: R(-25, 0, -3),
        leftLowerLeg: R(25, 0, 0), rightLowerLeg: R(25, 0, 0),
        leftFoot: R(-10, 0, 0), rightFoot: R(-10, 0, 0),
        spine: R(0, 0, 0),
        leftUpperArm: R(0, 0, 55), rightUpperArm: R(0, 0, -55)
      }, e: {} },
      { t: 1.55, b: {
        hips: RP(14, 0, 0, 0, -0.32, 0),
        leftUpperLeg: R(-68, 0, 5), rightUpperLeg: R(-68, 0, -5),
        leftLowerLeg: R(88, 0, 0), rightLowerLeg: R(88, 0, 0),
        leftFoot: R(-24, 0, 0), rightFoot: R(-24, 0, 0),
        spine: R(20, 0, 0), chest: R(10, 0, 0), neck: R(-8, 0, 0), head: R(-6, 0, 0),
        leftUpperArm: R(0, -50, 20), rightUpperArm: R(0, 50, -20),
        leftLowerArm: R(0, 0, 15), rightLowerArm: R(0, 0, -15)
      }, e: { surprised: 0.3 } },
      { t: 2.0, b: {
        hips: RP(6, 0, 0, 0, -0.1, 0),
        leftUpperLeg: R(-30, 0, 3), rightUpperLeg: R(-30, 0, -3),
        leftLowerLeg: R(35, 0, 0), rightLowerLeg: R(35, 0, 0),
        spine: R(8, 0, 0), chest: R(4, 0, 0), neck: R(-3, 0, 0),
        leftUpperArm: R(0, 0, 20), rightUpperArm: R(0, 0, -20)
      }, e: {} },
      { t: 2.6, b: {}, e: {} }
    ]
  },
  {
    name: '🫁 Дыхание (цикл)',
    desc: 'Спокойный вдох-выдох: грудь, плечи и голова слегка поднимаются и опускаются. Идеально как базовый слой.',
    duration: 4,
    build: () => [
      { t: 0.0, b: {}, e: { relaxed: 0.2 } },
      { t: 1.0, b: {
        spine: R(-1.5, 0, 0), chest: R(-2.5, 0, 0), upperChest: R(-2, 0, 0),
        neck: R(-1, 0, 0), head: R(-1, 0, 0),
        hips: RP(0, 0, 0, 0, 0.006, 0),
        leftShoulder: R(0, 0, 3), rightShoulder: R(0, 0, -3),
        leftUpperArm: R(0, 0, 2), rightUpperArm: R(0, 0, -2)
      }, e: { relaxed: 0.35 } },
      { t: 2.0, b: {
        spine: R(1, 0, 0), chest: R(1.5, 0, 0), upperChest: R(1, 0, 0),
        neck: R(0.5, 0, 0), head: R(0.5, 0, 0),
        hips: RP(0, 0, 0, 0, 0, 0),
        leftShoulder: R(0, 0, 1), rightShoulder: R(0, 0, -1)
      }, e: { relaxed: 0.25 } },
      { t: 3.0, b: {
        spine: R(-1.5, 0, 0), chest: R(-2.5, 0, 0), upperChest: R(-2, 0, 0),
        neck: R(-1, 0, 0), head: R(-1, 0, 0),
        hips: RP(0, 0, 0, 0, 0.006, 0),
        leftShoulder: R(0, 0, 3), rightShoulder: R(0, 0, -3),
        leftUpperArm: R(0, 0, 2), rightUpperArm: R(0, 0, -2)
      }, e: { relaxed: 0.35 } },
      { t: 4.0, b: {}, e: {} }
    ]
  },
  {
    name: '👁 Моргание',
    desc: 'Только выражение «морг»: одиночное и двойное моргание по таймингу. Можно добавлять поверх любой анимации.',
    duration: 4,
    build: () => [
      { t: 0.0,  b: {}, e: { blink: 0 } },
      { t: 1.1,  b: {}, e: { blink: 0 } },
      { t: 1.25, b: {}, e: { blink: 1 } },
      { t: 1.4,  b: {}, e: { blink: 0 } },
      { t: 2.9,  b: {}, e: { blink: 0 } },
      { t: 3.0,  b: {}, e: { blink: 1 } },
      { t: 3.12, b: {}, e: { blink: 0 } },
      { t: 3.24, b: {}, e: { blink: 1 } },
      { t: 3.36, b: {}, e: { blink: 0 } },
      { t: 4.0,  b: {}, e: { blink: 0 } }
    ]
  }
];
function buildExampleAnimation(ex){
  const raw = ex.build();
  const boneNames = new Set();
  const exprNames = new Set();
  raw.forEach(k => {
    Object.keys(k.b || {}).forEach(n => boneNames.add(n));
    Object.keys(k.e || {}).forEach(n => exprNames.add(n));
  });
  const zeroB = {};
  boneNames.forEach(n => {
    zeroB[n] = n === 'hips' ? { rot: E(0, 0, 0), pos: [0, 0, 0] } : { rot: E(0, 0, 0) };
  });
  const zeroE = {};
  exprNames.forEach(n => { zeroE[n] = 0; });
  const kfs = raw.map(k => ({
    id: uid(), time: k.t,
    bones: k.b || {}, springs: {}, expressions: k.e || {}
  }));
  const last = kfs[kfs.length - 1];
  if (last && Math.abs(last.time - ex.duration) < 0.01){
    last.bones = zeroB;
    last.expressions = zeroE;
  } else {
    kfs.push({ id: uid(), time: ex.duration, bones: zeroB, springs: {}, expressions: zeroE });
  }
  return {
    id: uid(),
    name: ex.name.replace(/^[^\s]+\s/, ''),
    duration: ex.duration,
    easing: 'smooth',
    keyframes: kfs
  };
}
  return { examples: EXAMPLES, buildExampleAnimation };
}
