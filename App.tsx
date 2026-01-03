
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { GameMode, PenState, AppState, Vector2D, Difficulty } from './types';
import { PhysicsEngine } from './engine/PhysicsEngine';
import GameUI from './components/GameUI';
import { 
  TABLE_MARGIN, 
  PEN_WIDTH, 
  PEN_HEIGHT, 
  FRICTION, 
  ELASTICITY, 
  MAX_HEALTH, 
  MAX_ENERGY, 
  ATTACK_COST, 
  SPECIAL_COST, 
  ATTACK_COOLDOWN, 
  ATTACK_FORCE, 
  SPECIAL_FORCE,
  DAMAGE_MULTIPLIER
} from './engine/constants';
import { getGameCommentary } from './services/geminiService';

const createInitialPen = (id: number, x: number, y: number, color: string): PenState => ({
  id,
  pos: { x, y },
  vel: { x: 0, y: 0 },
  angle: id === 1 ? 0 : Math.PI,
  angularVel: 0,
  width: PEN_WIDTH,
  height: PEN_HEIGHT,
  health: MAX_HEALTH,
  maxHealth: MAX_HEALTH,
  energy: MAX_ENERGY,
  maxEnergy: MAX_ENERGY,
  color,
  isAttacking: false,
  attackCooldown: 0,
  score: 0,
  isFalling: false,
  skin: 'default'
});

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<AppState>({
    mode: GameMode.MENU,
    winnerId: null,
    commentary: "Ready to rumble?",
    difficulty: Difficulty.MEDIUM
  });

  const [p1, setP1] = useState<PenState>(createInitialPen(1, 200, 300, '#3b82f6'));
  const [p2, setP2] = useState<PenState>(createInitialPen(2, 600, 300, '#ef4444'));

  const keys = useRef<Set<string>>(new Set());
  const requestRef = useRef<number>();
  const commentaryCooldown = useRef<number>(0);

  // Sync state refs for game loop to avoid stale closures
  const p1Ref = useRef(p1);
  const p2Ref = useRef(p2);
  const gameStateRef = useRef(gameState);

  useEffect(() => {
    p1Ref.current = p1;
    p2Ref.current = p2;
    gameStateRef.current = gameState;
  }, [p1, p2, gameState]);

  const updateCommentary = async (evt: string) => {
    if (commentaryCooldown.current > 0) return;
    commentaryCooldown.current = 300; // Only every 5 seconds
    const msg = await getGameCommentary(evt);
    setGameState(prev => ({ ...prev, commentary: msg }));
  };

  const handleInput = useCallback(() => {
    const pen1 = p1Ref.current;
    const pen2 = p2Ref.current;

    if (pen1.isFalling || pen2.isFalling) return;

    // Player 1
    if (keys.current.has('a')) pen1.angularVel -= 0.015;
    if (keys.current.has('d')) pen1.angularVel += 0.015;
    if (keys.current.has('w') && pen1.attackCooldown === 0 && pen1.energy >= ATTACK_COST) {
      pen1.vel.x += Math.cos(pen1.angle) * ATTACK_FORCE;
      pen1.vel.y += Math.sin(pen1.angle) * ATTACK_FORCE;
      pen1.energy -= ATTACK_COST;
      pen1.attackCooldown = ATTACK_COOLDOWN;
      updateCommentary("Player 1 lunges forward!");
    }
    if (keys.current.has('s') && pen1.attackCooldown === 0 && pen1.energy >= SPECIAL_COST) {
      pen1.vel.x += Math.cos(pen1.angle) * SPECIAL_FORCE;
      pen1.vel.y += Math.sin(pen1.angle) * SPECIAL_FORCE;
      pen1.angularVel += 0.5;
      pen1.energy -= SPECIAL_COST;
      pen1.attackCooldown = ATTACK_COOLDOWN * 2;
      updateCommentary("Player 1 uses a SPINNING ATTACK!");
    }

    // Player 2 or AI
    if (gameStateRef.current.mode === GameMode.TWO_PLAYER) {
      if (keys.current.has('ArrowLeft')) pen2.angularVel -= 0.015;
      if (keys.current.has('ArrowRight')) pen2.angularVel += 0.015;
      if (keys.current.has('ArrowUp') && pen2.attackCooldown === 0 && pen2.energy >= ATTACK_COST) {
        pen2.vel.x += Math.cos(pen2.angle) * ATTACK_FORCE;
        pen2.vel.y += Math.sin(pen2.angle) * ATTACK_FORCE;
        pen2.energy -= ATTACK_COST;
        pen2.attackCooldown = ATTACK_COOLDOWN;
        updateCommentary("Player 2 attacks!");
      }
      if (keys.current.has('ArrowDown') && pen2.attackCooldown === 0 && pen2.energy >= SPECIAL_COST) {
        pen2.vel.x += Math.cos(pen2.angle) * SPECIAL_FORCE;
        pen2.vel.y += Math.sin(pen2.angle) * SPECIAL_FORCE;
        pen2.angularVel += 0.5;
        pen2.energy -= SPECIAL_COST;
        pen2.attackCooldown = ATTACK_COOLDOWN * 2;
        updateCommentary("Player 2 UNLEASHED A SPECIAL!");
      }
    } else if (gameStateRef.current.mode === GameMode.SINGLE_PLAYER) {
      // AI Logic based on difficulty
      const dx = pen1.pos.x - pen2.pos.x;
      const dy = pen1.pos.y - pen2.pos.y;
      const targetAngle = Math.atan2(dy, dx);
      const angleDiff = targetAngle - pen2.angle;
      const dist = Math.sqrt(dx * dx + dy * dy);

      let turnSpeed = 0.02;
      let specialChance = 0.01;
      let attackDist = 300;
      let attackCooldownMod = 1;

      if (gameStateRef.current.difficulty === Difficulty.EASY) {
        turnSpeed = 0.01;
        specialChance = 0.005;
        attackDist = 200;
        attackCooldownMod = 1.5;
      } else if (gameStateRef.current.difficulty === Difficulty.HARD) {
        turnSpeed = 0.04;
        specialChance = 0.05;
        attackDist = 450;
        attackCooldownMod = 0.8;
      }

      // Face player
      pen2.angularVel += Math.sin(angleDiff) * turnSpeed;

      // Attack if facing player and close enough
      if (dist < attackDist && Math.abs(Math.sin(angleDiff)) < 0.2 && pen2.attackCooldown === 0) {
        if (pen2.energy >= SPECIAL_COST && Math.random() < specialChance) {
          pen2.vel.x += Math.cos(pen2.angle) * SPECIAL_FORCE;
          pen2.vel.y += Math.sin(pen2.angle) * SPECIAL_FORCE;
          pen2.energy -= SPECIAL_COST;
          pen2.attackCooldown = (ATTACK_COOLDOWN * 2) * attackCooldownMod;
          updateCommentary("The AI is showing no mercy!");
        } else if (pen2.energy >= ATTACK_COST) {
          pen2.vel.x += Math.cos(pen2.angle) * ATTACK_FORCE;
          pen2.vel.y += Math.sin(pen2.angle) * ATTACK_FORCE;
          pen2.energy -= ATTACK_COST;
          pen2.attackCooldown = ATTACK_COOLDOWN * attackCooldownMod;
        }
      }
    }
  }, []);

  const drawPen = (ctx: CanvasRenderingContext2D, pen: PenState) => {
    const { pos, angle, width, height, color } = pen;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-width / 2 + 5, -height / 2 + 5, width, height);
    const gradient = ctx.createLinearGradient(-width / 2, 0, width / 2, 0);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.8, color);
    gradient.addColorStop(1, '#ddd');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -height / 2, width, height, [height / 2]);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(-width / 2 + 10, -height / 4, width / 4, height / 2);
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 10, -height / 2);
    ctx.lineTo(width / 2 - 10, height / 2);
    ctx.stroke();
    ctx.restore();
  };

  const drawTable = (ctx: CanvasRenderingContext2D) => {
    const canvas = ctx.canvas;
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#4e342e';
    ctx.lineWidth = 2;
    for (let i = 0; i < canvas.height; i += 20) {
      ctx.beginPath();
      ctx.moveTo(0, i + Math.random() * 10);
      ctx.lineTo(canvas.width, i + Math.random() * 10);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3e2723';
    ctx.lineWidth = TABLE_MARGIN * 2;
    ctx.strokeRect(TABLE_MARGIN, TABLE_MARGIN, canvas.width - TABLE_MARGIN * 2, canvas.height - TABLE_MARGIN * 2);
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(TABLE_MARGIN, TABLE_MARGIN, canvas.width - TABLE_MARGIN * 2, canvas.height - TABLE_MARGIN * 2);
  };

  const gameLoop = useCallback(() => {
    if (gameStateRef.current.mode === GameMode.MENU) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    handleInput();
    const nextP1 = { ...p1Ref.current };
    const nextP2 = { ...p2Ref.current };

    PhysicsEngine.updatePen(nextP1, FRICTION);
    PhysicsEngine.updatePen(nextP2, FRICTION);

    const collision = PhysicsEngine.checkCollision(nextP1, nextP2);
    if (collision && !nextP1.isFalling && !nextP2.isFalling) {
      const impact = PhysicsEngine.resolveCollision(nextP1, nextP2, collision, ELASTICITY);
      if (impact > 2) {
        nextP1.health -= impact * DAMAGE_MULTIPLIER;
        nextP2.health -= impact * DAMAGE_MULTIPLIER;
      }
    }

    PhysicsEngine.checkBoundaries(nextP1, canvas.width, canvas.height, TABLE_MARGIN);
    PhysicsEngine.checkBoundaries(nextP2, canvas.width, canvas.height, TABLE_MARGIN);

    if ((nextP1.health <= 0 || nextP1.isFalling) && gameStateRef.current.mode !== GameMode.GAME_OVER) {
       if (nextP1.pos.y > canvas.height + 200 || nextP1.health <= 0) {
         setGameState(prev => ({ ...prev, mode: GameMode.GAME_OVER, winnerId: 2 }));
       }
    }
    if ((nextP2.health <= 0 || nextP2.isFalling) && gameStateRef.current.mode !== GameMode.GAME_OVER) {
       if (nextP2.pos.y > canvas.height + 200 || nextP2.health <= 0) {
         setGameState(prev => ({ ...prev, mode: GameMode.GAME_OVER, winnerId: 1 }));
       }
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawTable(ctx);
    drawPen(ctx, nextP1);
    drawPen(ctx, nextP2);

    setP1(nextP1);
    setP2(nextP2);

    if (commentaryCooldown.current > 0) commentaryCooldown.current--;
    requestRef.current = requestAnimationFrame(gameLoop);
  }, [handleInput]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => keys.current.add(e.key);
    const handleKeyUp = (e: KeyboardEvent) => keys.current.delete(e.key);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const startGame = (mode: GameMode) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    setP1(createInitialPen(1, 250, canvas.height / 2, p1Ref.current.color));
    setP2(createInitialPen(2, canvas.width - 250, canvas.height / 2, p2Ref.current.color));
    setGameState(prev => ({ ...prev, mode, winnerId: null, commentary: "FIGHT!" }));
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    requestRef.current = requestAnimationFrame(gameLoop);
  };

  const restart = () => {
    setGameState(prev => ({ ...prev, mode: GameMode.MENU, winnerId: null, commentary: "Let's go again!" }));
  };

  const onSkinChange = (id: number, color: string) => {
    if (id === 1) setP1(prev => ({ ...prev, color }));
    else setP2(prev => ({ ...prev, color }));
  };

  const onDifficultyChange = (difficulty: Difficulty) => {
    setGameState(prev => ({ ...prev, difficulty }));
  };

  return (
    <div className="relative w-screen h-screen bg-neutral-900 overflow-hidden select-none">
      <canvas 
        ref={canvasRef} 
        className="w-full h-full block"
      />
      <GameUI 
        gameState={gameState} 
        p1={p1} 
        p2={p2} 
        onStart={startGame} 
        onRestart={restart}
        onSkinChange={onSkinChange}
        onDifficultyChange={onDifficultyChange}
      />
      {gameState.mode === GameMode.MENU && (
        <div className="absolute inset-0 pointer-events-none opacity-20">
           <div className="w-full h-full bg-[url('https://picsum.photos/1920/1080?grayscale&blur=5')] bg-cover bg-center"></div>
        </div>
      )}
    </div>
  );
};

export default App;
