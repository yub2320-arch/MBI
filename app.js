import {
  FaceLandmarker,
  FilesetResolver
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

// 1. 운동 3가지 정의 (기획서 5번 항목 반영)
const EXERCISES = [
  {
    id: "lip_pursing",
    name: "1. 입술 오므리기",
    blendshapeKey: "mouthPucker",
    instruction: "입술을 앞으로 쭉 내밀어 '우' 모양을 만들고 5초간 유지하세요.",
    holdTargetSec: 5.0,
    repsTarget: 3,
    defaultMax: 0.80,
    intensityRatio: 0.70,
    completedReps: 0
  },
  {
    id: "jaw_opening",
    name: "2. 입 크게 벌리기",
    blendshapeKey: "jawOpen",
    instruction: "턱을 아래로 힘껏 내려 입을 '아' 하고 크게 벌린 채 5초간 유지하세요.",
    holdTargetSec: 5.0,
    repsTarget: 3,
    defaultMax: 0.80,
    intensityRatio: 0.70,
    completedReps: 0
  },
  {
    id: "cheek_puffing",
    name: "3. 볼 부풀리기",
    blendshapeKey: "cheekPuff",
    instruction: "입을 다물고 양볼에 공기를 빵빵하게 채운 뒤 5초간 유지하세요.",
    holdTargetSec: 5.0,
    repsTarget: 3,
    defaultMax: 0.80,
    intensityRatio: 0.70,
    completedReps: 0
  }
];

let faceLandmarker = null;
let webcamRunning = false;
let currentExerciseIdx = 0;
let userMaxValues = [0.80, 0.80, 0.80];
let isCalibrating = false;
let calibrationTimer = 0;
let calibrationPeak = 0;

let holdStartTime = null;
let currentHoldSec = 0;
let needsRelaxation = false;
let lastTimestamp = 0;
let faceLostWarned = false;

const screens = {
  start: document.getElementById("screen-start"),
  survey: document.getElementById("screen-survey"),
  education: document.getElementById("screen-education"),
  exercise: document.getElementById("screen-exercise"),
  result: document.getElementById("screen-result")
};

const video = document.getElementById("webcam");
const canvas = document.getElementById("overlay-canvas");
const ctx = canvas.getContext("2d");

function showScreen(screenKey) {
  Object.values(screens).forEach((el) => el.classList.remove("active"));
  screens[screenKey].classList.add("active");
}

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playClapSound() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  const clapTimes = [0, 0.12, 0.24, 0.38];
  clapTimes.forEach((offset) => {
    const bufferSize = audioCtx.sampleRate * 0.08;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.02));
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1200;

    noise.connect(filter);
    filter.connect(audioCtx.destination);
    noise.start(audioCtx.currentTime + offset);
  });
}

function playDogWhineSound() {
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  const now = audioCtx.currentTime;

  osc.frequency.setValueAtTime(650, now);
  osc.frequency.exponentialRampToValueAtTime(380, now + 0.35);

  gain.gain.setValueAtTime(0.25, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

document.getElementById("btn-go-survey").addEventListener("click", () => {
  showScreen("survey");
});

document.getElementById("survey-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  let totalScore = 0;
  for (const val of formData.values()) {
    totalScore += Number(val);
  }
  renderEducation(totalScore);
  showScreen("education");
});

function renderEducation(score) {
  const resultBox = document.getElementById("survey-result-box");
  const eduContent = document.getElementById("education-content");

  if (score >= 3) {
    resultBox.className = "alert-box alert-warning";
    resultBox.innerHTML = `설문 총점: ${score}점 (연하 주의 관찰군)<br>식사 시 사레들림 예방을 위한 보호자 집중 관리가 필요합니다.`;
  } else {
    resultBox.className = "alert-box alert-normal";
    resultBox.innerHTML = `설문 총점: ${score}점 (안정 관리군)<br>현재 삼킴 기능을 유지하기 위한 예방적 구강운동을 권장합니다.`;
  }

  const guides = [
    {
      title: "1. 안전한 식사 자세 (턱 당기기)",
      desc: "의자에 90도로 바르게 앉아 고개를 뒤로 젖히지 말고, 턱을 가슴 쪽으로 살짝 당긴 상태에서 삼키도록 도와주세요."
    },
    {
      title: "2. 음식 점도 조절 및 소량씩 떠먹이기",
      desc: "물처럼 묽은 액체는 기도로 넘어가기 쉽습니다. 필요시 점도증진제를 활용하고, 한 숟가락 삼킨 것을 확인한 뒤 다음 음식을 주세요."
    },
    {
      title: "3. 식사 전 구강 준비 운동 & 식후 좌위 유지",
      desc: "식사 10분 전 입술·혀·볼 운동으로 구강 근육을 깨우고, 식사 후 최소 30분 동안은 눕지 않고 앉아 있도록 지도해 주세요."
    }
  ];

  eduContent.innerHTML = guides
    .map(
      (g) => `
      <div class="edu-item">
        <h3>${g.title}</h3>
        <p>${g.desc}</p>
      </div>
    `
    )
    .join("");
}

document.getElementById("btn-go-camera").addEventListener("click", async () => {
  showScreen("exercise");
  await initCameraAndModel();
});

async function initCameraAndModel() {
  const titleEl = document.getElementById("exercise-title");
  const instEl = document.getElementById("exercise-instruction");
  titleEl.textContent = "AI 얼굴 인식 준비 중...";

  try {
    if (!faceLandmarker) {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
      );
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          delegate: "GPU"
        },
        outputFaceBlendshapes: true,
        runningMode: "VIDEO",
        numFaces: 1
      });
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: 640, height: 480 },
      audio: false
    });
    video.srcObject = stream;
    video.addEventListener("loadeddata", () => {
      webcamRunning = true;
      currentExerciseIdx = 0;
      EXERCISES.forEach((ex) => (ex.completedReps = 0));
      updateExerciseUI();
      lastTimestamp = performance.now();
      requestAnimationFrame(predictLoop);
    });
  } catch (err) {
    titleEl.textContent = "카메라 권한이 필요합니다";
    instEl.innerHTML =
      "브라우저 주소창 왼쪽의 <strong>자물쇠(또는 카메라) 아이콘</strong>을 눌러 카메라 권한을 '허용'으로 변경한 뒤 새로고침 해주세요.";
  }
}

function updateExerciseUI() {
  const ex = EXERCISES[currentExerciseIdx];
  const targetVal = (userMaxValues[currentExerciseIdx] * ex.intensityRatio).toFixed(2);

  document.getElementById("step-badge").textContent = `운동 ${currentExerciseIdx + 1} / ${EXERCISES.length}`;
  document.getElementById("exercise-title").textContent = ex.name;
  document.getElementById("exercise-instruction").textContent = ex.instruction;
  document.getElementById("val-target").textContent = targetVal;
  document.getElementById("val-hold").textContent = `0.0 / ${ex.holdTargetSec.toFixed(1)}초`;
  document.getElementById("val-reps").textContent = `${ex.completedReps} / ${ex.repsTarget}회`;
}

document.getElementById("btn-calibrate").addEventListener("click", () => {
  isCalibrating = true;
  calibrationTimer = 3.0;
  calibrationPeak = 0.1;
  document.getElementById("exercise-instruction").textContent =
    "3초 동안 해당 동작을 최대한 크게 해주세요! (최대치 측정 중...)";
});

document.getElementById("btn-skip-step").addEventListener("click", () => {
  moveToNextExercise();
});

function moveToNextExercise() {
  holdStartTime = null;
  currentHoldSec = 0;
  needsRelaxation = false;

  if (currentExerciseIdx < EXERCISES.length - 1) {
    currentExerciseIdx++;
    updateExerciseUI();
  } else {
    finishAllExercises();
  }
}

function finishAllExercises() {
  webcamRunning = false;
  if (video.srcObject) {
    video.srcObject.getTracks().forEach((track) => track.stop());
  }

  const summaryEl = document.getElementById("result-summary");
  summaryEl.innerHTML = EXERCISES.map(
    (ex) => `
    <div class="result-row">
      <span>${ex.name}</span>
      <span>${ex.completedReps} / ${ex.repsTarget}회 완료</span>
    </div>
  `
  ).join("");

  showScreen("result");
}

document.getElementById("btn-restart").addEventListener("click", () => {
  showScreen("start");
});

async function predictLoop(now) {
  if (!webcamRunning) return;

  const deltaSec = (now - lastTimestamp) / 1000;
  lastTimestamp = now;

  if (canvas.width !== video.videoWidth) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }

  const results = faceLandmarker.detectForVideo(video, now);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const warningEl = document.getElementById("face-warning");
  const successBanner = document.getElementById("success-banner");

  if (!results.faceBlendshapes || results.faceBlendshapes.length === 0) {
    warningEl.classList.remove("hidden");
    holdStartTime = null;
    currentHoldSec = 0;
    document.getElementById("val-hold").textContent = "0.0 / 5.0초";
    if (!faceLostWarned) {
      playDogWhineSound();
      faceLostWarned = true;
    }
    requestAnimationFrame(predictLoop);
    return;
  }

  warningEl.classList.add("hidden");
  faceLostWarned = false;

  const ex = EXERCISES[currentExerciseIdx];
  const categories = results.faceBlendshapes[0].categories;
  const targetCategory = categories.find((c) => c.categoryName === ex.blendshapeKey);
  const rawScore = targetCategory ? targetCategory.score : 0;

  if (isCalibrating) {
    calibrationTimer -= deltaSec;
    if (rawScore > calibrationPeak) calibrationPeak = rawScore;
    document.getElementById("val-current").textContent = rawScore.toFixed(2);

    if (calibrationTimer <= 0) {
      isCalibrating = false;
      userMaxValues[currentExerciseIdx] = Math.max(0.25, calibrationPeak);
      updateExerciseUI();
    }
    requestAnimationFrame(predictLoop);
    return;
  }

  const targetThreshold = userMaxValues[currentExerciseIdx] * ex.intensityRatio;
  const relaxThreshold = targetThreshold * 0.6;

  document.getElementById("val-current").textContent = rawScore.toFixed(2);

  const percentage = Math.min(100, (rawScore / userMaxValues[currentExerciseIdx]) * 100);
  const barEl = document.getElementById("strength-bar");
  barEl.style.width = `${percentage}%`;

  if (needsRelaxation) {
    if (rawScore < relaxThreshold) {
      needsRelaxation = false;
      successBanner.classList.add("hidden");
      document.getElementById("exercise-instruction").textContent =
        "좋습니다! 다시 동작을 시작해 주세요.";
    }
  } else {
    if (rawScore >= targetThreshold) {
      barEl.classList.add("reached");
      if (!holdStartTime) holdStartTime = now;
      currentHoldSec = (now - holdStartTime) / 1000;

      if (currentHoldSec >= ex.holdTargetSec) {
        ex.completedReps++;
        needsRelaxation = true;
        holdStartTime = null;
        currentHoldSec = 0;

        successBanner.classList.remove("hidden");
        playClapSound();
        updateExerciseUI();

        if (ex.completedReps >= ex.repsTarget) {
          setTimeout(() => {
            successBanner.classList.add("hidden");
            moveToNextExercise();
          }, 1200);
        } else {
          document.getElementById("exercise-instruction").textContent =
            "성공! 얼굴에 힘을 뺐다가 다시 반복하세요.";
        }
      }
    } else {
      barEl.classList.remove("reached");
      if (holdStartTime !== null && currentHoldSec > 1.0) {
        playDogWhineSound();
      }
      holdStartTime = null;
      currentHoldSec = 0;
    }
  }

  document.getElementById("val-hold").textContent = `${currentHoldSec.toFixed(1)} / ${ex.holdTargetSec.toFixed(1)}초`;

  requestAnimationFrame(predictLoop);
}
