const BONE_LABELS = {
  hips:'Таз', spine:'Позвоночник', chest:'Грудь', upperChest:'Верх груди',
  neck:'Шея', head:'Голова',
  leftEye:'Левый глаз', rightEye:'Правый глаз', jaw:'Челюсть',
  leftShoulder:'Левая лопатка', rightShoulder:'Правая лопатка',
  leftUpperArm:'Левое плечо', rightUpperArm:'Правое плечо',
  leftLowerArm:'Левое предплечье', rightLowerArm:'Правое предплечье',
  leftHand:'Левая кисть', rightHand:'Правая кисть',
  leftUpperLeg:'Левое бедро', rightUpperLeg:'Правое бедро',
  leftLowerLeg:'Левая голень', rightLowerLeg:'Правая голень',
  leftFoot:'Левая стопа', rightFoot:'Правая стопа',
  leftToes:'Пальцы левой ноги', rightToes:'Пальцы правой ноги'
};

const FINGERS_DEF = [
  ['Thumb',  'большой',      'палец', [['Metacarpal','пястная кость'],['Proximal','первая фаланга'],['Distal','третья фаланга']]],
  ['Index',  'указательный', 'палец', [['Proximal','первая фаланга'],['Intermediate','вторая фаланга'],['Distal','третья фаланга']]],
  ['Middle', 'средний',      'палец', [['Proximal','первая фаланга'],['Intermediate','вторая фаланга'],['Distal','третья фаланга']]],
  ['Ring',   'безымянный',   'палец', [['Proximal','первая фаланга'],['Intermediate','вторая фаланга'],['Distal','третья фаланга']]],
  ['Little', 'мизинец',      '',      [['Proximal','первая фаланга'],['Intermediate','вторая фаланга'],['Distal','третья фаланга']]]
];
const fingersLeft = [], fingersRight = [];
for (const [fen, ru, suffix, parts] of FINGERS_DEF){
  for (const [pen, pru] of parts){
    const ln = `left${fen}${pen}`, rn = `right${fen}${pen}`;
    const base = suffix ? `${ru} ${suffix}` : ru;
    BONE_LABELS[ln] = `Левый ${base} — ${pru}`;
    BONE_LABELS[rn] = `Правый ${base} — ${pru}`;
    fingersLeft.push(ln); fingersRight.push(rn);
  }
}

const BONE_GROUPS = [
  { name:'Корпус',       bones:['hips','spine','chest','upperChest','neck','head'] },
  { name:'Лицо',         bones:['leftEye','rightEye','jaw'] },
  { name:'Левая рука',   bones:['leftShoulder','leftUpperArm','leftLowerArm','leftHand'] },
  { name:'Правая рука',  bones:['rightShoulder','rightUpperArm','rightLowerArm','rightHand'] },
  { name:'Левая нога',   bones:['leftUpperLeg','leftLowerLeg','leftFoot','leftToes'] },
  { name:'Правая нога',  bones:['rightUpperLeg','rightLowerLeg','rightFoot','rightToes'] },
  { name:'Пальцы левой руки',  bones:fingersLeft },
  { name:'Пальцы правой руки', bones:fingersRight }
];
const ALL_BONE_NAMES = BONE_GROUPS.flatMap(g => g.bones);

const EXPRESSION_PRESETS = [
  'happy','angry','sad','relaxed','surprised','neutral',
  'aa','ih','ou','ee','oh',
  'blink','blinkLeft','blinkRight',
  'lookUp','lookDown','lookLeft','lookRight'
];
const EXPR_LABELS = {
  happy:'Радость', angry:'Злость', sad:'Грусть', relaxed:'Спокойствие',
  surprised:'Удивление', neutral:'Нейтральное',
  aa:'Рот «А»', ih:'Рот «И»', ou:'Рот «У»', ee:'Рот «Э»', oh:'Рот «О»',
  blink:'Морг (оба глаза)', blinkLeft:'Морг левый', blinkRight:'Морг правый',
  lookUp:'Глаза вверх', lookDown:'Глаза вниз', lookLeft:'Глаза влево', lookRight:'Глаза вправо'
};

export { BONE_LABELS, BONE_GROUPS, ALL_BONE_NAMES, EXPRESSION_PRESETS, EXPR_LABELS };
