// ================= 게임 상태 변수 =================
let selectedChar = 'bunny';
let selectedDan = 'random';
let currentQuestionNum = 1;
let score = 0;
let lives = 3;
let currentAnswer = 0;
let questionTimeout = null;

// Web Audio API 컨텍스트 (브라우저 정책 상 첫 상호작용 시 생성됨)
let audioCtx = null;

// ================= DOM 요소 취득 =================
const screenStart = document.getElementById('screen-start');
const screenGame = document.getElementById('screen-game');
const screenResult = document.getElementById('screen-result');

const btnStartGame = document.getElementById('btn-start-game');
const btnRestart = document.getElementById('btn-restart');

const charCards = document.querySelectorAll('.char-card');
const danBtns = document.querySelectorAll('.dan-btn');

const heroRender = document.getElementById('game-hero-render');
const monsterRender = document.getElementById('game-monster-render');
const questionText = document.getElementById('question-text');
const choiceBtns = [
  document.getElementById('choice-0'),
  document.getElementById('choice-1'),
  document.getElementById('choice-2'),
  document.getElementById('choice-3')
];

const currentQuestionNumDisp = document.getElementById('current-question-num');
const gameScoreDisp = document.getElementById('game-score');
const progressBarFill = document.getElementById('progress-bar-fill');
const toast = document.getElementById('feedback-toast');
const toastEmoji = document.getElementById('feedback-emoji');
const toastText = document.getElementById('feedback-text');

const resultHeroRender = document.getElementById('result-hero-render');
const resultScoreDisp = document.getElementById('result-score');
const resultRankTitle = document.getElementById('result-rank-title');
const resultRankDesc = document.getElementById('result-rank-desc');

// ================= 오디오 효과음 합성 엔진 (Web Audio API) =================
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  initAudio();
  if (!audioCtx) return;

  // 브라우저 묵음 상태 해제
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  const now = audioCtx.currentTime;

  if (type === 'correct') {
    // 딩동댕~ 경쾌하고 맑은 소리 (실로폰 느낌)
    osc.type = 'sine';
    
    // 첫 번째 음 (도)
    osc.frequency.setValueAtTime(523.25, now); // C5
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    
    // 두 번째 음 (미)
    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();
    osc2.connect(gain2);
    gain2.connect(audioCtx.destination);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, now + 0.12); // E5
    gain2.gain.setValueAtTime(0, now + 0.12);
    gain2.gain.linearRampToValueAtTime(0.3, now + 0.17);
    gain2.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    
    osc.start(now);
    osc.stop(now + 0.2);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.4);

  } else if (type === 'wrong') {
    // 땡! 낮고 둔탁한 부저음
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now); // A3
    osc.frequency.linearRampToValueAtTime(110, now + 0.35); // 주파수 하강
    
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    
    osc.start(now);
    osc.stop(now + 0.4);

  } else if (type === 'victory') {
    // 빰빰빠밤~ 승리 팡파르
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    const durations = [0.1, 0.1, 0.1, 0.4];
    const deltas = [0, 0.12, 0.24, 0.36];
    
    notes.forEach((freq, idx) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now + deltas[idx]);
      g.gain.setValueAtTime(0, now + deltas[idx]);
      g.gain.linearRampToValueAtTime(0.2, now + deltas[idx] + 0.03);
      g.gain.exponentialRampToValueAtTime(0.01, now + deltas[idx] + durations[idx]);
      
      o.start(now + deltas[idx]);
      o.stop(now + deltas[idx] + durations[idx] + 0.05);
    });

  } else if (type === 'gameover') {
    // 흐아앙~ 낮아지는 실패 톤
    const notes = [392.00, 349.23, 311.13, 261.63]; // G4, F4, Eb4, C4
    const deltas = [0, 0.15, 0.3, 0.45];
    
    notes.forEach((freq, idx) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, now + deltas[idx]);
      g.gain.setValueAtTime(0, now + deltas[idx]);
      g.gain.linearRampToValueAtTime(0.25, now + deltas[idx] + 0.05);
      g.gain.exponentialRampToValueAtTime(0.01, now + deltas[idx] + 0.3);
      
      o.start(now + deltas[idx]);
      o.stop(now + deltas[idx] + 0.35);
    });
  }
}

// ================= 꽃가루 파티클 효과 (Confetti Canvas) =================
const canvas = document.getElementById('confetti-canvas');
const ctx = canvas.getContext('2d');
let particles = [];
let animationId = null;

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class ConfettiParticle {
  constructor() {
    this.x = Math.random() * canvas.width;
    this.y = Math.random() * -canvas.height - 20; // 화면 위쪽 무작위
    this.size = Math.random() * 8 + 6;
    this.color = `hsl(${Math.random() * 360}, 90%, 65%)`;
    this.speedX = Math.random() * 4 - 2;
    this.speedY = Math.random() * 5 + 4;
    this.rotation = Math.random() * 360;
    this.rotationSpeed = Math.random() * 4 - 2;
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.rotation += this.rotationSpeed;
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate((this.rotation * Math.PI) / 180);
    ctx.fillStyle = this.color;
    // 사각형 종이 조각 모양 그리기
    ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    ctx.restore();
  }
}

function startConfetti() {
  particles = [];
  for (let i = 0; i < 80; i++) {
    particles.push(new ConfettiParticle());
  }
  
  if (animationId) cancelAnimationFrame(animationId);
  animateParticles();
}

function animateParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  let alive = false;
  particles.forEach(p => {
    p.update();
    p.draw();
    if (p.y < canvas.height + 20) {
      alive = true; // 아직 화면 안에 있는 조각이 있음
    }
  });

  if (alive) {
    animationId = requestAnimationFrame(animateParticles);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

// ================= 메인 선택 컨트롤 바인딩 =================
charCards.forEach(card => {
  card.addEventListener('click', () => {
    charCards.forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    selectedChar = card.dataset.char;
    playSound('correct'); // 소리 피드백
  });
});

danBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    danBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedDan = btn.dataset.dan;
    playSound('correct'); // 소리 피드백
  });
});

// ================= 게임 로직 핵심 =================

// 화면 전환 함수
function showScreen(screenId) {
  [screenStart, screenGame, screenResult].forEach(scr => {
    scr.classList.remove('active');
  });
  
  const target = document.getElementById(screenId);
  target.classList.add('active');
}

// 구구단 문제 및 오답 선지 구성
function generateQuestion() {
  let dan;
  if (selectedDan === 'random') {
    dan = Math.floor(Math.random() * 8) + 2; // 2 ~ 9단
  } else {
    dan = parseInt(selectedDan, 10);
  }

  const multiplier = Math.floor(Math.random() * 9) + 1; // 1 ~ 9 곱하기
  const answer = dan * multiplier;
  currentAnswer = answer;

  // 오답 선지 3개 만들기
  const wrongAnswers = new Set();
  
  while (wrongAnswers.size < 3) {
    let wrongVal;
    const method = Math.floor(Math.random() * 4);
    
    if (method === 0) {
      // 다른 곱셈 조합
      wrongVal = dan * (multiplier + (Math.random() > 0.5 ? 1 : -1));
    } else if (method === 1) {
      // 엇비슷한 수
      wrongVal = answer + (Math.random() > 0.5 ? 2 : -2);
    } else if (method === 2) {
      // 십의자리만 변경 또는 변주
      wrongVal = answer + (Math.random() > 0.5 ? 10 : -10);
    } else {
      // 완전 엉뚱한 근처 단수
      wrongVal = (dan + (Math.random() > 0.5 ? 1 : -1)) * multiplier;
    }

    // 조건: 양수이고, 정답이 아니어야 함
    if (wrongVal > 0 && wrongVal !== answer) {
      wrongAnswers.add(wrongVal);
    }
  }

  // 선지 병합 및 셔플
  const choices = [answer, ...Array.from(wrongAnswers)];
  choices.sort(() => Math.random() - 0.5);

  return {
    num1: dan,
    num2: multiplier,
    answer: answer,
    choices: choices
  };
}

// 라이프(하트) UI 동기화
function updateLivesUI() {
  for (let i = 1; i <= 3; i++) {
    const heart = document.getElementById(`heart-${i}`);
    if (i <= lives) {
      heart.textContent = '❤️';
      heart.classList.remove('pop');
    } else {
      if (heart.textContent === '❤️') {
        heart.classList.add('pop');
        // 애니메이션 끝나면 깨진 하트로 변경
        setTimeout(() => {
          heart.textContent = '🖤';
        }, 300);
      }
    }
  }
}

// 칭호 및 등급 계산기
function getRank(score) {
  if (score === 100) {
    return {
      title: "구구단 킹왕짱 👑",
      desc: "모든 문제를 다 맞췄어! 너야말로 은하계 최강 구구단 전사야!"
    };
  } else if (score >= 70) {
    return {
      title: "구구단 마법사 🧙‍♂️",
      desc: "정말 훌륭해! 조금만 더 연습하면 구구단 킹왕짱이 될 수 있을 거야!"
    };
  } else if (score >= 40) {
    return {
      title: "구구단 모험가 ⚔️",
      desc: "구구단 몬스터와 아주 잘 싸웠어! 포기하지 말고 한 번 더 도전해 봐!"
    };
  } else {
    return {
      title: "구구단 초보 영웅 🐣",
      desc: "괜찮아! 누구나 처음엔 서툴단다. 다시 도전해서 몬스터를 물리쳐 봐!"
    };
  }
}

// 게임 시작
function startGame() {
  initAudio();
  score = 0;
  lives = 3;
  currentQuestionNum = 1;
  
  gameScoreDisp.textContent = score;
  updateLivesUI();
  
  // 메인 화면에서 선택한 영웅 SVG를 게임 플레이 화면에 동적 복사
  const activeCharCard = document.querySelector('.char-card.selected .char-svg-container');
  heroRender.innerHTML = activeCharCard.innerHTML;
  
  // 몬스터 상태 초기화
  monsterRender.classList.add('float');
  monsterRender.classList.remove('hurt');
  
  loadNextQuestion();
  showScreen('screen-game');
}

// 문제 로드
function loadNextQuestion() {
  if (currentQuestionNum > 10) {
    endGame(true);
    return;
  }

  // 상단 진행 정보 갱신
  currentQuestionNumDisp.textContent = currentQuestionNum;
  progressBarFill.style.width = `${(currentQuestionNum / 10) * 100}%`;

  // 문제 생성
  const qData = generateQuestion();
  questionText.textContent = `${qData.num1} × ${qData.num2} = ?`;

  // 버튼 비활성화 해제 및 텍스트 셋팅
  choiceBtns.forEach((btn, index) => {
    btn.textContent = qData.choices[index];
    btn.disabled = false;
    btn.style.opacity = '1';
  });
}

// 정오답 피드백 팝업 알림 시각 효과
function showFeedbackToast(isCorrect) {
  const correctEmojis = ['🎉', '⭐', '🦖', '🐰', '🐔', '💯', '🔥'];
  const wrongEmojis = ['😢', '💥', '💔', '🌀', '🤕', '⛈️'];

  if (isCorrect) {
    toastEmoji.textContent = correctEmojis[Math.floor(Math.random() * correctEmojis.length)];
    const messages = ['천재인데?!', '정답이야!', '대단해 대단해!', '구구단 파워!', '완벽해!'];
    toastText.textContent = messages[Math.floor(Math.random() * messages.length)];
    toast.style.borderColor = 'hsl(190, 70%, 50%)';
  } else {
    toastEmoji.textContent = wrongEmojis[Math.floor(Math.random() * wrongEmojis.length)];
    const messages = ['아쉬워!', '틀렸어!', '다시 도전!', '몬스터의 공격!', '헷갈렸나봐!'];
    toastText.textContent = messages[Math.floor(Math.random() * messages.length)];
    toast.style.borderColor = 'hsl(340, 70%, 50%)';
  }

  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, 1000);
}

// 보기 클릭 처리
function handleChoiceClick(e) {
  const clickedVal = parseInt(e.target.textContent, 10);
  
  // 중복 클릭 방지를 위해 보기 버튼 모두 잠금
  choiceBtns.forEach(btn => btn.disabled = true);

  const isCorrect = (clickedVal === currentAnswer);

  if (isCorrect) {
    score += 10;
    gameScoreDisp.textContent = score;
    playSound('correct');
    
    // 이펙트 애니메이션
    heroRender.classList.add('jump');
    monsterRender.classList.add('hurt');
    showFeedbackToast(true);
    startConfetti();

    setTimeout(() => {
      heroRender.classList.remove('jump');
      monsterRender.classList.remove('hurt');
    }, 600);

  } else {
    lives--;
    updateLivesUI();
    playSound('wrong');

    // 이펙트 애니메이션
    heroRender.classList.add('shake');
    showFeedbackToast(false);

    setTimeout(() => {
      heroRender.classList.remove('shake');
    }, 600);

    if (lives <= 0) {
      // 라이프 소진으로 인한 조기 종료
      setTimeout(() => {
        endGame(false);
      }, 1200);
      return;
    }
  }

  // 1.5초 후 다음 문제 로드
  questionTimeout = setTimeout(() => {
    currentQuestionNum++;
    loadNextQuestion();
  }, 1300);
}

// 게임 종료
function endGame(completedAll) {
  clearTimeout(questionTimeout);
  
  // 결과 화면 영웅 표시
  const activeCharCard = document.querySelector('.char-card.selected .char-svg-container');
  resultHeroRender.innerHTML = activeCharCard.innerHTML;

  resultScoreDisp.textContent = score;

  // 칭호 산정
  const rank = getRank(score);
  resultRankTitle.textContent = rank.title;
  resultRankDesc.textContent = rank.desc;

  if (score >= 70) {
    playSound('victory');
    startConfetti();
  } else {
    playSound('gameover');
  }

  showScreen('screen-result');
}

// ================= 이벤트 리스너 설정 =================
btnStartGame.addEventListener('click', startGame);
btnRestart.addEventListener('click', () => {
  showScreen('screen-start');
});

choiceBtns.forEach(btn => {
  btn.addEventListener('click', handleChoiceClick);
});

// 초기화: 첫 진입 시 메인 화면 보이기
showScreen('screen-start');
