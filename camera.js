import {
  FaceLandmarker,
  FilesetResolver
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

let faceLandmarker = null;
let stream = null;
let animId = null;

// 기준 자세(영점)
let baseline = {
  noseY: null,
  eyeNoseDist: null,
  chinNoseDist: null,
  mouthOpen: null
};

export async function initFaceModel(onStatus) {
  if (faceLandmarker) return faceLandmarker;
  onStatus("카메라 인식 기능을 준비하고 있습니다...");
  const filesetResolver = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  faceLandmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numFaces: 1
  });
  return faceLandmarker;
}

export async function startCamera(videoEl) {
  if (stream) stopCamera();
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false
  });
  videoEl.srcObject = stream;
  await videoEl.play();
}

export function stopCamera() {
  if (animId) {
    cancelAnimationFrame(animId);
    animId = null;
  }
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
}

export function resetBaseline() {
  baseline = {
    noseY: null,
    eyeNoseDist: null,
    chinNoseDist: null,
    mouthOpen: null
  };
}

// 얼굴 랜드마크 기반 3가지 연하재활 운동 수치(0.00 ~ 1.00) 계산
function computeExerciseMetric(landmarks, exerciseId) {
  const nose = landmarks[1];         // 코끝
  const forehead = landmarks[10];    // 이마 중앙
  const chin = landmarks[152];       // 턱끝
  const eyeBridge = landmarks[168];  // 미간
  const upperLip = landmarks[13];    // 윗입술 안쪽
  const lowerLip = landmarks[14];    // 아랫입술 안쪽

  const faceHeight = Math.max(0.05, Math.abs(chin.y - forehead.y));
  const eyeNoseDist = (nose.y - eyeBridge.y) / faceHeight;
  const chinNoseDist = (chin.y - nose.y) / faceHeight;
  const mouthOpen = Math.abs(lowerLip.y - upperLip.y) / faceHeight;

  if (baseline.noseY === null) {
    baseline.noseY = nose.y;
    baseline.eyeNoseDist = eyeNoseDist;
    baseline.chinNoseDist = chinNoseDist;
    baseline.mouthOpen = mouthOpen;
  }

  let raw = 0;
  if (exerciseId === "shaker_lift") {
    // 1. 머리 들어올리기 (두부거상)
    const liftY = (baseline.noseY - nose.y) / (faceHeight * 0.65);
    const pitchUp = (baseline.eyeNoseDist - eyeNoseDist) * 2.2;
    raw = Math.max(liftY, pitchUp, (liftY + Math.max(0, pitchUp)) * 0.7);
  } else if (exerciseId === "chin_tuck") {
    // 2. 턱 당겨 숙이기 (Chin-tuck)
    const tuckPitch = (eyeNoseDist - baseline.eyeNoseDist) * 3.0;
    const chinIn = (baseline.chinNoseDist - chinNoseDist) * 2.5;
    raw = Math.max(tuckPitch, chinIn);
  } else if (exerciseId === "cough_cue") {
    // 3. 자발적 기침 유도 (입 크게 벌리고 '켁' 기침 자세)
    const openDelta = (mouthOpen - baseline.mouthOpen) * 3.8;
    const nodForward = Math.max(0, (eyeNoseDist - baseline.eyeNoseDist) * 1.5);
    raw = openDelta * 0.8 + nodForward * 0.2;
  }

  return Math.max(0, Math.min(1, Number(raw.toFixed(2))));
}

function drawFacePoints(canvas, landmarks) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const keyIdx = [1, 10, 13, 14, 152, 168];
  ctx.fillStyle = "#22c55e";
  keyIdx.forEach((idx) => {
    const pt = landmarks[idx];
    if (!pt) return;
    ctx.beginPath();
    ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 6, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function startDetectionLoop({ videoEl, canvasEl, getExerciseId, onFrame, onLostFace }) {
  let lastVideoTime = -1;

  function loop() {
    if (!videoEl.srcObject) return;
    if (videoEl.readyState >= 2 && videoEl.currentTime !== lastVideoTime) {
      lastVideoTime = videoEl.currentTime;
      if (canvasEl.width !== videoEl.videoWidth) {
        canvasEl.width = videoEl.videoWidth || 640;
        canvasEl.height = videoEl.videoHeight || 480;
      }

      const nowMs = performance.now();
      const result = faceLandmarker.detectForVideo(videoEl, nowMs);

      if (result.faceLandmarks && result.faceLandmarks.length > 0) {
        const lm = result.faceLandmarks[0];
        drawFacePoints(canvasEl, lm);
        const value = computeExerciseMetric(lm, getExerciseId());
        onFrame(value, nowMs);
      } else {
        const ctx = canvasEl.getContext("2d");
        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        onLostFace();
      }
    }
    animId = requestAnimationFrame(loop);
  }

  animId = requestAnimationFrame(loop);
}
