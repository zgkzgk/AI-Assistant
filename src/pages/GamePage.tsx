import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Shield,
  Crosshair,
  Users,
  Zap,
  Package,
  Trophy,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Skull,
  Snowflake,
  Info,
  Flame,
} from 'lucide-react';
import { FrostGame } from '@/game/engine';
import { initialHud, type HudState, type Lane, type Phase } from '@/game/types';

const LANE_TIPS: Record<Lane, string> = {
  left: '左路 · 增援 +1：每 0.3s +1 兵并叠连击，满 99 层触发过载 ×1.25',
  center: '中路 · 集火：全队伤害 ×1.35，清波与打巨汉首选',
  right: '右路 · 空投 +99：蓄能 2.15 秒，回满 99 名士兵（溢出转防线）',
};

function buildTips(h: HudState): string[] {
  const tips: string[] = [];
  if (h.phase === 'attract') {
    return ['点击「开始部署」进入战场', '左路叠连击，右路攒空投，中路打爆发', '拖拽坦克或按 A / S / D 切换三路'];
  }
  if (h.boss?.active) {
    tips.push(
      h.boss.arrived
        ? '巨汉正在砸墙：切中路集火，或用空投回血顶住！'
        : '巨汉正在逼近：提前切中路，留好集火爆发',
    );
  }
  if (h.charge >= 0.72) tips.push('空投即将就绪：保持在右路完成 +99 空投');
  if (h.overdrive > 0) tips.push(`过载中：全队火力 ×1.25，剩余 ${h.overdrive.toFixed(1)} 秒`);
  else if (h.combo >= 68) tips.push(`连击 ${h.combo}/99：再坚持一下触发过载 ×1.25`);
  if (h.defense <= 30) tips.push('防线告急：快切右路空投，溢出兵力可回补防线');
  if (h.units >= 240) tips.push('兵力已满 240：左路 +1 转为叠连击，空投溢出转防线');
  else if (h.units < 60 && h.phase === 'playing') tips.push('兵力偏低：切左路持续 +1 增援，别让蓝墙变薄');
  if (tips.length < 3) tips.push('中路：全队伤害 ×1.35，适合清波与打 BOSS');
  if (tips.length < 3) tips.push('左路：每 0.3 秒 +1 兵并叠 1 层连击（每层 +0.8% 伤害）');
  if (tips.length < 3) tips.push('右路：蓄能 2.15 秒空投 99 名士兵，上限 240');
  return tips.slice(0, 3);
}

export default function GamePage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<FrostGame | null>(null);
  const coachTimer = useRef<number | null>(null);
  const prevPhase = useRef<Phase>('attract');
  const [hud, setHud] = useState<HudState>(initialHud);
  const [coach, setCoach] = useState<{ text: string; key: number } | null>(null);

  const showCoach = useCallback((text: string, ms = 2200) => {
    setCoach({ text, key: Date.now() });
    if (coachTimer.current) window.clearTimeout(coachTimer.current);
    coachTimer.current = window.setTimeout(() => {
      setCoach(null);
      coachTimer.current = null;
    }, ms);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const game = new FrostGame(canvas, stage);
    gameRef.current = game;
    game.onHud = (h) => setHud(h);
    game.onLane = (lane) => showCoach(LANE_TIPS[lane], 2100);
    (window as any).__frost = game;
    game.mount();
    return () => {
      if (coachTimer.current) window.clearTimeout(coachTimer.current);
      game.destroy();
      gameRef.current = null;
    };
  }, [showCoach]);

  useEffect(() => {
    const was = prevPhase.current;
    if (hud.phase === 'playing' && was !== 'playing' && was !== 'paused') {
      showCoach('按住画面拖拽坦克切换三路 · 也可按 A / S / D', 3600);
    }
    prevPhase.current = hud.phase;
  }, [hud.phase, showCoach]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        g.setLane('left');
      } else if (k === 's' || e.key === 'ArrowDown' || k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        g.setLane('center');
      } else if (k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        g.setLane('right');
      } else if (k === 'p' || e.key === 'Escape') {
        e.preventDefault();
        g.togglePause();
      } else if (k === 'm') {
        g.toggleMute();
      } else if (k === 'enter' || k === ' ') {
        e.preventDefault();
        if (g.phase === 'attract' || g.phase === 'gameover') {
          g.unlockAudio();
          g.startRun();
        } else if (g.phase === 'paused') {
          g.togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const start = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    g.unlockAudio();
    g.startRun();
  }, []);
  const togglePause = useCallback(() => gameRef.current?.togglePause(), []);
  const toggleMute = useCallback(() => gameRef.current?.toggleMute(), []);
  const setLane = useCallback((l: Lane) => gameRef.current?.setLane(l), []);

  const playing = hud.phase === 'playing';
  const inRun = hud.phase === 'playing' || hud.phase === 'paused';
  const tips = buildTips(hud);
  const bestShown = Math.max(hud.best, hud.score);

  return (
    <div className={`frost-app phase-${hud.phase}`}>
      <aside className="rail left-rail">
        <div className="rail-brand">
          <Snowflake size={18} /> FROSTLINE <b>99</b>
        </div>
        <div className="rail-sub">冰原防线 ×99 · 雪原塔防割草</div>

        <div className="rail-section">
          <h3>三路玩法</h3>
          <div className="rail-rule blue">
            <kbd>A</kbd>
            <div>
              <b>左路 · 增援 +1</b>
              <p>每 0.3 秒 +1 名士兵并叠 1 层连击（每层 +0.8% 伤害）；连击满 99 触发 8.5 秒<b className="hl-cyan">过载</b>，全队火力 ×1.25。</p>
            </div>
          </div>
          <div className="rail-rule cyan">
            <kbd>S</kbd>
            <div>
              <b>中路 · 集火</b>
              <p>全队伤害 ×1.35（蓝方与左右英雄同时生效），清波与击杀巨汉的首选。</p>
            </div>
          </div>
          <div className="rail-rule gold">
            <kbd>D</kbd>
            <div>
              <b>右路 · 空投 +99</b>
              <p>蓄能 2.15 秒空投 99 名士兵；上限 240，溢出的每名 +0.03 防线、+6 分。</p>
            </div>
          </div>
        </div>

        <div className="rail-section">
          <h3>胜负条件</h3>
          <ul className="rail-list">
            <li><i className="li-dot green" />清空每波红潮；第 2 波起击退巨汉（6 拳砸穿防线）</li>
            <li><i className="li-dot red" />防线耐久归零 · 巨汉砸穿 · 红潮压过紫色 ×99 线 —— 即失败</li>
            <li><i className="li-dot amber" />每清除一波：防线 +5，得分 +80+60×波次</li>
          </ul>
        </div>

        <div className="rail-section">
          <h3>操作</h3>
          <div className="key-grid">
            <span><kbd>A</kbd> 左路</span>
            <span><kbd>S</kbd> 中路</span>
            <span><kbd>D</kbd> 右路</span>
            <span><kbd>拖拽</kbd> 移动坦克</span>
            <span><kbd>P</kbd> 暂停</span>
            <span><kbd>M</kbd> 静音</span>
          </div>
        </div>
      </aside>

      <main className="stage-wrap">
        <div
          ref={stageRef}
          className={`stage ${hud.overdrive > 0 && playing ? 'is-od' : ''} ${
            hud.defense <= 30 && playing ? 'is-danger' : ''
          }`}
        >
          <canvas ref={canvasRef} className="game-canvas" />

          {/* top HUD */}
          {inRun && (
          <div className="hud-top">
            <div className="hud-left">
              <div className={`chip def-chip ${hud.defense <= 30 && playing ? 'danger' : ''}`}>
                <div className="chip-row">
                  <Shield size={13} />
                  <span>防线</span>
                  <b>{Math.round(hud.defense)}%</b>
                </div>
                <div className="bar">
                  <i style={{ width: `${hud.defense}%` }} />
                </div>
              </div>
              <div className="score-line">
                <Trophy size={12} />
                <span>得分</span>
                <b>{hud.score}</b>
                <em>最高 {bestShown}</em>
              </div>
            </div>

            <div className="hud-mid">
              <div className={`wave-chip ${hud.boss ? 'boss' : ''}`}>
                <span className="wave-label">
                  第 <b>{hud.wave}</b> 波
                </span>
                <span className="wave-sub">
                  {hud.boss ? 'BOSS 来袭' : inRun ? `敌军 ${hud.enemies + hud.spawnLeft}` : '准备中'}
                </span>
              </div>
              <div className="bar wave-bar">
                <i style={{ width: `${hud.waveProgress * 100}%` }} />
              </div>
            </div>

            <div className="hud-right">
              <button
                className="icon-btn"
                onClick={togglePause}
                disabled={!inRun}
                aria-label="暂停"
              >
                <Pause size={15} />
              </button>
              <button className="icon-btn" onClick={toggleMute} aria-label="静音">
                {hud.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
            </div>
          </div>

          )}

          {/* boss bar */}
          {inRun && hud.boss && (
            <div className="boss-hud">
              <div className="boss-hud-top">
                <span className="boss-name">
                  <Skull size={12} /> 巨汉 · BOSS
                </span>
                <b>{hud.boss.hp}</b>
              </div>
              <div className="bar boss-track">
                <i style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }} />
              </div>
              <div className="boss-hud-hint">
                {hud.boss.arrived ? '正在砸墙！切中路 ×1.35 集火击杀' : '正在逼近 — 提前切中路备战'}
              </div>
            </div>
          )}

          {/* combo / overdrive pill */}
          {inRun && (hud.combo > 0 || hud.overdrive > 0) && (
            <div className={`combo-pill ${hud.overdrive > 0 ? 'od' : ''}`}>
              {hud.overdrive > 0 ? (
                <>
                  <Zap size={13} />
                  <span>过载</span>
                  <b>{hud.overdrive.toFixed(1)}s</b>
                  <em>全队火力 ×1.25</em>
                </>
              ) : (
                <>
                  <Flame size={13} />
                  <span>连击</span>
                  <b>{hud.combo}</b>
                  <em>/ 99 触发过载</em>
                  <div className="combo-bar">
                    <i
                      style={{
                        width: `${(hud.combo / 99) * 100}%`,
                        opacity: 0.35 + 0.65 * hud.comboT,
                      }}
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* coach toast */}
          {coach && playing && (
            <div className="coach" key={coach.key}>
              <Info size={14} />
              <span>{coach.text}</span>
            </div>
          )}

          {/* lane buttons */}
          {inRun && (
          <div className={`lanes ${playing ? '' : 'disabled'}`}>
            <button
              className={`lane-btn left ${hud.lane === 'left' && inRun ? 'active' : ''}`}
              onClick={() => setLane('left')}
              disabled={!playing}
            >
              <div className="lane-head">
                <kbd>A</kbd>
                <span>左路</span>
                <Users size={13} />
              </div>
              <div className="lane-main">+1 增援</div>
              <div className="lane-sub">
                {hud.overdrive > 0 ? '过载中 ×1.25' : `连击 ${hud.combo}/99`}
              </div>
              <div className="lane-bar">
                <i
                  style={{
                    width: `${hud.overdrive > 0 ? Math.min(100, (hud.overdrive / 8.5) * 100) : (hud.combo / 99) * 100}%`,
                  }}
                />
              </div>
            </button>
            <button
              className={`lane-btn mid ${hud.lane === 'center' && inRun ? 'active' : ''}`}
              onClick={() => setLane('center')}
              disabled={!playing}
            >
              <div className="lane-head">
                <kbd>S</kbd>
                <span>中路</span>
                <Crosshair size={13} />
              </div>
              <div className="lane-main">集火 ×1.35</div>
              <div className="lane-sub">全队伤害提升</div>
              <div className="lane-bar">
                <i style={{ width: hud.lane === 'center' && inRun ? '100%' : '0%' }} />
              </div>
            </button>
            <button
              className={`lane-btn right ${hud.lane === 'right' && inRun ? 'active' : ''}`}
              onClick={() => setLane('right')}
              disabled={!playing}
            >
              <div className="lane-head">
                <kbd>D</kbd>
                <span>右路</span>
                <Package size={13} />
              </div>
              <div className="lane-main">+99 空投</div>
              <div className="lane-sub">
                {hud.charge >= 0.999 ? '空投就绪！' : `蓄能 ${Math.round(hud.charge * 100)}%`}
              </div>
              <div className="lane-bar gold">
                <i style={{ width: `${Math.min(100, (hud.charge / 1) * 100)}%` }} />
              </div>
            </button>
          </div>

          )}

          {/* attract overlay */}
          {hud.phase === 'attract' && (
            <div className="overlay attract">
              <div className="attract-top">
                <div className="brand-kicker">
                  <Snowflake size={13} /> FROSTLINE 99
                </div>
                <h1 className="game-title">
                  冰原防线<span className="title-x">×99</span>
                </h1>
                <p className="game-tag">雪原公路 · 三路增援 · 守住紫色防线</p>
              </div>

              <div className="attract-card">
                <div className="card-head">
                  <span className="dot" /> 玩法规则
                  <span className="rule-count">3 条看懂</span>
                </div>
                <div className="rule">
                  <kbd className="rule-key blue">A</kbd>
                  <div>
                    <b>左路 · 增援 +1</b>
                    <p>每 0.3 秒 +1 兵并叠连击；连击满 99 触发 8.5 秒<b className="hl-cyan">过载</b>（火力 ×1.25）</p>
                  </div>
                </div>
                <div className="rule">
                  <kbd className="rule-key cyan">S</kbd>
                  <div>
                    <b>中路 · 集火</b>
                    <p>全队伤害 <b className="hl-cyan">×1.35</b>，清波与打巨汉的首选</p>
                  </div>
                </div>
                <div className="rule">
                  <kbd className="rule-key gold">D</kbd>
                  <div>
                    <b>右路 · 空投 +99</b>
                    <p>蓄能 2.15 秒回满 99 兵（上限 240，溢出转防线）</p>
                  </div>
                </div>
                <div className="lose-line">
                  <Info size={12} />
                  守住紫色 ×99 线：巨汉砸穿 / 防线归零 / 被压过即失败
                </div>
                <button className="start-btn" onClick={start}>
                  <Play size={17} /> 开始部署
                  <span className="start-key">Enter</span>
                </button>
                <div className="best-line">
                  <Trophy size={12} /> 最高分 <b>{hud.best}</b>
                </div>
              </div>
              <div className="attract-foot">A / S / D 切换三路 · 按住画面拖拽坦克 · P 暂停 · M 静音</div>
            </div>
          )}

          {/* paused overlay */}
          {hud.phase === 'paused' && (
            <div className="overlay modal">
              <div className="modal-card">
                <div className="modal-title">
                  <Pause size={17} /> 已暂停
                </div>
                <div className="modal-rules">
                  <div className="rule"><kbd className="rule-key blue">A</kbd><div><b>左路 · 增援 +1</b><p>每 0.3s +1 兵、连击 +1；99 层触发 8.5s 过载（火力 ×1.25）</p></div></div>
                  <div className="rule"><kbd className="rule-key cyan">S</kbd><div><b>中路 · 集火</b><p>全队伤害 ×1.35，适合清波与击杀巨汉</p></div></div>
                  <div className="rule"><kbd className="rule-key gold">D</kbd><div><b>右路 · 空投 +99</b><p>蓄能 2.15s 空投 99 兵；上限 240，溢出转防线</p></div></div>
                  <div className="lose-line"><Info size={12} /> 失败条件：防线耐久归零 · 巨汉 6 拳砸穿 · 红潮压过 ×99 线</div>
                </div>
                <div className="modal-actions">
                  <button className="start-btn" onClick={togglePause}>
                    <Play size={16} /> 继续战斗<span className="start-key">P</span>
                  </button>
                  <button className="ghost-btn" onClick={start}>
                    <RotateCcw size={14} /> 重新部署
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* gameover overlay */}
          {hud.phase === 'gameover' && (
            <div className="overlay gameover">
              <div className="fail-wrap">
                <div className="fail-kicker">
                  <Skull size={15} /> 防线失守
                </div>
                <h2 className="fail-title">战斗失败</h2>
                <div className="fail-reason">{hud.reason}</div>
              </div>
              <div className="result-card">
                {hud.newRecord && (
                  <div className="record-badge">
                    <Trophy size={13} /> 新纪录！
                  </div>
                )}
                <div className="res-grid">
                  <div>
                    <span>最终得分</span>
                    <b>{hud.score}</b>
                  </div>
                  <div>
                    <span>抵达波次</span>
                    <b>第 {hud.wave} 波</b>
                  </div>
                  <div>
                    <span>最高分</span>
                    <b>{hud.best}</b>
                  </div>
                </div>
                <div className="res-stats">
                  左英雄击杀 {hud.leftKills} · 右英雄击杀 {hud.rightKills} · 最终兵力 {hud.units}
                </div>
                <button className="start-btn" onClick={start}>
                  <RotateCcw size={16} /> 重新部署
                  <span className="start-key">Enter</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <aside className="rail right-rail">
        <h3>战场实况</h3>
        <div className="stat">
          <div className="stat-top">
            <span><Shield size={12} /> 防线耐久</span>
            <b className={hud.defense <= 30 ? 'danger-text' : ''}>{Math.round(hud.defense)}%</b>
          </div>
          <div className="bar"><i style={{ width: `${hud.defense}%` }} /></div>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span><Users size={12} /> 蓝方兵力</span>
            <b>{hud.units} / 240</b>
          </div>
          <div className="bar blue"><i style={{ width: `${(hud.units / 240) * 100}%` }} /></div>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span><Crosshair size={12} /> 当前车道</span>
            <b className={`lane-text ${hud.lane}`}>
              {hud.lane === 'left' ? '左路 · 增援 +1' : hud.lane === 'right' ? '右路 · 空投 +99' : '中路 · 集火 ×1.35'}
            </b>
          </div>
        </div>
        <div className="stat-row">
          <div className="mini-stat"><span>波次</span><b>{hud.wave}</b></div>
          <div className="mini-stat"><span>得分</span><b>{hud.score}</b></div>
          <div className="mini-stat"><span>最高分</span><b>{bestShown}</b></div>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span><Flame size={12} /> 连击 / 过载</span>
            <b>{hud.overdrive > 0 ? `过载 ${hud.overdrive.toFixed(1)}s` : `${hud.combo} / 99`}</b>
          </div>
          <div className="bar gold">
            <i style={{ width: `${hud.overdrive > 0 ? (hud.overdrive / 8.5) * 100 : (hud.combo / 99) * 100}%` }} />
          </div>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span><Package size={12} /> 空投蓄能</span>
            <b>{Math.round(hud.charge * 100)}%</b>
          </div>
          <div className="bar gold"><i style={{ width: `${hud.charge * 100}%` }} /></div>
        </div>
        <div className="stat-row">
          <div className="mini-stat"><span>左英雄击杀</span><b>{hud.leftKills}</b></div>
          <div className="mini-stat"><span>右英雄击杀</span><b>{hud.rightKills}</b></div>
        </div>

        <h3 className="tips-title">作战提示</h3>
        <ul className="tips">
          {tips.map((t, i) => (
            <li key={i}>
              <span className="tip-dot" />
              {t}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
