import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crosshair,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Snowflake,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FrostlineGame } from '@/game/engine';
import type { HudState, LaneZone } from '@/game/types';
import { INITIAL_HUD } from '@/game/types';

const nf = new Intl.NumberFormat('zh-CN');

function formatTime(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

interface LaneBarProps {
  hud: HudState;
  onPick: (zone: LaneZone) => void;
}

const LANES: Array<{
  id: LaneZone;
  key: string;
  glyph: string;
  title: string;
  baseSub: string;
}> = [
  { id: 'left', key: 'A', glyph: '+1', title: '增援', baseSub: '连击 · 持续补充' },
  { id: 'center', key: 'S', glyph: '◎', title: '集火', baseSub: '全军伤害 +35%' },
  { id: 'right', key: 'D', glyph: '+99', title: '增援', baseSub: '蓄能空投' },
];

function LaneBar({ hud, onPick }: LaneBarProps) {
  const chargePct = Math.round(hud.rightCharge * 100);
  return (
    <div className="lane-bar" role="group" aria-label="增援通道选择">
      {LANES.map((lane) => {
        const active = hud.zone === lane.id;
        let sub = lane.baseSub;
        if (lane.id === 'left') sub = hud.combo >= 99 ? '连击已满 · 保持过载' : '连击 · 持续补充';
        if (lane.id === 'right') sub = hud.rightCharge >= 0.999 ? '空投就绪' : `蓄能 ${chargePct}%`;
        return (
          <button
            key={lane.id}
            type="button"
            className={`lane-btn lane-${lane.id} ${active ? 'is-active' : ''} ${lane.id === 'right' && hud.rightCharge >= 0.999 ? 'is-ready' : ''}`}
            aria-pressed={active}
            aria-label={`切换到${lane.id === 'left' ? '左路 +1 增援' : lane.id === 'right' ? '右路 +99 增援' : '中路集火'}`}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onPick(lane.id)}
          >
            <span className="lane-key">{lane.key}</span>
            <span className="lane-main">
              <span className="lane-glyph">{lane.id === 'center' ? <Crosshair size={15} strokeWidth={2.6} /> : lane.glyph}</span>
              <span className="lane-title">{lane.title}</span>
            </span>
            <span className="lane-sub">{sub}</span>
            {lane.id === 'right' && (
              <span className="lane-charge" aria-hidden="true">
                <i style={{ width: `${Math.max(3, chargePct)}%` }} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default function GamePage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FrostlineGame | null>(null);
  const [hud, setHud] = useState<HudState>({ ...INITIAL_HUD, best: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new FrostlineGame(canvas, { onHud: setHud });
    engineRef.current = game;
    game.start();
    if (import.meta.env.DEV) {
      (window as unknown as { __frostline?: FrostlineGame }).__frostline = game;
    }
    return () => {
      engineRef.current = null;
      game.destroy();
    };
  }, []);

  const start = () => engineRef.current?.startRun();
  const pause = () => engineRef.current?.togglePause();
  const resume = () => engineRef.current?.resume();
  const restart = () => engineRef.current?.restart();
  const home = () => engineRef.current?.toAttract();
  const pickLane = (zone: LaneZone) => engineRef.current?.setZone(zone);
  const toggleMute = () => engineRef.current?.toggleMute();

  const phase = hud.phase;
  const showHud = phase === 'playing' || phase === 'paused';
  const hasBest = hud.best > 0;
  const hpPct = Math.max(0, Math.min(100, (hud.baseHp / hud.maxBaseHp) * 100));
  const over = hud.gameOver;
  const stop = (e: React.PointerEvent) => e.preventDefault();

  return (
    <main className="game-page">
      <aside className="rail rail-left" aria-hidden="true">
        <div className="rail-top">
          <span className="brand-mark">
            <Snowflake size={16} strokeWidth={2.4} />
          </span>
          <span>FROSTLINE 99</span>
        </div>

        <div className="rail-title">
          <span className="rail-kicker">雪原防守行动 · 01</span>
          <h2>
            冰原
            <br />
            防线<span>×99</span>
          </h2>
          <p>左右增援，火力全开。守住雪原大桥的最后一道防线。</p>
        </div>

        <div className="rail-legend">
          <div className="legend-item">
            <i className="swatch swatch-blue">+1</i>
            <div>
              <b>蓝色增援门</b>
              <span>持续补充单兵，稳步叠加连击</span>
            </div>
          </div>
          <div className="legend-item">
            <i className="swatch swatch-yellow">+99</i>
            <div>
              <b>金色空投门</b>
              <span>蓄能后一次投送 99 名增援</span>
            </div>
          </div>
          <div className="legend-item">
            <i className="swatch swatch-purple">×99</i>
            <div>
              <b>过载倍率</b>
              <span>连击冲顶，触发全军火力过载</span>
            </div>
          </div>
        </div>

        <div className="rail-foot">雪原大桥 · 防线 01</div>
      </aside>

      <section className={`stage stage-${phase}`} aria-label="冰原防线 99 游戏">
        <canvas ref={canvasRef} className="game-canvas" aria-label="冰原防线 99 实时战场画面" />

        {/* ---------------- attract / start screen ---------------- */}
        {phase === 'attract' && (
          <>
            <button
              type="button"
              className="icon-btn stage-audio"
              aria-label={hud.muted ? '开启声音' : '关闭声音'}
              onPointerDown={stop}
              onClick={toggleMute}
            >
              {hud.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <div className="start-overlay">
              <div className="start-content">
                <div className="eyebrow">
                  <span className="eyebrow-line" />
                  雪原防线 · 增援突围
                </div>
                <div className="title-block">
                  <h1 className="game-title">
                    冰原防线<span className="title-stamp">×99</span>
                  </h1>
                  <div className="title-en">FROSTLINE 99</div>
                </div>
                <p className="tagline">左右增援，火力全开。守住雪原最后一道防线。</p>
                <button type="button" className="cta" aria-label="开始防守" onPointerDown={stop} onClick={start}>
                  <span className="cta-sheen" aria-hidden="true" />
                  <Play size={19} fill="currentColor" strokeWidth={0} />
                  <span>开始防守</span>
                  <span className="cta-key">ENTER</span>
                </button>
                <div className="start-meta">
                  <span className="meta-hint">
                    <MoveHorizontal size={14} />
                    拖动坦克 · A / S / D 切换通道
                  </span>
                  {hasBest && (
                    <span className="best-chip">
                      <Trophy size={13} />
                      最高纪录 <b>{nf.format(hud.best)}</b>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ---------------- in-run HUD ---------------- */}
        {showHud && (
          <div className="hud-layer">
            <div className="hud-top">
              <div className="hud-row hud-row-top">
                <div className="hud-brand">
                  <Snowflake size={13} strokeWidth={2.6} />
                  FROSTLINE <b>99</b>
                </div>
                <div className="wave-chip">
                  第 <b>{hud.wave}</b> 波
                </div>
                <div className="hud-spacer" />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={hud.muted ? '开启声音' : '关闭声音'}
                  onPointerDown={stop}
                  onClick={toggleMute}
                >
                  {hud.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
                <button type="button" className="icon-btn" aria-label="暂停游戏" onPointerDown={stop} onClick={pause}>
                  <Pause size={17} />
                </button>
              </div>

              <div className="hud-row hud-row-status">
                <div className={`base-panel ${hud.baseHp <= 30 ? 'is-danger' : ''}`}>
                  <Shield size={17} strokeWidth={2.4} />
                  <div className="base-meta">
                    <div className="base-label">
                      <span>防线耐久</span>
                      <small>{hud.overdrive ? '火力过载' : '稳定防守'}</small>
                    </div>
                    <div className="base-bar" aria-hidden="true">
                      <i style={{ width: `${hpPct}%` }} />
                    </div>
                  </div>
                  <span className="base-num">{hud.baseHp}</span>
                </div>
                <div className="score-panel">
                  <span className="score-label">得分</span>
                  <strong>{nf.format(hud.score)}</strong>
                  <small>最高 {hasBest ? nf.format(hud.best) : '—'}</small>
                </div>
              </div>
            </div>

            {phase === 'playing' && <LaneBar hud={hud} onPick={pickLane} />}
          </div>
        )}

        {/* ---------------- pause overlay ---------------- */}
        {phase === 'paused' && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="游戏已暂停">
            <div className="modal-panel">
              <div className="modal-kicker">行动暂停</div>
              <h2 className="modal-title">已暂停</h2>
              <p className="modal-desc">调整呼吸，稳住防线。</p>
              <div className="modal-actions">
                <button type="button" className="btn-primary" onPointerDown={stop} onClick={resume}>
                  <Play size={17} fill="currentColor" strokeWidth={0} />
                  继续防守
                </button>
                <button type="button" className="btn-ghost" onPointerDown={stop} onClick={restart}>
                  <RotateCcw size={16} />
                  重新开始
                </button>
                <button type="button" className="btn-text" onPointerDown={stop} onClick={home}>
                  <ArrowLeft size={15} />
                  返回首页
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ---------------- game over overlay ---------------- */}
        {phase === 'gameover' && over && (
          <div className="modal-backdrop gameover-backdrop" role="dialog" aria-modal="true" aria-label="防线失守">
            <div className="modal-panel gameover-panel">
              <div className="modal-kicker modal-kicker-red">防线耐久归零</div>
              <div className="gameover-head">
                <h2 className="modal-title">防线失守</h2>
                {hud.isNewBest && (
                  <span className="record-badge">
                    <Trophy size={13} />
                    新纪录
                  </span>
                )}
              </div>
              <p className="modal-desc">
                红潮止步于第 <b>{over.wave}</b> 波。调好增援节奏，再守一次。
              </p>

              <div className="result-score">
                <span>本局得分</span>
                <strong>{nf.format(over.score)}</strong>
              </div>

              <div className="result-grid">
                <div>
                  <span>抵达波次</span>
                  <b>第 {over.wave} 波</b>
                </div>
                <div>
                  <span>击杀</span>
                  <b>{nf.format(over.kills)}</b>
                </div>
                <div>
                  <span>最高连击</span>
                  <b>×{over.bestCombo}</b>
                </div>
                <div>
                  <span>最高兵力</span>
                  <b>{over.maxUnits}</b>
                </div>
                <div>
                  <span>坚守时间</span>
                  <b>{formatTime(over.timeSec)}</b>
                </div>
                <div>
                  <span>最高纪录</span>
                  <b>{nf.format(hud.best)}</b>
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-primary" onPointerDown={stop} onClick={restart}>
                  <RotateCcw size={17} />
                  再战一局
                </button>
                <button type="button" className="btn-ghost" onPointerDown={stop} onClick={home}>
                  <ArrowLeft size={16} />
                  返回首页
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <aside className="rail rail-right" aria-hidden="true">
        <div className="brief-head">
          <span>作战简报</span>
          <small>TACTICAL BRIEF</small>
        </div>

        <div className="keys">
          <div className="key-row">
            <span className="keycap">A</span>
            <span className="keycap">←</span>
            <p>
              <b>左通道 · +1 增援</b>
              <small>持续补充单兵，快速叠加连击</small>
            </p>
          </div>
          <div className="key-row">
            <span className="keycap">S</span>
            <span className="keycap">↓</span>
            <p>
              <b>中路 · 集火</b>
              <small>全军伤害 +35%，专压重装首领</small>
            </p>
          </div>
          <div className="key-row">
            <span className="keycap">D</span>
            <span className="keycap">→</span>
            <p>
              <b>右通道 · +99 增援</b>
              <small>停留蓄能，一次空投 99 名增援</small>
            </p>
          </div>
          <div className="key-row">
            <span className="keycap keycap-wide">DRAG</span>
            <p>
              <b>拖动坦克</b>
              <small>触屏 / 鼠标自由走位，松手即停</small>
            </p>
          </div>
        </div>

        <p className="brief-note">
          左路叠连击，右路攒兵力，中路压首领。离开左路后连击会缓慢回落；冲上 <b>×99</b> 触发火力过载。
        </p>

        <div className="brief-tip">
          <Skull size={15} />
          <span>重装首领进入近身范围后会砸击防线。用中路集火尽快击破，别让它贴近蓝线。</span>
        </div>

        <div className="rail-foot">A / S / D · P 暂停 · M 静音</div>
      </aside>
    </main>
  );
}
