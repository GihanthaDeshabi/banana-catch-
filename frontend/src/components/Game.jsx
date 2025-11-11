import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import BananaMath from './BananaMath';
import { scoresAPI } from '../services/api';

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
const BASKET_WIDTH = 80;
const BASKET_HEIGHT = 60;
const ITEM_SIZE = 40;
const INITIAL_FALL_SPEED = 2;
const BASKET_SPEED = 8;
const INITIAL_SPAWN_RATE = 2000;
const SPEED_INCREASE_INTERVAL = 20000; // 20 seconds

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '20px',
    position: 'relative',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    maxWidth: `${GAME_WIDTH}px`,
    marginBottom: '20px',
    background: 'rgba(255, 255, 255, 0.95)',
    padding: '15px 25px',
    borderRadius: '15px',
    boxShadow: '0 4px 15px rgba(0, 0, 0, 0.2)',
  },
  statsContainer: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap',
  },
  stat: {
    textAlign: 'center',
  },
  statLabel: {
    fontSize: '12px',
    color: '#95A5A6',
    textTransform: 'uppercase',
    letterSpacing: '1px',
  },
  statValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#2C3E50',
  },
  lives: {
    fontSize: '28px',
  },
  pauseButton: {
    background: '#FFD93D',
    border: 'none',
    padding: '10px 20px',
    borderRadius: '10px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
  },
  gameCanvas: {
    border: '5px solid white',
    borderRadius: '20px',
    boxShadow: '0 10px 40px rgba(0, 0, 0, 0.3)',
    background: 'linear-gradient(180deg, #87CEEB 0%, #E0F6FF 100%)',
    position: 'relative',
    cursor: 'none',
  },
  pauseOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: '15px',
    zIndex: 100,
  },
  pauseTitle: {
    fontSize: '48px',
    color: 'white',
    marginBottom: '20px',
  },
  pauseButton2: {
    background: '#6BCB77',
    color: 'white',
    border: 'none',
    padding: '15px 40px',
    borderRadius: '25px',
    fontSize: '18px',
    fontWeight: 'bold',
    cursor: 'pointer',
    marginBottom: '10px',
  },
  quitButton: {
    background: '#FF6B6B',
    color: 'white',
    border: 'none',
    padding: '15px 40px',
    borderRadius: '25px',
    fontSize: '18px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  gameOverOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.9)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  gameOverModal: {
    background: 'white',
    borderRadius: '25px',
    padding: '40px',
    textAlign: 'center',
    maxWidth: '500px',
    width: '90%',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
  },
  gameOverTitle: {
    fontSize: '48px',
    marginBottom: '20px',
  },
  finalScore: {
    fontSize: '36px',
    fontWeight: 'bold',
    color: '#FFD93D',
    marginBottom: '30px',
  },
  gameOverStats: {
    background: '#F8F9FA',
    padding: '20px',
    borderRadius: '15px',
    marginBottom: '30px',
  },
  gameOverStat: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '10px',
    fontSize: '16px',
  },
  buttonsContainer: {
    display: 'flex',
    gap: '15px',
  },
  button: {
    flex: 1,
    padding: '15px',
    border: 'none',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
  },
  playAgainButton: {
    background: '#6BCB77',
    color: 'white',
  },
  leaderboardButton: {
    background: '#FFD93D',
    color: '#2C3E50',
  },
};

function Game({ user }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [bananasCollected, setBananasCollected] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [showMath, setShowMath] = useState(false);
  const [gameTime, setGameTime] = useState(0);
  
  const gameStateRef = useRef({
    basketX: GAME_WIDTH / 2 - BASKET_WIDTH / 2,
    fallingItems: [],
    keys: {},
    fallSpeed: INITIAL_FALL_SPEED,
    spawnRate: INITIAL_SPAWN_RATE,
    lastSpawn: 0,
    animationId: null,
    startTime: Date.now(),
  });

  // Item types
  const ITEM_TYPES = {
    BANANA: { emoji: '🍌', points: 10, isBad: false },
    BOMB: { emoji: '💣', points: 0, isBad: true },
    ROCK: { emoji: '🪨', points: 0, isBad: true },
  };

  // Spawn a new falling item
  const spawnItem = useCallback(() => {
    const types = Object.keys(ITEM_TYPES);
    // 70% bananas, 15% bombs, 15% rocks
    const random = Math.random();
    let type;
    if (random < 0.7) {
      type = 'BANANA';
    } else if (random < 0.85) {
      type = 'BOMB';
    } else {
      type = 'ROCK';
    }

    const newItem = {
      id: Date.now() + Math.random(),
      type,
      x: Math.random() * (GAME_WIDTH - ITEM_SIZE),
      y: -ITEM_SIZE,
      speed: gameStateRef.current.fallSpeed + (Math.random() * 2 - 1),
    };

    gameStateRef.current.fallingItems.push(newItem);
  }, []);

  // Check collision
  const checkCollision = useCallback((item) => {
    const basketX = gameStateRef.current.basketX;
    const basketY = GAME_HEIGHT - BASKET_HEIGHT - 10;

    return (
      item.x < basketX + BASKET_WIDTH &&
      item.x + ITEM_SIZE > basketX &&
      item.y < basketY + BASKET_HEIGHT &&
      item.y + ITEM_SIZE > basketY
    );
  }, []);

  // Handle item caught
  const handleItemCaught = useCallback((item) => {
    const itemType = ITEM_TYPES[item.type];

    if (itemType.isBad) {
      // Hit a bomb or rock
      setShowMath(true);
      setIsPaused(true);
    } else {
      // Caught a banana
      setScore(prev => prev + itemType.points + (level * 2));
      setBananasCollected(prev => prev + 1);
    }
  }, [level]);

  // Game loop
  const gameLoop = useCallback(() => {
    if (isPaused || gameOver) return;

    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw sky gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(1, '#E0F6FF');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw ground
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(0, GAME_HEIGHT - 20, GAME_WIDTH, 20);
    ctx.fillStyle = '#228B22';
    ctx.fillRect(0, GAME_HEIGHT - 25, GAME_WIDTH, 5);

    // Update basket position
    if (gameStateRef.current.keys['ArrowLeft'] || gameStateRef.current.keys['a']) {
      gameStateRef.current.basketX = Math.max(0, gameStateRef.current.basketX - BASKET_SPEED);
    }
    if (gameStateRef.current.keys['ArrowRight'] || gameStateRef.current.keys['d']) {
      gameStateRef.current.basketX = Math.min(
        GAME_WIDTH - BASKET_WIDTH,
        gameStateRef.current.basketX + BASKET_SPEED
      );
    }

    // Draw basket
    ctx.font = `${BASKET_HEIGHT}px Arial`;
    ctx.fillText('🧺', gameStateRef.current.basketX, GAME_HEIGHT - 10);

    // Spawn items
    const now = Date.now();
    if (now - gameStateRef.current.lastSpawn > gameStateRef.current.spawnRate) {
      spawnItem();
      gameStateRef.current.lastSpawn = now;
    }

    // Update and draw falling items
    gameStateRef.current.fallingItems = gameStateRef.current.fallingItems.filter(item => {
      item.y += item.speed;

      // Check collision
      if (checkCollision(item)) {
        handleItemCaught(item);
        return false;
      }

      // Remove if off screen
      if (item.y > GAME_HEIGHT) {
        return false;
      }

      // Draw item
      ctx.font = `${ITEM_SIZE}px Arial`;
      ctx.fillText(ITEM_TYPES[item.type].emoji, item.x, item.y + ITEM_SIZE);

      return true;
    });

    gameStateRef.current.animationId = requestAnimationFrame(gameLoop);
  }, [isPaused, gameOver, spawnItem, checkCollision, handleItemCaught]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) {
        e.preventDefault();
        gameStateRef.current.keys[e.key] = true;
      }
      if (e.key === 'p' || e.key === 'P') {
        setIsPaused(prev => !prev);
      }
    };

    const handleKeyUp = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) {
        gameStateRef.current.keys[e.key] = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Start game loop
  useEffect(() => {
    if (!isPaused && !gameOver) {
      gameStateRef.current.animationId = requestAnimationFrame(gameLoop);
    }

    return () => {
      if (gameStateRef.current.animationId) {
        cancelAnimationFrame(gameStateRef.current.animationId);
      }
    };
  }, [isPaused, gameOver, gameLoop]);

  // Increase difficulty over time
  useEffect(() => {
    if (gameOver || isPaused) return;

    const interval = setInterval(() => {
      setLevel(prev => prev + 1);
      gameStateRef.current.fallSpeed += 0.5;
      gameStateRef.current.spawnRate = Math.max(800, gameStateRef.current.spawnRate - 100);
    }, SPEED_INCREASE_INTERVAL);

    return () => clearInterval(interval);
  }, [gameOver, isPaused]);

  // Game timer
  useEffect(() => {
    if (gameOver || isPaused) return;

    const interval = setInterval(() => {
      setGameTime(Math.floor((Date.now() - gameStateRef.current.startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [gameOver, isPaused]);

  // Check game over
  useEffect(() => {
    if (lives <= 0) {
      setGameOver(true);
      submitScore();
    }
  }, [lives]);

  const submitScore = async () => {
    try {
      await scoresAPI.submitScore({
        score,
        bananasCollected,
        livesUsed: 3 - lives,
        gameLevel: level,
        gameDuration: gameTime,
      });
    } catch (error) {
      console.error('Error submitting score:', error);
    }
  };

  const handleMathSuccess = () => {
    setShowMath(false);
    setIsPaused(false);
    setLives(prev => Math.min(prev + 1, 5)); // Max 5 lives
  };

  const handleMathFailure = () => {
    setShowMath(false);
    setIsPaused(false);
    setLives(prev => prev - 1);
  };

  const handleMathSkip = () => {
    setShowMath(false);
    setGameOver(true);
    submitScore();
  };

  const handlePlayAgain = () => {
    // Reset game state
    setScore(0);
    setLives(3);
    setLevel(1);
    setBananasCollected(0);
    setGameTime(0);
    setGameOver(false);
    setIsPaused(false);
    gameStateRef.current = {
      basketX: GAME_WIDTH / 2 - BASKET_WIDTH / 2,
      fallingItems: [],
      keys: {},
      fallSpeed: INITIAL_FALL_SPEED,
      spawnRate: INITIAL_SPAWN_RATE,
      lastSpawn: 0,
      animationId: null,
      startTime: Date.now(),
    };
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={styles.statsContainer}>
          <div style={styles.stat}>
            <div style={styles.statLabel}>Score</div>
            <div style={styles.statValue}>{score}</div>
          </div>
          <div style={styles.stat}>
            <div style={styles.statLabel}>Level</div>
            <div style={styles.statValue}>{level}</div>
          </div>
          <div style={styles.stat}>
            <div style={styles.statLabel}>Bananas</div>
            <div style={styles.statValue}>🍌 {bananasCollected}</div>
          </div>
          <div style={styles.stat}>
            <div style={styles.statLabel}>Time</div>
            <div style={styles.statValue}>{formatTime(gameTime)}</div>
          </div>
          <div style={styles.stat}>
            <div style={styles.statLabel}>Lives</div>
            <div style={styles.lives}>
              {'❤️'.repeat(lives)}
            </div>
          </div>
        </div>
        <button
          style={styles.pauseButton}
          onClick={() => setIsPaused(!isPaused)}
        >
          {isPaused ? '▶️ Resume' : '⏸️ Pause'}
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={GAME_WIDTH}
        height={GAME_HEIGHT}
        style={styles.gameCanvas}
      />

      {isPaused && !showMath && (
        <div style={styles.pauseOverlay}>
          <div style={styles.pauseTitle}>⏸️ PAUSED</div>
          <button
            style={styles.pauseButton2}
            onClick={() => setIsPaused(false)}
            onMouseEnter={(e) => e.target.style.transform = 'scale(1.05)'}
            onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
          >
            Resume Game
          </button>
          <button
            style={styles.quitButton}
            onClick={() => navigate('/')}
            onMouseEnter={(e) => e.target.style.transform = 'scale(1.05)'}
            onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
          >
            Quit to Menu
          </button>
        </div>
      )}

      {showMath && (
        <BananaMath
          onSuccess={handleMathSuccess}
          onFailure={handleMathFailure}
          onSkip={handleMathSkip}
        />
      )}

      {gameOver && (
        <div style={styles.gameOverOverlay}>
          <div style={styles.gameOverModal}>
            <div style={styles.gameOverTitle}>
              {score > (user.highestScore || 0) ? '🎉 NEW HIGH SCORE! 🎉' : '💔 Game Over'}
            </div>
            <div style={styles.finalScore}>
              Final Score: {score}
            </div>
            <div style={styles.gameOverStats}>
              <div style={styles.gameOverStat}>
                <span>🍌 Bananas Collected:</span>
                <strong>{bananasCollected}</strong>
              </div>
              <div style={styles.gameOverStat}>
                <span>📊 Level Reached:</span>
                <strong>{level}</strong>
              </div>
              <div style={styles.gameOverStat}>
                <span>⏱️ Time Played:</span>
                <strong>{formatTime(gameTime)}</strong>
              </div>
              <div style={styles.gameOverStat}>
                <span>🏆 Your Best:</span>
                <strong>{Math.max(score, user.highestScore || 0)}</strong>
              </div>
            </div>
            <div style={styles.buttonsContainer}>
              <button
                style={{
                  ...styles.button,
                  ...styles.playAgainButton,
                }}
                onClick={handlePlayAgain}
                onMouseEnter={(e) => e.target.style.transform = 'translateY(-2px)'}
                onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
              >
                🎮 Play Again
              </button>
              <button
                style={{
                  ...styles.button,
                  ...styles.leaderboardButton,
                }}
                onClick={() => navigate('/leaderboard')}
                onMouseEnter={(e) => e.target.style.transform = 'translateY(-2px)'}
                onMouseLeave={(e) => e.target.style.transform = 'translateY(0)'}
              >
                🏆 Leaderboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Game;