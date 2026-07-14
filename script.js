const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startScreen = document.getElementById("startScreen");
const gameScreen = document.getElementById("gameScreen");
const startButton = document.getElementById("startButton");
const resetButton = document.getElementById("resetButton");
const soundButton = document.getElementById("soundButton");
const levelLabel = document.getElementById("levelLabel");
const levelTitle = document.getElementById("levelTitle");
const hydrationBar = document.getElementById("hydrationBar");
const energyBar = document.getElementById("energyBar");
const scoreLabel = document.getElementById("scoreLabel");
const eventTitle = document.getElementById("eventTitle");
const eventText = document.getElementById("eventText");
const choiceGrid = document.getElementById("choiceGrid");
const hintText = document.getElementById("hintText");
const badgesEl = document.getElementById("badges");

const avatarIcons = {
  runner: "🏃",
  cyclist: "🚴",
  swimmer: "🏊",
  football: "⚽",
};

const levels = [
  {
    title: "Conociendo el agua",
    sport: "aula",
    mode: "quiz",
    prompt: "Tu cuerpo usa agua para transportar nutrientes, regular temperatura y mantener la concentracion. ¿Que funcion es correcta?",
    choices: [
      { text: "Ayuda a regular la temperatura corporal", good: true },
      { text: "Elimina la necesidad de descansar", good: false },
      { text: "Hace innecesario comer bien", good: false },
    ],
    badge: "Gota sabia",
  },
  {
    title: "Hidratacion antes del ejercicio",
    sport: "atletismo",
    mode: "prep",
    prompt: "Competencia de atletismo de intensidad media. Elige una preparacion adecuada antes de iniciar.",
    choices: [
      { text: "Tomar agua con anticipacion y salir con energia estable", good: true, hydration: 24, energy: 12 },
      { text: "No beber nada para correr mas ligero", good: false, hydration: -25, energy: -12 },
      { text: "Tomar demasiado justo antes de salir", good: false, hydration: 8, energy: -16 },
    ],
    badge: "Salida hidratada",
  },
  {
    title: "Hidratacion durante el ejercicio",
    sport: "ciclismo",
    mode: "race",
    prompt: "Muevete para recoger gotas de agua y responde en las estaciones de hidratacion.",
    badge: "Resistencia activa",
  },
  {
    title: "Recuperacion post ejercicio",
    sport: "natacion",
    mode: "quiz",
    prompt: "Despues de entrenar, tu cuerpo necesita reponer liquidos. ¿Cual decision favorece la recuperacion?",
    choices: [
      { text: "Beber agua y descansar para recuperar energia", good: true },
      { text: "Ignorar la sed porque la competencia termino", good: false },
      { text: "Solo esperar a tener dolor de cabeza", good: false },
    ],
    badge: "Recuperacion pro",
  },
  {
    title: "Campeonato Hydro Champions",
    sport: "futbol",
    mode: "championship",
    prompt: "Integra lo aprendido: hidrata antes, durante y despues para ganar el campeonato.",
    badge: "Experto en Hidratacion",
  },
];

const musicPattern = [
  392, 494, 523, 587, 659, 587, 523, 494,
  440, 523, 587, 659, 784, 659, 587, 523,
  392, 494, 523, 587, 659, 698, 659, 587,
  523, 587, 659, 784, 880, 784, 659, 587,
];

const state = {
  avatar: "runner",
  levelIndex: 0,
  hydration: 82,
  energy: 82,
  score: 0,
  badges: [],
  running: false,
  pausedForChoice: false,
  muted: false,
  keys: {},
  player: { x: 120, y: 318, radius: 24, lane: 1 },
  obstacles: [],
  pickups: [],
  stations: [],
  distance: 0,
  lastTime: 0,
  messageTimer: 0,
};

let audioContext = null;
let musicInterval = null;
let musicStep = 0;

document.querySelectorAll(".avatar-choice").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".avatar-choice").forEach((b) => b.classList.remove("selected"));
    button.classList.add("selected");
    state.avatar = button.dataset.avatar;
  });
});

startButton.addEventListener("click", startGame);
resetButton.addEventListener("click", resetGame);
soundButton.addEventListener("click", () => {
  state.muted = !state.muted;
  soundButton.textContent = state.muted ? "x" : "♪";
  if (state.muted) {
    stopMusic();
  } else {
    startMusic();
  }
});

window.addEventListener("keydown", (event) => {
  state.keys[event.key.toLowerCase()] = true;
});

window.addEventListener("keyup", (event) => {
  state.keys[event.key.toLowerCase()] = false;
});

function startGame() {
  startScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  state.running = true;
  startMusic();
  loadLevel(0);
  requestAnimationFrame(loop);
}

function resetGame() {
  state.levelIndex = 0;
  state.hydration = 82;
  state.energy = 82;
  state.score = 0;
  state.badges = [];
  state.running = false;
  state.pausedForChoice = false;
  stopMusic();
  startScreen.classList.remove("hidden");
  gameScreen.classList.add("hidden");
  updateHud();
}

function loadLevel(index) {
  state.levelIndex = index;
  state.hydration = Math.min(100, state.hydration + 8);
  state.energy = Math.min(100, state.energy + 8);
  state.distance = 0;
  state.lastTime = 0;
  state.messageTimer = 0;
  state.player.x = 120;
  state.player.y = 318;
  state.obstacles = [];
  state.pickups = [];
  state.stations = [];
  state.pausedForChoice = false;
  levelLabel.textContent = `Nivel ${index + 1}`;
  levelTitle.textContent = levels[index].title;
  hintText.textContent = getHint(levels[index]);
  updateHud();

  if (levels[index].mode === "race" || levels[index].mode === "championship") {
    setupRace(levels[index].mode === "championship");
    showChoices("Estacion de hidratacion", levels[index].prompt, [
      { text: "Agua para esfuerzo corto o moderado", good: true, hydration: 18, energy: 6 },
      { text: "Bebida deportiva si el esfuerzo es largo e intenso", good: levels[index].mode === "championship", hydration: 14, energy: 12 },
      { text: "Seguir sin beber aunque aparezca sed", good: false, hydration: -20, energy: -14 },
    ]);
  } else {
    showChoices(levels[index].title, levels[index].prompt, levels[index].choices);
  }
}

function getHint(level) {
  if (level.mode === "quiz") return "Responde correctamente para ganar energia y desbloquear la siguiente insignia.";
  if (level.mode === "prep") return "La hidratacion previa mejora la salida, resistencia y concentracion.";
  return "Usa flechas o A/D. Evita conos, recoge gotas y elige bien en las estaciones.";
}

function setupRace(harder) {
  const lanes = [220, 318, 416];
  for (let i = 0; i < (harder ? 18 : 12); i += 1) {
    state.pickups.push({
      x: 430 + i * 150,
      y: lanes[i % lanes.length],
      radius: 18,
      collected: false,
    });
  }
  for (let i = 0; i < (harder ? 15 : 9); i += 1) {
    state.obstacles.push({
      x: 560 + i * 190,
      y: lanes[(i + 1) % lanes.length],
      w: 28,
      h: 38,
      hit: false,
    });
  }
  state.stations = [
    { x: 900, y: 160, used: false },
    { x: harder ? 1880 : 1560, y: 160, used: false },
  ];
}

function showChoices(title, text, choices) {
  state.pausedForChoice = true;
  eventTitle.textContent = title;
  eventText.textContent = text;
  choiceGrid.innerHTML = "";
  choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice.text;
    button.addEventListener("click", () => choose(button, choice));
    choiceGrid.appendChild(button);
  });
}

function choose(button, choice) {
  [...choiceGrid.children].forEach((child) => {
    child.disabled = true;
  });

  if (choice.good) {
    button.classList.add("correct");
    state.score += 120;
    state.hydration = clamp(state.hydration + (choice.hydration ?? 14), 0, 100);
    state.energy = clamp(state.energy + (choice.energy ?? 10), 0, 100);
    playTone(660, 0.08);
    eventText.textContent = "Buena decision: tu avatar mantiene mejor velocidad, resistencia y concentracion.";
  } else {
    button.classList.add("wrong");
    state.hydration = clamp(state.hydration + (choice.hydration ?? -18), 0, 100);
    state.energy = clamp(state.energy + (choice.energy ?? -12), 0, 100);
    playTone(180, 0.1);
    eventText.textContent = "Cuidado: esa decision aumenta fatiga, sed o recuperacion lenta.";
  }

  updateHud();
  window.setTimeout(() => {
    state.pausedForChoice = false;
    if (levels[state.levelIndex].mode === "quiz" || levels[state.levelIndex].mode === "prep") {
      completeLevel();
    } else {
      eventTitle.textContent = "Competencia en marcha";
      eventText.textContent = "Sigue avanzando y administra tu hidratacion durante el reto.";
      choiceGrid.innerHTML = "";
    }
  }, 1100);
}

function completeLevel() {
  const badge = levels[state.levelIndex].badge;
  if (!state.badges.includes(badge)) {
    state.badges.push(badge);
    state.score += 180;
  }
  updateHud();

  if (state.levelIndex >= levels.length - 1) {
    finishGame();
    return;
  }

  state.pausedForChoice = true;
  eventTitle.textContent = "Nivel superado";
  eventText.textContent = `Ganaste la insignia "${badge}".`;
  choiceGrid.innerHTML = "";
  const continueButton = document.createElement("button");
  continueButton.type = "button";
  continueButton.textContent = "Continuar al siguiente reto";
  continueButton.addEventListener("click", () => loadLevel(state.levelIndex + 1), { once: true });
  choiceGrid.appendChild(continueButton);
}

function finishGame() {
  state.pausedForChoice = true;
  eventTitle.textContent = "Campeonato completado";
  eventText.textContent = `Puntaje final: ${state.score}. Desbloqueaste trofeos, equipamiento especial y la insignia de Experto en Hidratacion.`;
  choiceGrid.innerHTML = "";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Jugar otra vez";
  button.addEventListener("click", resetGame);
  choiceGrid.appendChild(button);
}

function loop(time) {
  if (!state.running) return;
  const delta = Math.min(32, time - (state.lastTime || time));
  state.lastTime = time;
  if (!state.pausedForChoice) update(delta);
  draw();
  requestAnimationFrame(loop);
}

function update(delta) {
  const level = levels[state.levelIndex];
  const isRace = level.mode === "race" || level.mode === "championship";
  if (!isRace) return;

  const move = Number(Boolean(state.keys.arrowdown || state.keys.s)) - Number(Boolean(state.keys.arrowup || state.keys.w));
  const horizontal = Number(Boolean(state.keys.arrowright || state.keys.d)) - Number(Boolean(state.keys.arrowleft || state.keys.a));
  state.player.y = clamp(state.player.y + move * 0.42 * delta, 214, 430);
  state.player.x = clamp(state.player.x + horizontal * 0.24 * delta, 80, 230);

  const baseSpeed = level.mode === "championship" ? 0.36 : 0.32;
  const performance = 0.55 + (state.hydration + state.energy) / 260;
  state.distance += delta * baseSpeed * performance;
  state.hydration = clamp(state.hydration - delta * 0.0048, 0, 100);
  state.energy = clamp(state.energy - delta * 0.0038, 0, 100);

  for (const pickup of state.pickups) {
    const screenX = pickup.x - state.distance;
    if (!pickup.collected && collideCircle(state.player.x, state.player.y, state.player.radius, screenX, pickup.y, pickup.radius)) {
      pickup.collected = true;
      state.hydration = clamp(state.hydration + 10, 0, 100);
      state.score += 45;
      state.messageTimer = 70;
      playTone(520, 0.05);
    }
  }

  for (const obstacle of state.obstacles) {
    const screenX = obstacle.x - state.distance;
    if (!obstacle.hit && collideRect(state.player.x, state.player.y, state.player.radius, screenX, obstacle.y, obstacle.w, obstacle.h)) {
      obstacle.hit = true;
      state.energy = clamp(state.energy - 14, 0, 100);
      state.score = Math.max(0, state.score - 30);
      playTone(120, 0.08);
    }
  }

  for (const station of state.stations) {
    const screenX = station.x - state.distance;
    if (!station.used && Math.abs(screenX - state.player.x) < 32) {
      station.used = true;
      showChoices("Estacion de hidratacion", "Aparece sed y baja la concentracion. ¿Que eliges?", [
        { text: "Beber agua en sorbos y continuar", good: true, hydration: 22, energy: 6 },
        { text: "Esperar hasta terminar aunque haya sed", good: false, hydration: -18, energy: -10 },
        { text: "Elegir bebida deportiva para esfuerzo largo", good: level.mode === "championship", hydration: 16, energy: 14 },
      ]);
    }
  }

  if (state.hydration < 28) {
    state.energy = clamp(state.energy - delta * 0.006, 0, 100);
  }

  if (state.messageTimer > 0) state.messageTimer -= 1;

  const finishDistance = level.mode === "championship" ? 2550 : 2050;
  if (state.distance > finishDistance) completeLevel();
  updateHud();
}

function draw() {
  const level = levels[state.levelIndex] || levels[0];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawSky();

  if (level.mode === "quiz") {
    drawClassroom(level);
  } else if (level.sport === "natacion") {
    drawPool();
  } else {
    drawSportField(level);
  }

  if (level.mode === "race" || level.mode === "championship") {
    drawRaceObjects();
  }

  drawPlayer(level);
  drawEffects();
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#bfeeff");
  gradient.addColorStop(0.58, "#ecfbff");
  gradient.addColorStop(0.59, "#98d79e");
  gradient.addColorStop(1, "#51ad68");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.arc(835, 74, 42, 0, Math.PI * 2);
  ctx.fill();
}

function drawClassroom(level) {
  ctx.fillStyle = "#f7fcfa";
  ctx.fillRect(110, 82, 740, 250);
  ctx.strokeStyle = "#8ac9d9";
  ctx.lineWidth = 6;
  ctx.strokeRect(110, 82, 740, 250);
  ctx.fillStyle = "#15313b";
  ctx.font = "700 32px Arial";
  ctx.fillText(level.title, 150, 145);
  ctx.font = "22px Arial";
  ctx.fillText("Agua = temperatura + energia + concentracion + recuperacion", 150, 196);
  drawWaterDrop(490, 270, 46, "#18a7d5");
}

function drawPool() {
  ctx.fillStyle = "#41c6e8";
  ctx.fillRect(0, 220, canvas.width, 220);
  ctx.strokeStyle = "rgba(255,255,255,.75)";
  ctx.lineWidth = 8;
  for (let y = 250; y < 430; y += 58) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y + 18);
    ctx.stroke();
  }
}

function drawSportField(level) {
  if (level.sport === "futbol") {
    ctx.fillStyle = "#4fb978";
    ctx.fillRect(0, 190, canvas.width, 270);
    ctx.strokeStyle = "rgba(255,255,255,.78)";
    ctx.lineWidth = 4;
    ctx.strokeRect(80, 230, 800, 190);
    ctx.beginPath();
    ctx.arc(480, 325, 66, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#d55d43";
    ctx.fillRect(0, 185, canvas.width, 285);
    ctx.strokeStyle = "#ffd6c9";
    ctx.lineWidth = 5;
    for (let y = 220; y < 455; y += 68) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  }
}

function drawRaceObjects() {
  for (const pickup of state.pickups) {
    if (pickup.collected) continue;
    const x = pickup.x - state.distance;
    if (x < -40 || x > canvas.width + 40) continue;
    drawWaterDrop(x, pickup.y, pickup.radius, "#18a7d5");
  }

  for (const obstacle of state.obstacles) {
    if (obstacle.hit) continue;
    const x = obstacle.x - state.distance;
    if (x < -50 || x > canvas.width + 50) continue;
    ctx.fillStyle = "#ef6f61";
    ctx.beginPath();
    ctx.moveTo(x, obstacle.y - obstacle.h / 2);
    ctx.lineTo(x - obstacle.w / 2, obstacle.y + obstacle.h / 2);
    ctx.lineTo(x + obstacle.w / 2, obstacle.y + obstacle.h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "white";
    ctx.fillRect(x - 12, obstacle.y + 4, 24, 5);
  }

  for (const station of state.stations) {
    const x = station.x - state.distance;
    if (x < -80 || x > canvas.width + 80) continue;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 34, 110, 68, 96);
    ctx.strokeStyle = "#18a7d5";
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 34, 110, 68, 96);
    drawWaterDrop(x, 152, 18, "#18a7d5");
    ctx.fillStyle = "#15313b";
    ctx.font = "700 14px Arial";
    ctx.fillText("H2O", x - 17, 196);
  }

  if (state.messageTimer > 0) {
    ctx.fillStyle = "rgba(255,255,255,.92)";
    ctx.fillRect(355, 34, 250, 46);
    ctx.fillStyle = "#15313b";
    ctx.font = "700 20px Arial";
    ctx.fillText("+ Hidratacion", 410, 64);
  }
}

function drawPlayer(level) {
  const x = state.player.x;
  const y = level.mode === "quiz" ? 385 : state.player.y;
  ctx.save();
  ctx.font = "48px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const icon = level.sport === "ciclismo" ? "🚴" : level.sport === "natacion" ? "🏊" : level.sport === "futbol" ? "⚽" : avatarIcons[state.avatar];
  ctx.fillText(icon, x, y);
  ctx.restore();
}

function drawEffects() {
  if (state.hydration >= 28) return;
  ctx.fillStyle = `rgba(240, 250, 255, ${0.18 + (28 - state.hydration) / 90})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "rgba(21, 49, 59, .74)";
  ctx.font = "700 24px Arial";
  ctx.fillText("Alerta: aparecen signos de deshidratacion", 270, 46);
}

function drawWaterDrop(x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x + size, y - 8, x + size * 0.65, y + size, x, y + size);
  ctx.bezierCurveTo(x - size * 0.65, y + size, x - size, y - 8, x, y - size);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.7)";
  ctx.beginPath();
  ctx.arc(x - size * 0.25, y - size * 0.1, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function updateHud() {
  hydrationBar.style.width = `${state.hydration}%`;
  energyBar.style.width = `${state.energy}%`;
  scoreLabel.textContent = String(state.score);
  badgesEl.innerHTML = "";
  state.badges.forEach((badge) => {
    const span = document.createElement("span");
    span.className = "badge";
    span.textContent = badge;
    badgesEl.appendChild(span);
  });
}

function collideCircle(ax, ay, ar, bx, by, br) {
  return Math.hypot(ax - bx, ay - by) < ar + br;
}

function collideRect(cx, cy, radius, rx, ry, w, h) {
  const nearestX = clamp(cx, rx - w / 2, rx + w / 2);
  const nearestY = clamp(cy, ry - h / 2, ry + h / 2);
  return Math.hypot(cx - nearestX, cy - nearestY) < radius;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getAudioContext() {
  if (audioContext) return audioContext;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  audioContext = new AudioContext();
  return audioContext;
}

function startMusic() {
  if (state.muted) return;
  const audio = getAudioContext();
  if (!audio) return;
  if (audio.state === "suspended") audio.resume();
  if (musicInterval) return;
  musicStep = 0;
  playMusicStep();
  musicInterval = window.setInterval(playMusicStep, 210);
}

function stopMusic() {
  if (!musicInterval) return;
  window.clearInterval(musicInterval);
  musicInterval = null;
}

function playMusicStep() {
  if (state.muted || !state.running) return;
  const frequency = musicPattern[musicStep % musicPattern.length];
  const bass = musicStep % 8 === 0 ? 196 : musicStep % 8 === 4 ? 220 : 0;
  playSynthTone(frequency, 0.16, 0.018, "triangle");
  if (bass) playSynthTone(bass, 0.24, 0.012, "sine");
  musicStep += 1;
}

function playTone(frequency, duration) {
  if (state.muted) return;
  playSynthTone(frequency, duration, 0.035, "sine");
}

function playSynthTone(frequency, duration, volume, type) {
  const audio = getAudioContext();
  if (!audio) return;
  if (audio.state === "suspended") audio.resume();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  oscillator.connect(gain);
  gain.connect(audio.destination);
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  oscillator.start();
  oscillator.stop(audio.currentTime + duration);
}

updateHud();
