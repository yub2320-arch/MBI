// ★ [기획서 양식 + 프롬프트_기획서] 기준 설정 파일 (v2.0)
// 수정이 필요할 때는 이 파일의 숫자(목표 강도 %, 유지 초, 반복 회)와 문구만 바꾸세요.

const APP_INFO = {
  version: "v2.0",
  title: "연하재활 운동법 교육 & 카메라 코치",
  subtitle: "연하장애 설문지 기반 교육과\n카메라 실시간 피드백으로 집에서 연습해요.",
  disclaimer:
    "※ 본 앱은 교육·연습 보조 도구입니다. (진단·평가·삼킴 판정 불가)\n" +
    "※ 얼굴 영상과 사진은 저장하거나 외부로 전송하지 않습니다.\n" +
    "※ 통증이나 어지러움이 느껴지면 즉시 멈추세요.",
  feedback: {
    successText: "성공",
    successColor: "#facc15", // 노란색
    encourageHigh: "잘하고 있습니다. 파이팅 하세요!",
    encourageLow: "조금 더 힘을 내보겠습니다."
  }
};

// [연하장애 설문지.hwp Ⅱ-1] 인식도 교육 11문항
const AWARENESS_QUIZ = [
  {
    category: "질환",
    question: "1. 연하장애가 무엇인지 알고 있다.",
    answer: true,
    explanation: "연하장애는 음식물을 씹고 삼켜 위까지 보내는 과정에 어려움이 생기는 상태입니다."
  },
  {
    category: "질환",
    question: "2. 연하장애는 음식물이 입에서 위로 이동하는 과정 어디에서든 발생할 수 있다.",
    answer: true,
    explanation: "맞습니다. 입(구강), 목(인두), 식도 단계 중 어느 곳에서든 발생할 수 있습니다."
  },
  {
    category: "증상",
    question: "3. 연하장애가 있는 경우 기침이나 숨 막힘이 동반된다.",
    answer: true,
    explanation: "맞습니다. 식사 중 기침이나 숨 막힘은 대표적인 주의 신호입니다."
  },
  {
    category: "증상",
    question: "4. 연하장애가 있는 경우 식사 시 음식물이 입 밖이나 코로 나온다.",
    answer: true,
    explanation: "맞습니다. 입술이나 연구개 힘이 약해지면 입 밖이나 코로 음식물이 샐 수 있습니다."
  },
  {
    category: "증상",
    question: "5. 사레(기침)는 연하장애의 주요 증상이다.",
    answer: true,
    explanation: "맞습니다. 잦은 사레는 연하장애의 주요 증상 중 하나입니다."
  },
  {
    category: "증상 (주의)",
    question: "6. 음식물이 폐로 들어갈 경우 꼭 기침을 동반한다.",
    answer: false,
    explanation: "아니오! 기침 없이도 음식물이 기도로 들어가는 경우가 있어 주의가 필요합니다."
  },
  {
    category: "증상",
    question: "7. 음식을 삼키지 않고 입 안에 머금고 있는 것은 연하장애의 증상이다.",
    answer: true,
    explanation: "맞습니다. 삼킴이 지연되면 음식을 입 안에 오래 물고 있을 수 있습니다."
  },
  {
    category: "치료·관리",
    question: "8. 구강이 건조하면 연하장애가 발생할 수 있다.",
    answer: true,
    explanation: "맞습니다. 입 안이 마르면 삼키기 어려워지므로 식사 전 입 안을 적시는 것이 좋습니다."
  },
  {
    category: "치료·관리 (주의)",
    question: "9. 연하장애 환자에게는 음식을 한 번에 꿀꺽 삼키도록 하는 것이 좋다.",
    answer: false,
    explanation: "아니오! 한 번에 많이 삼키면 사레 위험이 커집니다. 조금씩 천천히 삼켜야 합니다."
  },
  {
    category: "치료·관리 (주의)",
    question: "10. 연하장애가 있는 경우 비교적 묽은 음식(액체)을 주면 좋다.",
    answer: false,
    explanation: "아니오! 물처럼 묽은 액체는 목으로 너무 빨리 넘어가 사레 위험이 높습니다."
  },
  {
    category: "치료·관리 (주의)",
    question: "11. 연하가 어려울 경우 고개를 뒤로 젖히면 음식물을 삼키기가 더 쉽다.",
    answer: false,
    explanation: "아니오! 고개를 뒤로 젖히면 기도가 열려 위험합니다. 턱을 당겨 숙이는 자세가 안전합니다."
  }
];

// [연하장애 설문지.hwp Ⅱ-2] 자가보고 연하관리 6항목
const MANAGEMENT_STEPS = [
  { stage: "식사 전", title: "1. 머리 들어올리기 (두부거상)", desc: "식사 전 삼킴장애 예방을 위해 머리 들어올리기 운동을 연습합니다." },
  { stage: "식사 전", title: "2. 입 안 촉촉하게 적시기", desc: "식사 전 입 안이 마르지 않도록 촉촉하게 적셔 줍니다." },
  { stage: "식사 중", title: "3. 턱을 당겨 숙이며 삼키기", desc: "턱을 가슴 쪽으로 살짝 당겨 숙이면서 음식을 삼킵니다." },
  { stage: "식사 중", title: "4. 자발적 기침 유도하기", desc: "목 안에 남은 느낌이 들면 스스로 '켁' 기침을 해 줍니다." },
  { stage: "식사 중", title: "5. 사레 증상 항상 살피기", desc: "식사 중 사레가 드는지 항상 주의 깊게 관찰합니다." },
  { stage: "식사 후", title: "6. 입 안 잔여물 확인하기", desc: "식사 후 입 안에 음식물이 남아 있는지 확인합니다." }
];

// [기획서 양식 + 프롬프트_기획서] 20자 이내 환자용 안내 문구 & 수치화된 성공 기준
const EXERCISES = [
  {
    id: "shaker_lift",
    name: "1. 머리 들어올리기",
    guide: "고개를 위로 들어 올리고 버텨요", // 17자 (20자 이내)
    educationTip: "설문지 식사 전 관리: 삼킴 관련 근육을 연습하는 동작입니다.",
    targetPercent: 70,    // 내 최대값의 70%
    defaultMax: 0.50,     // 기준 측정 전 기본 최대값
    holdSeconds: 2,       // 유지 시간(초)
    targetReps: 10,       // 목표 반복 횟수(회)
    resetRatio: 0.55      // 목표 수치의 55% 이하로 내려와야 다음 횟수 인정
  },
  {
    id: "chin_tuck",
    name: "2. 턱 당겨 숙이기",
    guide: "턱을 가슴 쪽으로 당겨 숙여요", // 16자 (20자 이내)
    educationTip: "설문지 식사 중 관리: 기도를 보호하며 안전하게 삼키는 자세입니다.",
    targetPercent: 70,
    defaultMax: 0.50,
    holdSeconds: 2,
    targetReps: 10,
    resetRatio: 0.55
  },
  {
    id: "cough_cue",
    name: "3. 자발적 기침 유도",
    guide: "입을 크게 벌리고 켁 기침해요", // 16자 (20자 이내)
    educationTip: "설문지 식사 중 관리: 목 안의 잔여물을 비우는 기침 연습입니다.",
    targetPercent: 70,
    defaultMax: 0.50,
    holdSeconds: 1,
    targetReps: 5,
    resetRatio: 0.55
  }
];
