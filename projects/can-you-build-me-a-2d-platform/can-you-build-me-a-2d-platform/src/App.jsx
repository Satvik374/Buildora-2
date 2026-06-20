import { useRef, useEffect, useState, useCallback } from 'react';
import { Game } from './game/engine';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './game/constants';
import './App.css';

function App() {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const [gameState, setGameState] = useState('menu');
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [lives, setLives] = useState(3);
  const [levelInfo, setLevelInfo] = useState({ name: '', hint: '', totalCoins: 0, levelIndex: 0, totalLevels: 0 });
  const [showHint, setShowHint] = useState(true);

  useEffect(() => {
    const game = new Game(canvasRef.current, {
      onStateChange: (s) => setGameState(s),
      onScoreChange: (s, c) => { setScore(s); setCoins(c); },
      onLivesChange: (l) => setLives(l),
      onLevelLoad: (info) => { setLevelInfo(info); setCoins(0); setShowHint(true); },
    });
    gameRef.current = game;
    game.start();

    return () => {
      game.stop();
      game.unbindInput();
    };
  }, []);

  // Auto-hide hint after 5 seconds
  useEffect(() => {
    if (showHint && gameState === 'playing') {
      const timer = setTimeout(() => setShowHint(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showHint, gameState]);

  const handleStart = useCallback(() => {
    gameRef.current?.startGame();
    setScore(0);
    setLives(3);
  }, []);

  const handleNextLevel = useCallback(() => {
    gameRef.current?.nextLevel();
  }, []);

  const handleRestart = useCallback(() => {
    gameRef.current?.startGame();
    setScore(0);
    setLives(3);
  }, []);

  const handleResume = useCallback(() => {
    gameRef.current?.resume();
  }, []);

  return (
    <div className="game-shell">
      <div className="game-frame">
        {/* HUD */}
        {gameState === 'playing' && (
          <div className="hud">
            <div className="hud-left">
              <div className="hud-item hud-score">
                <span className="hud-label">SCORE</span>
                <span className="hud-value">{String(score).padStart(5, '0')}</span>
              </div>
              <div className="hud-item hud-coins">
                <span className="coin-icon">🪙</span>
                <span className="hud-value">{coins}</span>
                <span className="hud-sub">/ {levelInfo.totalCoins}</span>
              </div>
            </div>
            <div className="hud-center">
              <span className="hud-level">{levelInfo.name}</span>
            </div>
            <div className="hud-right">
              <div className="hud-item hud-lives">
                {Array.from({ length: 3 }).map((_, i) => (
                  <span key={i} className={`heart ${i < lives ? 'active' : ''}`}>❤</span>
                ))}
              </div>
              <div className="hud-level-badge">
                {levelInfo.levelIndex + 1}/{levelInfo.totalLevels}
              </div>
              <button className="pause-btn" onClick={() => gameRef.current?.pause()}>❚❚</button>
            </div>
          </div>
        )}

        {/* Hint banner */}
        {gameState === 'playing' && showHint && levelInfo.hint && (
          <div className="hint-banner" onClick={() => setShowHint(false)}>
            <span className="hint-text">{levelInfo.hint}</span>
            <span className="hint-close">✕</span>
          </div>
        )}

        {/* Canvas */}
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="game-canvas"
        />

        {/* ---- Menu overlay ---- */}
        {gameState === 'menu' && (
          <div className="overlay menu-overlay">
            <div className="menu-content">
              <h1 className="game-title">
                <span className="title-accent">PIXEL</span>
                <span className="title-main">QUEST</span>
              </h1>
              <p className="game-subtitle">A 2D Platform Adventure</p>
              <div className="menu-controls">
                <div className="control-row"><kbd>← →</kbd> / <kbd>A D</kbd> <span>Move</span></div>
                <div className="control-row"><kbd>Space</kbd> / <kbd>↑</kbd> / <kbd>W</kbd> <span>Jump (double-tap for double jump!)</span></div>
                <div className="control-row"><kbd>Esc</kbd> <span>Pause</span></div>
              </div>
              <div className="menu-features">
                <span className="feature-pill">🪙 Collect Coins</span>
                <span className="feature-pill">👹 Stomp Enemies</span>
                <span className="feature-pill">🚩 Reach the Flag</span>
                <span className="feature-pill">💀 Avoid Spikes</span>
              </div>
              <button className="btn-primary btn-start" onClick={handleStart}>
                START ADVENTURE
              </button>
            </div>
          </div>
        )}

        {/* ---- Pause overlay ---- */}
        {gameState === 'paused' && (
          <div className="overlay">
            <div className="overlay-card">
              <h2>Paused</h2>
              <div className="overlay-actions">
                <button className="btn-primary" onClick={handleResume}>Resume</button>
                <button className="btn-secondary" onClick={handleRestart}>Restart Game</button>
              </div>
            </div>
          </div>
        )}

        {/* ---- Level complete overlay ---- */}
        {gameState === 'levelcomplete' && (
          <div className="overlay">
            <div className="overlay-card level-complete-card">
              <div className="complete-stars">⭐⭐⭐</div>
              <h2>Level Complete!</h2>
              <div className="complete-stats">
                <div className="stat-row"><span>Coins</span><span>{coins} / {levelInfo.totalCoins}</span></div>
                <div className="stat-row"><span>Score</span><span>{score}</span></div>
                <div className="stat-row"><span>Lives</span><span>{lives} ❤</span></div>
              </div>
              <button className="btn-primary" onClick={handleNextLevel}>
                {levelInfo.levelIndex + 1 < levelInfo.totalLevels ? 'Next Level →' : 'Finish!'}
              </button>
            </div>
          </div>
        )}

        {/* ---- Game over overlay ---- */}
        {gameState === 'gameover' && (
          <div className="overlay">
            <div className="overlay-card gameover-card">
              <h2>Game Over</h2>
              <div className="complete-stats">
                <div className="stat-row"><span>Final Score</span><span>{score}</span></div>
                <div className="stat-row"><span>Level Reached</span><span>{levelInfo.levelIndex + 1}</span></div>
              </div>
              <button className="btn-primary" onClick={handleRestart}>Try Again</button>
            </div>
          </div>
        )}

        {/* ---- Game complete overlay ---- */}
        {gameState === 'gamecomplete' && (
          <div className="overlay">
            <div className="overlay-card victory-card">
              <div className="victory-crown">👑</div>
              <h2>Victory!</h2>
              <p className="victory-text">You completed all levels!</p>
              <div className="complete-stats">
                <div className="stat-row"><span>Final Score</span><span>{score}</span></div>
                <div className="stat-row"><span>Lives Remaining</span><span>{lives} ❤</span></div>
              </div>
              <button className="btn-primary" onClick={handleRestart}>Play Again</button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile controls */}
      {gameState === 'playing' && (
        <div className="mobile-controls">
          <div className="touch-left">
            <button
              className="touch-btn touch-left-btn"
              onTouchStart={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft' })); }}
              onTouchEnd={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft' })); }}
              onMouseDown={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft' })); }}
              onMouseUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowLeft' })); }}
            >←</button>
            <button
              className="touch-btn touch-right-btn"
              onTouchStart={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' })); }}
              onTouchEnd={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight' })); }}
              onMouseDown={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight' })); }}
              onMouseUp={() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight' })); }}
            >→</button>
          </div>
          <div className="touch-right">
            <button
              className="touch-btn touch-jump-btn"
              onTouchStart={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); }}
              onMouseDown={(e) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); }}
            >⤴</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
