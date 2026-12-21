import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Shield,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Trophy,
  Crosshair,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { FrostGame } from '@/game/engine';
import type { HudState, Lane, RunResult } from '@/game/types';

const initialHud: HudState = {
  phase: 'attract',
  defense: 100,
  score: 0,
  wave: 1,
  combo: 0,
  charge: 0,
  overdrive: 0,
  units: 36,
  leftKills: 0,
  rightKills: 0,
  muted: false,
  lane: 'left',
  best: 0,
};

export default function GamePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<FrostGame | null>(null);
  const [hud, setHud] = useState<HudState>(initialHud);
  const [result, setResult] = useState<RunResult | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new FrostGame(canvas, {
      onHud: (h) => setHud(h),
      onGameOver: (r) => setResult(r),
    });
    gameRef.current = game;
    if (import.meta.env.DEV) {
      (window as unknown as { __frost?: FrostGame }).__frost = game;
    }
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  const start = useCallback(() => {
    setResult(null);
    gameRef.current?.startRun();
  }, []);

  const setLane = useCallback((lane: Lane) => {
    gameRef.current?.setLane(lane);
  }, []);

  const togglePause = useCallback(() => {
    gameRef.current?.togglePause();
  }, []);

  const toggleMute = useCallback(() => {
    gameRef.current?.toggleMute();
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;
      const k = ev.key.toLowerCase();
      if (k === 'a' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        setLane('left');
      } else if (k === 's' || k === 'w' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        setLane('center');
      } else if (k === 'd' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        setLane('right');
      } else if (k === 'p' || k === 'escape') {
        ev.preventDefault();
        g.togglePause();
      } else if (k === 'm') {
        g.toggleMute();
      } else if (k === 'enter' || k === ' ') {
        ev.preventDefault();
        if (g.phase === 'attract' || g.phase === 'gameover') start();
        else if (g.phase === 'paused') g.togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [start, setLane]);

  const isPlaying = hud.phase === 'playing';
  const lowDef = hud.defense <= 30;

  return (
    <div className="fl-page">
      <aside className="fl-rail fl-rail-left">
        <div className="fl-rail-kicker">
          <span className="fl-rail-dot" />
          SNOWFIELD DEFENSE
        </div>
        <h1 className="fl-rail-title">
          冰原防线
          <span>×99</span>
        </h1>
        <div className="fl-rail-en">FROSTLINE 99</div>
        <p className="fl-rail-desc">
          红色尸潮正沿雪原公路压来。拖拽蓝色坦克切换三条车道：左路拉出 +1 增援，中路集火放大伤害，右路蓄能空投 ×99，
          顶住一波又一波进攻，击退白毛巨汉。
        </p>
        <div className="fl-rail-keys">
          <div>
            <kbd>A</kbd>
            <span>
              <b>左路 · +1 增援</b>
              <i>每 0.3s 补充 1 名蓝色士兵并叠加连击，连击满 99 触发过载</i>
            </span>
          </div>
          <div>
            <kbd>S</kbd>
            <span>
              <b>中路 · 集火</b>
              <i>全队伤害 ×1.35，炮台与机枪优先覆盖正面</i>
            </span>
          </div>
          <div>
            <kbd>D</kbd>
            <span>
              <b>右路 · ×99 空投</b>
              <i>蓄能 2.15s 空投 99 名增援，满员时溢出转化为防线与得分</i>
            </span>
          </div>
        </div>
        <div className="fl-rail-foot">全程序化 Canvas 2D 渲染 · WebAudio 实时合成音效</div>
      </aside>

      <main className="fl-stage-wrap">
        <div
          className={`stage fl-stage ${isPlaying ? '' : 'is-idle'} ${hud.phase === 'gameover' ? 'is-over' : ''} ${
            hud.phase === 'attract' ? 'is-attract' : ''
          }`}
        >
          <canvas ref={canvasRef} className="fl-canvas" aria-label="冰原防线游戏画面" />

          <div className="fl-hud">
            <div className={`fl-chip fl-chip-def ${lowDef ? 'is-low' : ''}`}>
              <Shield size={16} />
              <div className="fl-def-body">
                <div className="fl-def-top">
                  <span>防线耐久</span>
                  <b>{hud.defense}</b>
                </div>
                <div className="fl-def-bar">
                  <i style={{ width: `${Math.max(0, Math.min(100, hud.defense))}%` }} />
                </div>
              </div>
            </div>
            <div className="fl-chip fl-chip-wave">
              第 <b>{hud.wave}</b> 波
            </div>
            <div className="fl-chip fl-chip-score">
              <Trophy size={14} />
              <b>{hud.score}</b>
            </div>
            <div className="fl-hud-btns">
              <button type="button" className="fl-icon-btn" onClick={toggleMute} aria-label={hud.muted ? '开启声音' : '静音'}>
                {hud.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
              <button
                type="button"
                className="fl-icon-btn"
                onClick={togglePause}
                aria-label={hud.phase === 'paused' ? '继续' : '暂停'}
                disabled={hud.phase === 'attract' || hud.phase === 'gameover'}
              >
                {hud.phase === 'paused' ? <Play size={17} /> : <Pause size={17} />}
              </button>
            </div>
          </div>

          <div className="fl-subhud">
            {hud.combo >= 3 && hud.phase === 'playing' && (
              <div className="fl-mini fl-mini-combo">
                连击 <b>{Math.floor(hud.combo)}</b>
                <small>/99</small>
              </div>
            )}
            {hud.overdrive > 0 && (
              <div className="fl-mini fl-mini-od">
                ×99 过载 <b>{hud.overdrive.toFixed(1)}s</b>
              </div>
            )}
          </div>

          <div className={`fl-lanes ${hud.phase === 'playing' || hud.phase === 'paused' ? '' : 'is-dim'}`}>
            <button
              type="button"
              className={`fl-lane fl-lane-left ${hud.lane === 'left' ? 'is-active' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                setLane('left');
              }}
            >
              <span className="fl-lane-key">A</span>
              <span className="fl-lane-icon">
                <ChevronLeft size={15} />
              </span>
              <span className="fl-lane-text">
                <b>+1 增援</b>
                <small>连击 {Math.floor(hud.combo)}</small>
              </span>
            </button>
            <button
              type="button"
              className={`fl-lane fl-lane-center ${hud.lane === 'center' ? 'is-active' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                setLane('center');
              }}
            >
              <span className="fl-lane-key">S</span>
              <span className="fl-lane-icon">
                <Crosshair size={15} />
              </span>
              <span className="fl-lane-text">
                <b>集火</b>
                <small>伤害 ×1.35</small>
              </span>
            </button>
            <button
              type="button"
              className={`fl-lane fl-lane-right ${hud.lane === 'right' ? 'is-active' : ''} ${hud.charge >= 1 ? 'is-ready' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                setLane('right');
              }}
            >
              <span className="fl-lane-key">D</span>
              <span className="fl-lane-icon">
                <ChevronRight size={15} />
              </span>
              <span className="fl-lane-text">
                <b>+99 空投</b>
                <small>{hud.charge >= 1 ? '就绪' : `${Math.floor(hud.charge * 100)}%`}</small>
              </span>
              <i className="fl-charge">
                <b style={{ width: `${Math.min(100, hud.charge * 100)}%` }} />
              </i>
            </button>
          </div>

          {hud.phase === 'attract' && (
            <div className="fl-overlay fl-overlay-attract">
              <div className="fl-attract-card">
                <div className="fl-kicker">SNOWFIELD DEFENSE</div>
                <h2 className="fl-attract-title">
                  冰原防线 <span>×99</span>
                </h2>
                <div className="fl-attract-en">FROSTLINE 99</div>
                <p className="fl-attract-desc">
                  红色尸潮压境 · 蓝色方阵死守
                  <br />
                  拖拽坦克切换三条车道
                </p>
                <button type="button" className="fl-cta" onClick={start}>
                  开始防守
                </button>
                <div className="fl-attract-hint">
                  <span>
                    <kbd>A</kbd> +1
                  </span>
                  <span>
                    <kbd>S</kbd> 集火
                  </span>
                  <span>
                    <kbd>D</kbd> +99
                  </span>
                </div>
                {hud.best > 0 && <div className="fl-attract-best">最高分 {hud.best}</div>}
              </div>
            </div>
          )}

          {hud.phase === 'paused' && (
            <div className="fl-overlay fl-overlay-center">
              <div className="fl-modal">
                <div className="fl-kicker">PAUSED</div>
                <h2>防线待命</h2>
                <p>按 P 或 Esc 继续，随时拖拽坦克重新部署。</p>
                <div className="fl-modal-btns">
                  <button type="button" className="fl-cta" onClick={togglePause}>
                    继续防守
                  </button>
                  <button type="button" className="fl-ghost" onClick={start}>
                    <RotateCcw size={14} /> 重新开始
                  </button>
                </div>
              </div>
            </div>
          )}

          {hud.phase === 'gameover' && result && (
            <div className="fl-overlay fl-overlay-over">
              <div className="fl-fail-title">战斗失败</div>
              <div className="fl-over-card">
                <div className="fl-over-kicker">防线被巨汉突破</div>
                <div className="fl-over-stats">
                  <div>
                    <span>得分</span>
                    <b>{result.score}</b>
                  </div>
                  <div>
                    <span>坚持波次</span>
                    <b>{result.wave}</b>
                  </div>
                  <div>
                    <span>最高分</span>
                    <b>{result.best}</b>
                  </div>
                </div>
                {result.isNewBest && <div className="fl-newbest">新纪录！</div>}
                <button type="button" className="fl-cta fl-cta-danger" onClick={start}>
                  重新部署
                </button>
                <div className="fl-over-hint">Enter / 空格 快速重开</div>
              </div>
            </div>
          )}
        </div>
      </main>

      <aside className="fl-rail fl-rail-right">
        <div className="fl-stat-card">
          <div className="fl-stat-card-title">战场实况</div>
          <div className="fl-stat-row">
            <span>当前波次</span>
            <b>{hud.wave}</b>
          </div>
          <div className="fl-stat-row">
            <span>蓝色方阵</span>
            <b>{hud.units}</b>
          </div>
          <div className="fl-stat-row">
            <span>连击</span>
            <b>{Math.floor(hud.combo)}</b>
          </div>
          <div className="fl-stat-row">
            <span>×99 蓄能</span>
            <b>{Math.floor(hud.charge * 100)}%</b>
          </div>
          <div className="fl-stat-row">
            <span>最高分</span>
            <b>{hud.best}</b>
          </div>
        </div>
        <div className="fl-tip-card">
          <div className="fl-tip-title">作战提示</div>
          <ul>
            <li>左路连击不断，增援会像滚雪球一样变厚。</li>
            <li>巨汉每一拳都会砸穿一段防线，及时空投 +99 补墙。</li>
            <li>蓝墙被压过紫色 ×99 条，任务立刻失败。</li>
            <li>P / Esc 暂停，M 静音。</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
