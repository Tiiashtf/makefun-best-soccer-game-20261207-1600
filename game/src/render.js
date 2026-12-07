// Kampung Cup — everything the eye sees: the pitch, the crowd, the players,
// the ball, the scoreboard and every screen. One job: paint a state.

import { BALL, GOAL, HUD, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { PHASE_GOAL, PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';

export const SCREEN_TITLE = PHASE_TITLE;
export const SCREEN_PLAY = PHASE_PLAY;
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = PHASE_OVER;
export const SCREEN_GOAL = PHASE_GOAL;

const CROWD_COLORS = ['#ffd9a0', '#f2b8c6', '#bcd6ff', '#d9f2c2', '#e8d5ff', '#ffe9a8'];

/** Deterministic crowd dots around the pitch, computed once per renderer. */
function makeCrowd() {
  const dots = [];
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let x = 16; x < VIEW.width - 16; x += 14) {
    dots.push({ x, y: 8 + rnd() * 52, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], p: rnd() * 6.28 });
    dots.push({ x, y: VIEW.height - 12 - rnd() * 8, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], p: rnd() * 6.28 });
  }
  for (let y = 76; y < VIEW.height - 16; y += 14) {
    dots.push({ x: 12 + rnd() * 22, y, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], p: rnd() * 6.28 });
    dots.push({ x: VIEW.width - 12 - rnd() * 22, y, c: CROWD_COLORS[Math.floor(rnd() * CROWD_COLORS.length)], p: rnd() * 6.28 });
  }
  return dots;
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = makeCrowd();
  let time = 0;

  function drawPitch() {
    // Mowing stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH.y + PITCH.h / 2 - 190, 150, 380);
      ctx.strokeRect(Math.min(gx, gx + dir * 62), PITCH.y + PITCH.h / 2 - 110, 62, 220);
      ctx.beginPath();
      ctx.arc(gx + dir * 150, PITCH.y + PITCH.h / 2, 92, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(gx + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? -1 : 1;
      // Net: white mesh behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        const x = gx + (dir * GOAL.depth * i) / 4;
        ctx.beginPath();
        ctx.moveTo(x, cy - GOAL.mouth / 2);
        ctx.lineTo(x, cy + GOAL.mouth / 2);
        ctx.stroke();
      }
      for (let i = 0; i <= 6; i += 1) {
        const y = cy - GOAL.mouth / 2 + (GOAL.mouth * i) / 6;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + dir * GOAL.depth, y);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL.mouth / 2);
      ctx.lineTo(gx + dir * GOAL.depth, cy - GOAL.mouth / 2);
      ctx.lineTo(gx + dir * GOAL.depth, cy + GOAL.mouth / 2);
      ctx.lineTo(gx, cy + GOAL.mouth / 2);
      ctx.stroke();
    }
  }

  function drawCrowd(cheering) {
    ctx.fillStyle = '#1d2b4a';
    ctx.fillRect(0, 0, VIEW.width, HUD.height - 6);
    ctx.fillRect(0, VIEW.height - 16, VIEW.width, 16);
    for (const dot of crowd) {
      const wave = cheering ? Math.abs(Math.sin(time * 9 + dot.p)) * 3 : Math.sin(time * 2 + dot.p) * 0.6;
      ctx.fillStyle = dot.c;
      ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(time * 1.5 + dot.p));
      ctx.fillRect(dot.x - 2, dot.y - 2 - wave, 5, 5);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(p, state) {
    const team = TEAMS[p.team];
    if (p.controlled && state.phase === PHASE_PLAY) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 2, p.y + 4, PLAYER.radius, PLAYER.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit: circle, darker ring, number.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.kitDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER.radius + 4), p.y + p.faceY * (PLAYER.radius + 4));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Stamina bar under the controlled player.
    if (p.controlled && state.phase === PHASE_PLAY) {
      const w = 34;
      const x = p.x - w / 2;
      const y = p.y + PLAYER.radius + 7;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = p.stamina > 30 ? '#37d67a' : '#ffb020';
      ctx.fillRect(x, y, (w * p.stamina) / PLAYER.staminaMax, 4);
    }
  }

  function drawBall(ball) {
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail at speed.
    if (speed > 260) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y);
      ctx.lineTo(ball.x - (ball.vx / speed) * 26, ball.y - (ball.vy / speed) * 26);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 5, BALL.radius, BALL.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5, ball.y - 3, 1.4, 0, Math.PI * 2);
    ctx.arc(ball.x + 5, ball.y + 3, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    ctx.fillStyle = 'rgba(10,16,32,0.92)';
    ctx.fillRect(0, 0, VIEW.width, HUD.height);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚽ KAMPUNG CUP', 24, HUD.height / 2);
    // Scoreboard block, centred.
    const cx = VIEW.width / 2;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[0].name.toUpperCase(), cx - 74, 24);
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[1].name.toUpperCase(), cx + 74, 24);
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillRect(cx - 64, 12, 26, 24);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.fillRect(cx + 38, 12, 26, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score[0]} — ${state.score[1]}`, cx, 25);
    ctx.font = 'bold 17px sans-serif';
    ctx.fillStyle = state.timeLeft <= 10 && state.phase === PHASE_PLAY ? '#ff5a5a' : '#ffd23f';
    ctx.fillText(`⏱ ${clockText(state.timeLeft)}`, cx, 50);
    // Hints, right side.
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#bcd6ff';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · Space pass · J / click shoot · Shift sprint · P pause', VIEW.width - 24, HUD.height / 2);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, HUD.height - 3, VIEW.width, 3);
  }

  function panel(title, lines, accent) {
    ctx.font = 'bold 40px sans-serif';
    const w = Math.max(620, ctx.measureText(title).width + 90);
    const h = 120 + lines.length * 34;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = 'rgba(8,12,26,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, VIEW.width / 2, y + 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = '19px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 112 + i * 34));
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(8,12,26,0.72)';
    ctx.fillRect(0, HUD.height, VIEW.width, VIEW.height - HUD.height);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KAMPUNG CUP', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '26px sans-serif';
    ctx.fillText('Macan Merah  vs  Garuda Biru', VIEW.width / 2, 305);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#bcd6ff';
    ctx.fillText('6-a-side street football · 2-minute match · first to the final whistle wins', VIEW.width / 2, 345);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('▶  Press ENTER or click to kick off', VIEW.width / 2, 420);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#d7e6ff';
    ctx.fillText('WASD / arrows — move    ·    Space — pass    ·    J or click — shoot    ·    Shift — sprint    ·    K — tackle', VIEW.width / 2, 470);
    ctx.fillText('The ball is yours when you touch it. Sprinting drains stamina — walk to get it back.', VIEW.width / 2, 500);
  }

  return {
    draw(state, screen, best) {
      time += 1 / 60;
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#1d2b4a';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawCrowd(state.phase === PHASE_GOAL);
      drawPitch();
      drawGoals();
      for (const p of state.players) drawPlayer(p, state);
      drawBall(state.ball);
      drawParticles(state.particles);
      drawScoreboard(state);
      if (screen === SCREEN_TITLE) drawTitle(state);
      if (state.phase === PHASE_GOAL && state.goalBanner) {
        const team = TEAMS[state.goalBanner.team];
        panel('GOOOL!', [`${team.name} find the net — ${state.score[0]} : ${state.score[1]}`, 'The crowd is on its feet!'], team.kit);
      }
      if (screen === SCREEN_PAUSED) {
        panel('PAUSED', ['Take a breath. Press P to play on.', 'R restarts the match from kick-off.'], '#bcd6ff');
      }
      if (screen === SCREEN_OVER) {
        const winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? 0 : 1;
        const title = winner === null ? 'FULL TIME — A DRAW!' : `FULL TIME — ${TEAMS[winner].name.toUpperCase()} WIN!`;
        panel(title, [
          `${TEAMS[0].name} ${state.score[0]}  :  ${state.score[1]} ${TEAMS[1].name}`,
          winner === null ? 'Honours even after two minutes of street football.' : 'Who wins the rematch? Press R and find out.',
          'Press R to play again',
        ], winner === null ? '#ffd23f' : TEAMS[winner].kit);
      }
      if (state.phase === PHASE_PLAY && screen === SCREEN_PLAY) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          state.possession === 0 ? '● YOUR BALL — Macan Merah' : '● Garuda Biru have it — press K to tackle',
          VIEW.width / 2,
          PITCH.y + PITCH.h + 30,
        );
      }
    },
  };
}
