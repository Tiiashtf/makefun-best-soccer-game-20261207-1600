// Kampung Cup — the match itself: players, ball physics, rules and the AI that
// runs both teams. One job: given a step's input, advance the match by STEP.

import { BALL, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS, TEAM_SIZE } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

export const EVENT_KICK = 'kick';
export const EVENT_GOAL = 'goal';
export const EVENT_WHISTLE = 'whistle';
export const EVENT_TACKLE = 'tackle';
export const EVENT_SAVE = 'save';
export const EVENT_CLICK = 'click';

const GOAL_SHOW_SECONDS = 2.6;
const SHOOT_RANGE = 300;
const PASS_SPEED = 540;
const SHOOT_SPEED = 820;
const DRIBBLE_SPEED = 0.92;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function homeSpot(team, slot) {
  const f = FORMATION[slot];
  const fx = team === 0 ? f.fx : 1 - f.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h };
}

function makePlayer(team, slot) {
  const spot = homeSpot(team, slot);
  return {
    team,
    slot,
    role: FORMATION[slot].role,
    number: slot + 1,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    faceX: team === 0 ? 1 : -1,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    passCd: 0,
    shootCd: 0,
    tackleCd: 0,
    controlled: false,
    homeX: spot.x,
    homeY: spot.y,
  };
}

export function createWorld(rng) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < TEAM_SIZE; slot += 1) players.push(makePlayer(team, slot));
  }

  const state = {
    phase: PHASE_TITLE,
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, carrier: null },
    kickoffTeam: 0,
    kickoffTaker: null,
    kickoffFresh: false,
    goalBanner: null,
    goalTimer: 0,
    particles: [],
    events: [],
    possession: -1,
    controlTimer: 0,
    matchSeed: 0,
  };

  function goalCentre(team) {
    // The goal `team` defends: team 0 defends the left goal, team 1 the right.
    return {
      x: team === 0 ? PITCH.x : PITCH.x + PITCH.w,
      y: PITCH.y + PITCH.h / 2,
    };
  }

  function attackGoal(player) {
    return goalCentre(1 - player.team);
  }

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.faceX = p.team === 0 ? 1 : -1;
      p.faceY = 0;
      p.passCd = 0;
      p.shootCd = 0;
      p.tackleCd = 0;
    }
    // Kickoff: the taker's forwards stand by the ball, the other team outside the circle.
    const taker = players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    taker.x = PITCH.x + PITCH.w / 2 - (kickoffTeam === 0 ? 26 : -26);
    taker.y = PITCH.y + PITCH.h / 2;
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.carrier = taker;
    state.kickoffTeam = kickoffTeam;
    state.kickoffTaker = taker;
    state.kickoffFresh = true;
    state.possession = kickoffTeam;
  }

  function burstConfetti(x, y, color) {
    for (let i = 0; i < 90; i += 1) {
      state.particles.push({
        x,
        y,
        vx: rng.range(-260, 260),
        vy: rng.range(-320, 60),
        life: rng.range(0.8, 1.6),
        color: rng.pick([color, '#ffd23f', '#ffffff', '#37d67a']),
      });
    }
  }

  function scoreGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.phase = PHASE_GOAL;
    state.goalTimer = GOAL_SHOW_SECONDS;
    state.goalBanner = { team: scoringTeam, scorer: TEAMS[scoringTeam].name };
    state.ball.carrier = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    const goal = goalCentre(1 - scoringTeam);
    burstConfetti(goal.x, goal.y, TEAMS[scoringTeam].kit);
    state.events.push({ type: EVENT_GOAL, team: scoringTeam });
    state.events.push({ type: EVENT_WHISTLE, times: 1 });
  }

  function nearestTo(team, x, y, excludeGk) {
    let best = null;
    let bestDist = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      if (excludeGk && p.role === 'GK') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function pickControlled() {
    for (const p of players) p.controlled = false;
    if (state.ball.carrier && state.ball.carrier.team === 0) {
      state.ball.carrier.controlled = true;
      return;
    }
    const chase = nearestTo(0, state.ball.x, state.ball.y, false);
    if (chase) chase.controlled = true;
  }

  function movePlayer(p, dirX, dirY, dt, sprinting, speedScale = 1) {
    const wantSprint = sprinting && p.stamina > 1 && (dirX !== 0 || dirY !== 0);
    const speed = (wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * speedScale;
    if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
    const len = Math.hypot(dirX, dirY);
    const nx = len > 0 ? dirX / len : 0;
    const ny = len > 0 ? dirY / len : 0;
    p.vx += (nx * speed - p.vx) * Math.min(1, PLAYER.accel * dt / speed);
    p.vy += (ny * speed - p.vy) * Math.min(1, PLAYER.accel * dt / speed);
    p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.w - PLAYER.radius);
    p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
    if (len > 0) {
      p.faceX = nx;
      p.faceY = ny;
    }
  }

  function kickBall(from, targetX, targetY, speed) {
    const dx = targetX - state.ball.x;
    const dy = targetY - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.carrier = null;
    state.events.push({ type: EVENT_KICK, power: speed / SHOOT_SPEED });
  }

  function bestPassTarget(carrier) {
    // The teammate furthest upfield with the clearest lane: prefer forward, in space.
    let best = null;
    let bestScore = -Infinity;
    for (const p of players) {
      if (p.team !== carrier.team || p === carrier) continue;
      const forward = (p.x - carrier.x) * (carrier.team === 0 ? 1 : -1);
      let nearestFoe = Infinity;
      for (const foe of players) {
        if (foe.team === carrier.team) continue;
        nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - p.x, foe.y - p.y));
      }
      const score = forward * 0.9 + nearestFoe * 1.4 - Math.hypot(p.x - carrier.x, p.y - carrier.y) * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    return best;
  }

  function doPass(carrier, targetX, targetY) {
    if (carrier.passCd > 0) return;
    carrier.passCd = PLAYER.passCooldown;
    const tx = targetX ?? bestPassTarget(carrier)?.x ?? attackGoal(carrier).x;
    const ty = targetY ?? bestPassTarget(carrier)?.y ?? attackGoal(carrier).y;
    kickBall(carrier, tx, ty, PASS_SPEED);
  }

  function doShoot(carrier) {
    if (carrier.shootCd > 0) return;
    carrier.shootCd = PLAYER.shootCooldown;
    const goal = attackGoal(carrier);
    // Shots miss: the further out and the closer the marking, the wilder the aim.
    const distGoal = Math.hypot(goal.x - carrier.x, goal.y - carrier.y);
    let nearestFoe = Infinity;
    for (const foe of players) {
      if (foe.team !== carrier.team) nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - carrier.x, foe.y - carrier.y));
    }
    const pressure = nearestFoe < 50 ? 30 : 0;
    const spread = rng.range(-70, 70) * (1 + distGoal / 500) + rng.range(-pressure, pressure);
    const aimY = goal.y + spread * (Math.abs(carrier.y - goal.y) > 200 ? 0.4 : 1);
    kickBall(carrier, goal.x, aimY, SHOOT_SPEED * (0.85 + carrier.stamina / 400));
  }

  function doTackle(player) {
    if (player.tackleCd > 0) return;
    player.tackleCd = PLAYER.tackleCooldown;
    const carrier = state.ball.carrier;
    if (!carrier || carrier.team === player.team) return;
    if (Math.hypot(carrier.x - player.x, carrier.y - player.y) < PLAYER.tackleRange + 18) {
      state.ball.carrier = player;
      state.ball.vx = 0;
      state.ball.vy = 0;
      state.possession = player.team;
      state.events.push({ type: EVENT_TACKLE });
      pickControlled();
    }
  }

  function aiThink(p, dt) {
    const ball = state.ball;
    const carrier = ball.carrier;
    const myGoal = goalCentre(p.team);
    const foeGoal = attackGoal(p);
    const distBall = Math.hypot(ball.x - p.x, ball.y - p.y);

    if (p.role === 'GK') {
      // Stay on the line, shuffle with the ball; rush out for a loose ball in
      // the box, and cut across to meet a shot heading for the goal.
      const guardX = p.team === 0 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
      const targetY = clamp(ball.y, PITCH.y + PITCH.h / 2 - GOAL.mouth / 2 - 30, PITCH.y + PITCH.h / 2 + GOAL.mouth / 2 + 30);
      const comingAtMe = !carrier && Math.abs(ball.vx) > 200 && Math.sign(ball.vx) === (p.team === 0 ? -1 : 1) && Math.abs(ball.x - myGoal.x) < 420;
      if (!carrier && distBall < 220 && Math.abs(ball.x - myGoal.x) < 190) {
        movePlayer(p, ball.x - p.x, ball.y - p.y, dt, false);
      } else if (comingAtMe) {
        // Cut across to where the ball will cross my line, not where it is now.
        const t = (guardX - ball.x) / ball.vx;
        const crossY = ball.y + ball.vy * Math.max(0, t);
        movePlayer(p, guardX - p.x, crossY - p.y, dt, true, 1.3);
      } else {
        movePlayer(p, guardX - p.x, targetY - p.y, dt, false);
      }
      if (carrier === p) {
        const target = bestPassTarget(p);
        if (target) doPass(p, target.x, target.y);
      }
      return;
    }

    if (carrier === p) {
      // I have the ball: drive at goal, shoot in range, pass when closed down.
      // Dribbling is slower than running free, so a chaser can catch me.
      const distGoal = Math.hypot(foeGoal.x - p.x, foeGoal.y - p.y);
      let nearestFoe = Infinity;
      for (const foe of players) {
        if (foe.team !== p.team) nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - p.x, foe.y - p.y));
      }
      if (state.kickoffFresh && state.kickoffTaker === p) {
        // A kick-off goes backwards to a teammate, like a real match.
        state.kickoffFresh = false;
        const target = bestPassTarget(p);
        if (target) doPass(p, target.x, target.y);
        return;
      }
      if (distGoal < 180 && rng.next() < 0.005) {
        doShoot(p);
        return;
      }
      if (nearestFoe < 46 && rng.next() < 0.12) {
        const target = bestPassTarget(p);
        if (target) doPass(p, target.x, target.y);
        return;
      }
      const dirX = foeGoal.x - p.x;
      const dirY = (foeGoal.y - p.y) * 0.55 + (PITCH.y + PITCH.h / 2 - p.y) * 0.1;
      movePlayer(p, dirX, dirY, dt, distGoal > 320, 0.82);
      return;
    }

    const chasing = (() => {
      const mine = players
        .filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
      // Two press when the ball is in our half, one when it is not.
      const inOwnHalf = p.team === 0 ? ball.x < PITCH.x + PITCH.w / 2 : ball.x > PITCH.x + PITCH.w / 2;
      const pressCount = inOwnHalf ? 2 : 1;
      return mine.slice(0, pressCount).includes(p);
    })();
    const teamHasBall = carrier && carrier.team === p.team;
    if (!carrier || !teamHasBall) {
      if (chasing) {
        // Chase the ball (or where it is going) and tackle on arrival.
        const lead = 0.35;
        const tx = ball.x + ball.vx * lead;
        const ty = ball.y + ball.vy * lead;
        movePlayer(p, tx - p.x, ty - p.y, dt, distBall > 120);
        if (carrier && carrier.team !== p.team) doTackle(p);
      } else {
        // Hold a shifted home spot: formation pulled toward the ball.
        const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22;
        const tx = clamp(p.homeX + shift, PITCH.x + 20, PITCH.x + PITCH.w - 20);
        const ty = clamp(p.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.18, PITCH.y + 20, PITCH.y + PITCH.h - 20);
        movePlayer(p, tx - p.x, ty - p.y, dt, false);
      }
    } else {
      // My team has it: make a run — push up, offer a lane.
      const push = p.team === 0 ? 90 : -90;
      const tx = clamp(p.homeX + push, PITCH.x + 20, PITCH.x + PITCH.w - 20);
      const ty = p.homeY + (rng.next() < 0.002 ? rng.range(-40, 40) : 0);
      movePlayer(p, tx - p.x, ty - p.y, dt, false);
    }
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.carrier) {
      const c = ball.carrier;
      const fx = c.faceX || (c.team === 0 ? 1 : -1);
      const fy = c.faceY || 0;
      const speed = Math.hypot(c.vx, c.vy);
      const gap = BALL.dribbleGap + Math.min(10, speed * 0.012);
      ball.x = c.x + fx * gap;
      ball.y = c.y + fy * gap;
      ball.vx = c.vx * DRIBBLE_SPEED;
      ball.vy = c.vy * DRIBBLE_SPEED;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const decay = Math.exp(-BALL.friction * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2 - BALL.radius;
    // Top and bottom walls always bounce.
    if (ball.y - BALL.radius < PITCH.y) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y + BALL.radius > PITCH.y + PITCH.h) {
      ball.y = PITCH.y + PITCH.h - BALL.radius;
      ball.vy = -Math.abs(ball.vy);
    }
    // Goal lines: through the mouth is a goal, otherwise the post line bounces.
    if (ball.x - BALL.radius < PITCH.x) {
      if (inMouth) {
        scoreGoal(1);
        return;
      }
      ball.x = PITCH.x + BALL.radius;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + BALL.radius > PITCH.x + PITCH.w) {
      if (inMouth) {
        scoreGoal(0);
        return;
      }
      ball.x = PITCH.x + PITCH.w - BALL.radius;
      ball.vx = -Math.abs(ball.vx);
    }
    // A loose ball is picked up by the first player who reaches it. A keeper
    // smothers even a hard shot: that is a save, and the crowd hears it.
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const gkNear = players.some((p) => p.role === 'GK' && Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER.radius + BALL.radius + 12);
    if (ballSpeed < 620 || gkNear) {
      let best = null;
      let bestDist = Infinity;
      for (const p of players) {
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        const catchable = p.role === 'GK' ? ballSpeed < 980 : ballSpeed < 620;
        const reach = PLAYER.radius + BALL.radius + (p.role === 'GK' ? 12 : 4);
        if (catchable && d < reach && d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      if (best) {
        if (best.role === 'GK' && ballSpeed > 420) state.events.push({ type: EVENT_SAVE });
        ball.carrier = best;
        state.possession = best.team;
        pickControlled();
      }
    }
  }

  function step(dt, input) {
    const human = input && state.phase === PHASE_PLAY;
    if (state.phase === PHASE_GOAL) {
      state.goalTimer -= dt;
      for (const pt of state.particles) {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 420 * dt;
        pt.life -= dt;
      }
      state.particles = state.particles.filter((pt) => pt.life > 0);
      if (state.goalTimer <= 0) {
        const conceded = state.goalBanner ? 1 - state.goalBanner.team : 1;
        state.goalBanner = null;
        state.phase = PHASE_PLAY;
        resetPositions(conceded);
      }
      return;
    }
    if (state.phase !== PHASE_PLAY) return;

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = PHASE_OVER;
      state.ball.carrier = null;
      state.events.push({ type: EVENT_WHISTLE, times: 3 });
      return;
    }

    for (const p of players) {
      p.passCd = Math.max(0, p.passCd - dt);
      p.shootCd = Math.max(0, p.shootCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
    }

    state.controlTimer -= dt;
    if (state.controlTimer <= 0) {
      pickControlled();
      state.controlTimer = 0.4;
    }

    const controlled = players.find((p) => p.controlled);
    if (human && controlled) {
      const hasBall = state.ball.carrier === controlled;
      movePlayer(controlled, input.move.x, input.move.y, dt, input.sprint, hasBall ? 0.82 : 1);
      if (state.ball.carrier === controlled) {
        if (input.pass) doPass(controlled);
        else if (input.click) {
          const goal = attackGoal(controlled);
          const distGoal = Math.hypot(goal.x - controlled.x, goal.y - controlled.y);
          if (distGoal < SHOOT_RANGE && Math.abs(input.clickX - goal.x) < 190) doShoot(controlled);
          else doPass(controlled, input.clickX, input.clickY);
        } else if (input.shoot) doShoot(controlled);
      } else if (input.tackle) {
        doTackle(controlled);
      }
    }

    for (const p of players) {
      if (human && p === controlled) continue;
      aiThink(p, dt);
    }

    stepBall(dt);
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
  }

  return {
    state,
    reset(matchSeed) {
      state.matchSeed = matchSeed;
      state.phase = PHASE_TITLE;
      state.timeLeft = MATCH_SECONDS;
      state.score = [0, 0];
      state.goalBanner = null;
      state.goalTimer = 0;
      state.particles = [];
      state.events = [];
      state.possession = -1;
      resetPositions(0);
      pickControlled();
    },
    startMatch() {
      state.phase = PHASE_PLAY;
      state.events.push({ type: EVENT_WHISTLE, times: 1 });
      state.events.push({ type: EVENT_CLICK });
    },
    step,
    /** Drain this step's sound events (kick, goal, whistle, tackle). */
    drainEvents() {
      const out = state.events;
      state.events = [];
      return out;
    },
    /**
     * Staging helper for screenshots only: put the ball at the feet of a home
     * forward in front of the away goal and let the real physics score from
     * there, so the goal frame is a frame the game itself produced.
     */
    stageGoal() {
      const goal = goalCentre(1);
      const shooter = players.find((p) => p.team === 0 && p.role === 'FW');
      shooter.x = goal.x - 190;
      shooter.y = goal.y + rng.range(-30, 30);
      shooter.faceX = 1;
      shooter.faceY = 0;
      state.ball.carrier = shooter;
      state.ball.x = shooter.x + 20;
      state.ball.y = shooter.y;
      state.phase = PHASE_PLAY;
      doShoot(shooter);
    },
  };
}
