// [기획서 양식 7번 판정 원리]
// 목표 수치(= 내 최대값 × 목표 강도%) 이상으로 올라가 유지 시간을 채우면 1회 성공.
// 수치가 내려갔다가 다시 올라야 다음 횟수로 인정한다.

export class RepJudge {
  constructor(exercise) {
    this.exercise = exercise;
    this.maxValue = exercise.defaultMax;
    this.targetPercent = exercise.targetPercent;
    this.target = this.calcTarget();
    this.holdSeconds = exercise.holdSeconds;
    this.targetReps = exercise.targetReps;

    this.reps = 0;
    this.holdStartTime = null;
    this.wasAboveHalf = false;
    this.needReset = false;
  }

  calcTarget() {
    return Number(((this.maxValue * this.targetPercent) / 100).toFixed(2));
  }

  setMeasuredMax(maxVal) {
    this.maxValue = Math.max(0.20, Number(maxVal));
    this.target = this.calcTarget();
    return this.target;
  }

  setTargetManual(val) {
    this.target = Number(val);
  }

  resetHold() {
    this.holdStartTime = null;
  }

  update(value, nowMs) {
    if (this.reps >= this.targetReps) {
      return {
        reps: this.reps,
        holdElapsed: this.holdSeconds,
        justCompletedRep: false,
        justMissed: false,
        finished: true,
        statusText: "목표 횟수를 모두 마쳤습니다!"
      };
    }

    const resetThreshold = this.target * (this.exercise.resetRatio || 0.55);

    // 1회 성공 후 수치가 내려갈 때까지 대기 (중복 카운트 방지)
    if (this.needReset) {
      if (value <= resetThreshold) {
        this.needReset = false;
        return {
          reps: this.reps,
          holdElapsed: 0,
          justCompletedRep: false,
          justMissed: false,
          finished: false,
          statusText: "좋습니다! 다음 동작을 준비하세요."
        };
      }
      return {
        reps: this.reps,
        holdElapsed: 0,
        justCompletedRep: false,
        justMissed: false,
        finished: false,
        statusText: "잠시 원래 자세로 돌아가세요."
      };
    }

    // 목표 수치 이상 도달 시 유지 시간 측정
    if (value >= this.target) {
      if (this.holdStartTime === null) {
        this.holdStartTime = nowMs;
      }
      this.wasAboveHalf = true;
      const elapsed = (nowMs - this.holdStartTime) / 1000;

      if (elapsed >= this.holdSeconds) {
        this.reps += 1;
        this.holdStartTime = null;
        this.wasAboveHalf = false;
        this.needReset = true;
        return {
          reps: this.reps,
          holdElapsed: this.holdSeconds,
          justCompletedRep: true,
          justMissed: false,
          finished: this.reps >= this.targetReps,
          statusText: "성공!"
        };
      }

      return {
        reps: this.reps,
        holdElapsed: elapsed,
        justCompletedRep: false,
        justMissed: false,
        finished: false,
        statusText: `유지 중 ${elapsed.toFixed(1)}초 / ${this.holdSeconds}초`
      };
    } else {
      // 유지 도중 목표 수치 아래로 떨어진 경우 (목표 미달 알림)
      const missed = this.holdStartTime !== null && this.wasAboveHalf;
      this.holdStartTime = null;
      this.wasAboveHalf = false;
      return {
        reps: this.reps,
        holdElapsed: 0,
        justCompletedRep: false,
        justMissed: missed,
        finished: false,
        statusText: missed ? "조금 더 유지해 보세요!" : "목표 수치까지 움직여 보세요."
      };
    }
  }
}
