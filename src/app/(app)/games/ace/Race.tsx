"use client";

import { useEffect, useRef, useState } from "react";
import { arena, fmtTicks, openSocket, ordinal, type CarSpec, type SoloSetup } from "../arena/api";
import { Engine, playMusic, say, sfx } from "../arena/audio";
import { Portrait } from "../arena/Portrait";
import { Controls } from "./controls";
import { COUNTDOWN, encodeInput, fromSnapshot, HZ, IDLE, Physics, readFrame, type CarFrame, type TrackView } from "./physics";
import { World } from "./world";

export interface RacerInfo {
  slot: number;
  handle: string;
  character: string;
  car: string;
  paint: string;
  bot: boolean;
}

export interface RaceResult {
  order: { seat: number; handle: string; finished: number | null; bestLap: number | null; progress: number }[];
  you?: { finished: number | null; bestLap: number | null; place: number | null };
}

type Props =
  | { kind: "solo"; solo: SoloSetup; cars: CarSpec[]; onExit: () => void; onAgain: () => void }
  | { kind: "online"; matchId: string; cars: CarSpec[]; onExit: () => void; onAgain: () => void };

const b64 = (bytes: Uint8Array) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

interface Hud {
  tick: number;
  speed: number;
  lap: number;
  laps: number;
  place: number;
  of: number;
  nitro: number;
  boosting: boolean;
  lapTime: number;
  best: number | null;
  finished: number | null;
  tags: { slot: number; x: number; y: number; name: string }[];
  /** The next corner worth calling, and whether we're going the wrong way. */
  guide: { turn: "left" | "right" | null; sharp: 0 | 1 | 2; dist: number; wrong: boolean };
  /** Nearly stopped for 2 s mid-race, or going the wrong way: offer the reset. */
  stuck: boolean;
}

/**
 * Where the track goes next, from the car: the first real corner in the next 180 m (how sharp, how
 * far), and whether the car points against the track. Heading grows clockwise from above, and the
 * track's direction is atan2(dz, dx), so a growing angle is a right turn.
 */
function guideFor(track: TrackView, f: CarFrame, wrongFor: { since: number | null }, now: number): Hud["guide"] {
  const n = track.line.length / 3;
  const pt = (i: number) => {
    const j = ((i % n) + n) % n;
    return [track.line[j * 3], track.line[j * 3 + 2]] as const;
  };
  const dir = (i: number) => {
    const [a, b] = [pt(i), pt(i + 3)];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const s = ((f.progress % track.length) + track.length) % track.length;
  const at = Math.floor(s / 4);
  // the wrong way: pointing more than ~110 degrees off the track, moving, for over a second
  const off = Math.abs(wrap(f.heading - dir(at)));
  if (off > 1.9 && Math.abs(f.speed) > 3) wrongFor.since ??= now;
  else wrongFor.since = null;
  const wrong = wrongFor.since != null && now - wrongFor.since > 1000;
  // corners: how much the track turns over 80 m, looked at from 8 m to 180 m ahead
  for (let k = 2; k <= 45; k += 1) {
    const bend = wrap(dir(at + k + 20) - dir(at + k));
    if (Math.abs(bend) > 0.5) {
      // how far it turns in all, once it starts: a long sweep and a hairpin both count in full
      let total = bend;
      for (let j = k + 20; j <= k + 60; j += 4) {
        const more = wrap(dir(j + 4) - dir(j));
        if (Math.sign(more) !== Math.sign(bend) || Math.abs(more) < 0.02) break;
        total += more;
      }
      const a = Math.abs(total);
      return { turn: bend > 0 ? "right" : "left", sharp: a > 1.9 ? 2 : a > 1.0 ? 1 : 0, dist: Math.round((k * 4) / 10) * 10, wrong };
    }
  }
  return { turn: null, sharp: 0, dist: 0, wrong };
}

export function Race(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mini = useRef<HTMLCanvasElement>(null);
  const controls = useRef(new Controls());
  const [hud, setHud] = useState<Hud | null>(null);
  const [racers, setRacers] = useState<RacerInfo[]>([]);
  const [result, setResult] = useState<RaceResult | null>(null);
  const [status, setStatus] = useState<string>("Loading the track…");
  const [error, setError] = useState<string | null>(null);
  const [you, setYou] = useState<number | null>(null);
  const [touch] = useState(() => typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches);
  const [tilt, setTilt] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  useEffect(() => {
    let stop = false;
    let raf = 0;
    let world: World | null = null;
    let socket: WebSocket | null = null;
    const engine = new Engine();
    const ctl = controls.current;
    ctl.attach();
    const specOf = (id: string) => props.cars.find((c) => c.id === id);

    async function run() {
      // ---- set up: who is racing, the physics, the world ----
      let track: TrackView;
      let physics: Physics;
      let list: RacerInfo[];
      let mySlot: number | null;
      let online = false;
      let joined: { tick: number; inputs: string | null } | null = null;
      /** for each car, which physics car drives it locally (-1: from the server) */
      let localIndex: number[];
      if (props.kind === "solo") {
        const s = props.solo;
        list = s.cars.map((c) => ({ slot: c.slot, handle: c.handle, character: c.character, car: c.car, paint: c.paint, bot: !!c.bot }));
        mySlot = s.you;
        const made = await Physics.create({ track: s.track, cars: s.cars.map((c) => ({ car: c.car, slot: c.slot, bot: c.bot })) });
        track = made.track;
        physics = made.physics;
        localIndex = list.map((_, i) => i);
      } else {
        online = true;
        socket = await openSocket(props.matchId);
        const hello = await new Promise<{ you: number | null; track: TrackView; cars: RacerInfo[] & { slot: number }[]; started: boolean; tick: number; inputs: string | null }>((resolve, reject) => {
          socket!.onmessage = (e) => {
            const m = JSON.parse(e.data);
            if (m.t === "hello") resolve(m);
          };
          socket!.onerror = () => reject(new Error("Couldn't connect to the race."));
          socket!.onclose = () => reject(new Error("The race closed."));
        });
        list = hello.cars.map((c) => ({ ...c, paint: c.paint ?? "#e8eef5" }));
        mySlot = hello.you;
        track = hello.track;
        const made = await Physics.create({ track: track.id, cars: mySlot == null ? [] : [{ car: list[mySlot].car, slot: mySlot }] });
        physics = made.physics;
        localIndex = list.map((_, i) => (i === mySlot ? 0 : -1));
        joined = hello.started ? hello : null;
      }
      if (stop) return;
      setRacers(list);
      setYou(mySlot);
      world = new World(canvas.current!, track, list.map((r) => ({ body: specOf(r.car)?.body ?? "gt", paint: r.paint })), touch ? "low" : "high");
      const me = mySlot != null ? list[mySlot] : null;
      drawMap(track);

      // ---- the clock ----
      const log: number[] = [];
      let acked = 0;
      let lights = online ? null : performance.now();
      let snaps: { at: number; tick: number; cars: CarFrame[] }[] = [];
      let lastPlace = 99;
      let finishedAt: number | null = null;
      let submitted = false;
      let lastSend = 0;
      let beeped = -1;
      const braking: boolean[] = list.map(() => false);
      const wrongFor = { since: null as number | null };
      let slowSince: number | null = null;
      // joining (or rejoining) a race that's already running: drive our car through what the
      // server has from us so far, and pick up the clock from there
      if (joined) {
        const past = joined.inputs ? unb64(joined.inputs) : new Uint8Array();
        for (const b of past) {
          physics.step(mySlot == null ? [] : [b]);
          log.push(b);
        }
        acked = past.length;
        lights = performance.now() - (Math.max(joined.tick, past.length) / HZ) * 1000;
      }
      setStatus(online && lights == null ? "Waiting for the other drivers…" : "");

      if (socket) {
        socket.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.t === "lights") {
            lights = performance.now();
            setStatus("");
          } else if (m.t === "snap") {
            snaps.push({ at: performance.now(), tick: m.tick, cars: (m.cars as (number | null)[][]).map(fromSnapshot) });
            if (snaps.length > 30) snaps = snaps.slice(-30);
            if (mySlot != null) acked = Math.max(acked, (m.cars[mySlot]?.[13] as number) ?? 0);
            if (lights == null) {
              lights = performance.now() - (m.tick / HZ) * 1000;
              setStatus("");
            }
          } else if (m.t === "resync" && m.slot === mySlot) {
            const fixed = unb64(m.b);
            for (let i = 0; i < fixed.length; i++) log[m.from + i] = fixed[i];
            physics.resim(0, Uint8Array.from(log));
          } else if (m.t === "result") {
            finish(m.result as RaceResult);
          }
        };
        socket.onclose = () => {
          if (!submitted && !stop) setStatus("Disconnected from the race.");
        };
      }

      const finish = (r: RaceResult) => {
        if (submitted) return;
        submitted = true;
        engine.stop();
        const place = (r.you?.place ?? r.order.findIndex((o) => o.seat === mySlot) + 1) || null;
        if (me) {
          if (place === 1) {
            sfx.win();
            say(me.character, "win");
          } else {
            sfx.lose();
            say(me.character, "lose");
          }
        }
        setResult(r);
      };

      if (me) {
        engine.start();
        say(me.character, "start");
      }
      playMusic("ace");

      let last = performance.now();
      let acc = 0;
      const loop = () => {
        if (stop || !world) return;
        raf = requestAnimationFrame(loop);
        const now = performance.now();
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (pausedRef.current && !online) {
          world.render();
          return;
        }
        // fixed 60 Hz steps for our own car
        if (lights != null) {
          const target = Math.floor(((now - lights) / 1000) * HZ);
          acc = target - physics.tick();
          let steps = 0;
          while (acc > 0 && steps < 240) {
            const d = ctl.read();
            const byte = mySlot == null ? IDLE : encodeInput(d.throttle ? 1 : d.brake ? 2 : 0, d.steer, d.nitro, d.drift, d.reset);
            // just put back: give the driver a moment before offering it again
            if (d.reset) slowSince = now;
            if (mySlot != null) {
              braking[mySlot] = d.brake;
              log.push(byte);
            }
            physics.step(mySlot == null ? [] : [byte]);
            acc--;
            steps++;
          }
          if (steps === 240) lights = now - (physics.tick() / HZ) * 1000;
        }
        const tick = physics.tick();
        // countdown beeps
        const left = Math.ceil((COUNTDOWN - tick) / HZ);
        if (lights != null && left !== beeped && left >= 0 && left <= 3) {
          beeped = left;
          sfx.beep(left === 0);
        }
        // send our inputs (online)
        if (socket && socket.readyState === 1 && mySlot != null && now - lastSend > 50 && log.length > acked) {
          lastSend = now;
          socket.send(JSON.stringify({ t: "in", from: acked, b: b64(Uint8Array.from(log.slice(acked))) }));
        }
        // frames: ours from physics, everyone else's from the server (interpolated)
        const local = physics.frame();
        let frames: CarFrame[];
        if (!online) {
          frames = list.map((_, i) => readFrame(local, i));
        } else {
          const renderAt = now - 110;
          let a = snaps[0];
          let b = snaps[snaps.length - 1];
          for (let i = snaps.length - 1; i > 0; i--) {
            if (snaps[i - 1].at <= renderAt) {
              a = snaps[i - 1];
              b = snaps[i];
              break;
            }
          }
          const t = a && b && b.at > a.at ? Math.max(0, Math.min(1, (renderAt - a.at) / (b.at - a.at))) : 1;
          frames = list.map((_, i) => {
            if (localIndex[i] >= 0) return readFrame(local, localIndex[i]);
            const fa = a?.cars[i];
            const fb = b?.cars[i];
            if (!fa || !fb) return fb ?? fa ?? readFrame(local, 0);
            let dh = fb.heading - fa.heading;
            if (dh > Math.PI) dh -= Math.PI * 2;
            if (dh < -Math.PI) dh += Math.PI * 2;
            return { ...fb, x: fa.x + (fb.x - fa.x) * t, y: fa.y + (fb.y - fa.y) * t, z: fa.z + (fb.z - fa.z) * t, heading: fa.heading + dh * t };
          });
        }
        const focus = mySlot ?? 0;
        world.update(frames, focus, dt, braking);
        world.render();
        const mine = frames[focus];
        if (mine && me) engine.update(Math.max(0, mine.speed) / (specOf(me.car)?.top ?? 85), ctl.read().throttle, mine.boosting);
        // standings
        const order = frames.map((f, i) => ({ i, f })).sort((x, y) => (x.f.finished != null && y.f.finished != null ? x.f.finished - y.f.finished : x.f.finished != null ? -1 : y.f.finished != null ? 1 : y.f.progress - x.f.progress));
        const place = order.findIndex((o) => o.i === focus) + 1;
        if (me && place < lastPlace && lastPlace !== 99 && tick > COUNTDOWN + 120 && Math.random() < 0.5) say(me.character, "overtake");
        lastPlace = place;
        const raceTick = Math.max(0, tick - COUNTDOWN);
        const tags = list
          .map((r, i) => ({ r, i, p: i === focus ? null : world!.project(i) }))
          .filter((x) => x.p && x.p.x > 0 && x.p.y > 0)
          .map((x) => ({ slot: x.i, x: x.p!.x, y: x.p!.y, name: x.r.bot ? x.r.handle.split(" ")[0] : `@${x.r.handle}` }));
        setHud({
          tick,
          speed: Math.max(0, mine?.speed ?? 0) * 3.6,
          lap: Math.min(track.laps, Math.max(1, mine?.lap ?? 1)),
          laps: track.laps,
          place,
          of: list.length,
          nitro: mine?.nitro ?? 0,
          boosting: !!mine?.boosting,
          lapTime: raceTick / HZ,
          best: mine?.bestLap ?? null,
          finished: mine?.finished ?? null,
          tags,
          guide: mine && tick >= COUNTDOWN && mine.finished == null ? guideFor(track, mine, wrongFor, now) : { turn: null, sharp: 0, dist: 0, wrong: false },
          stuck: (() => {
            if (!mine || tick < COUNTDOWN + 2 * HZ || mine.finished != null) return false;
            if (Math.abs(mine.speed) < 4) slowSince ??= now;
            else slowSince = null;
            return (slowSince != null && now - slowSince > 2000) || wrongFor.since != null;
          })(),
        });
        drawDots(track, frames, focus);
        // solo: when we cross the line, send our inputs for the server to replay
        if (!online && mine?.finished != null && finishedAt == null) finishedAt = now;
        if (!online && finishedAt != null && now - finishedAt > 1800 && !submitted) {
          submitted = true;
          arena<{ result: RaceResult }>(`/ace/solo/${(props as { solo: SoloSetup }).solo.id}/finish`, { body: { inputs: b64(Uint8Array.from(log)) } })
            .then((r) => {
              submitted = false;
              finish(r.result);
            })
            .catch((e) => setError((e as Error).message));
        }
      };
      loop();
    }

    function drawMap(track: TrackView) {
      const c = mini.current;
      if (!c) return;
      const g = c.getContext("2d")!;
      const xs: number[] = [];
      const zs: number[] = [];
      for (let i = 0; i < track.line.length; i += 3) {
        xs.push(track.line[i]);
        zs.push(track.line[i + 2]);
      }
      const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      const s = Math.min((c.width - 16) / (maxX - minX), (c.height - 16) / (maxZ - minZ));
      mapT = { s, ox: 8 - minX * s + (c.width - 16 - (maxX - minX) * s) / 2, oz: 8 - minZ * s + (c.height - 16 - (maxZ - minZ) * s) / 2 };
      const path = new Path2D();
      xs.forEach((x, i) => (i ? path.lineTo(x * s + mapT.ox, zs[i] * s + mapT.oz) : path.moveTo(x * s + mapT.ox, zs[i] * s + mapT.oz)));
      path.closePath();
      mapPath = path;
      g.clearRect(0, 0, c.width, c.height);
    }
    let mapT = { s: 1, ox: 0, oz: 0 };
    let mapPath: Path2D | null = null;
    function drawDots(_track: TrackView, frames: CarFrame[], focus: number) {
      const c = mini.current;
      if (!c || !mapPath) return;
      const g = c.getContext("2d")!;
      g.clearRect(0, 0, c.width, c.height);
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = 3;
      g.stroke(mapPath);
      frames.forEach((f, i) => {
        g.fillStyle = i === focus ? "#8bc8ff" : "#ffffff";
        g.beginPath();
        g.arc(f.x * mapT.s + mapT.ox, f.z * mapT.s + mapT.oz, i === focus ? 5 : 3.5, 0, Math.PI * 2);
        g.fill();
      });
    }

    const onResize = () => world?.resize();
    window.addEventListener("resize", onResize);
    run().catch((e) => setError((e as Error).message));
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      ctl.detach();
      engine.stop();
      socket?.close();
      world?.dispose();
      playMusic(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setTouch = (patch: Partial<Controls["touch"]>) => Object.assign(controls.current.touch, patch);
  const [autoGas, setAutoGas] = useState(true);
  useEffect(() => {
    if (touch) setTouch({ throttle: autoGas });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGas, touch]);
  const [knob, setKnob] = useState<{ x: number; y: number; dx: number } | null>(null);
  const steerFrom = useRef<number | null>(null);
  const countdown = hud && hud.tick < COUNTDOWN ? Math.ceil((COUNTDOWN - hud.tick) / HZ) : null;

  return (
    <div className={`ace-race${touch ? " touch" : ""}`}>
      <canvas ref={canvas} className="ace-canvas" />
      {hud?.tags.map((t) => (
        <span key={t.slot} className="ace-tag" style={{ transform: `translate(${t.x}px, ${t.y}px)` }}>{t.name}</span>
      ))}
      <div className="ace-hud-top">
        <div className="ace-hud-block">
          <span className="ace-hud-label">Position</span>
          <b className="ace-hud-big">{hud ? hud.place : "–"}<small>/{hud?.of ?? "–"}</small></b>
        </div>
        <div className="ace-hud-block">
          <span className="ace-hud-label">Lap</span>
          <b className="ace-hud-big">{hud?.lap ?? 1}<small>/{hud?.laps ?? 3}</small></b>
        </div>
        <div className="ace-hud-block ace-hud-time">
          <span className="ace-hud-label">Time</span>
          <b>{hud ? fmtTicks(Math.round(hud.lapTime * HZ)) : "0:00.000"}</b>
          {hud?.best != null && <span className="ace-hud-label">Best lap {fmtTicks(hud.best)}</span>}
        </div>
        <div className="ace-hud-right">
          {props.kind === "solo" && !result && (
            <button className="ar-btn ar-btn-ghost ace-pause" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume" : "Pause"}>{paused ? "Resume" : "Pause"}</button>
          )}
          <canvas ref={mini} width={170} height={130} className="ace-mini" aria-hidden />
        </div>
      </div>
      <div className="ace-hud-bottom">
        <div className="ace-speedo">
          <b>{Math.round(hud?.speed ?? 0)}</b>
          <span>km/h</span>
        </div>
        <div className={`ace-nitro${hud?.boosting ? " on" : ""}`} aria-label="Nitro">
          <i style={{ width: `${Math.round((hud?.nitro ?? 0) * 100)}%` }} />
          <span>Nitro</span>
        </div>
      </div>
      {hud?.guide.wrong && !result && <div className="ace-wrong" role="alert">Wrong way</div>}
      {hud?.stuck && !result && !paused && (
        touch ? (
          <button className="ace-reset" onClick={() => controls.current.askReset()}>Reset to the track</button>
        ) : (
          <div className="ace-reset-hint">Stuck? Press <kbd>R</kbd> to get back on the track</div>
        )
      )}
      {hud?.guide.turn && !hud.guide.wrong && !result && hud.guide.dist <= 150 && (
        <div className={`ace-corner ${hud.guide.turn} s${hud.guide.sharp}`} aria-live="polite">
          <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden>
            {hud.guide.turn === "left"
              ? <path d={hud.guide.sharp === 2 ? "M34 40V20a10 10 0 0 0-20 0v4M8 18l6 7 6-7" : "M30 40V22c0-6-4-10-10-10H12M18 6l-7 6 7 6"} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              : <path d={hud.guide.sharp === 2 ? "M14 40V20a10 10 0 0 1 20 0v4M40 18l-6 7-6-7" : "M18 40V22c0-6 4-10 10-10h8M30 6l7 6-7 6"} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
          <span><b>{hud.guide.sharp === 2 ? "Hairpin" : hud.guide.sharp === 1 ? "Sharp" : "Easy"} {hud.guide.turn}</b>{hud.guide.dist > 0 ? `${hud.guide.dist} m` : "now"}</span>
        </div>
      )}
      {countdown != null && countdown > 0 && <div className="ace-count" key={countdown}>{countdown}</div>}
      {hud && hud.tick >= COUNTDOWN && hud.tick < COUNTDOWN + 50 && <div className="ace-count go">GO</div>}
      {status && !result && <div className="ace-status">{status}</div>}
      {hud?.finished != null && !result && <div className="ace-status">Finished. Checking the results…</div>}
      {paused && !result && (
        <div className="ace-overlay">
          <div className="ar-panel">
            <h2>Paused</h2>
            <div className="ar-row">
              <button className="ar-btn ar-btn-primary" onClick={() => setPaused(false)}>Resume</button>
              <button className="ar-btn" onClick={props.onAgain}>Restart</button>
              <button className="ar-btn ar-btn-ghost" onClick={props.onExit}>Quit</button>
            </div>
          </div>
        </div>
      )}
      {touch && !result && !tilt && (
        <div
          className="ace-steer-zone"
          aria-label="Steer: drag left or right"
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            steerFrom.current = e.clientX;
            setKnob({ x: e.clientX, y: e.clientY, dx: 0 });
          }}
          onPointerMove={(e) => {
            if (steerFrom.current == null) return;
            const dx = Math.max(-64, Math.min(64, e.clientX - steerFrom.current));
            setTouch({ steer: dx / 64 });
            setKnob((k) => (k ? { ...k, dx } : k));
          }}
          onPointerUp={() => {
            steerFrom.current = null;
            setTouch({ steer: 0 });
            setKnob(null);
          }}
          onPointerCancel={() => {
            steerFrom.current = null;
            setTouch({ steer: 0 });
            setKnob(null);
          }}
        >
          {knob ? (
            <span className="ace-knob" style={{ left: knob.x, top: knob.y }}><i style={{ transform: `translateX(${knob.dx}px)` }} /></span>
          ) : (
            <span className="ace-steer-hint">Drag to steer</span>
          )}
        </div>
      )}
      {touch && !result && (
        <div className="ace-touch">
          <div className="ace-touch-steer">
            <button className={`ace-touch-small${autoGas ? " sky" : ""}`} aria-pressed={autoGas} onClick={() => setAutoGas((a) => !a)}>{autoGas ? "Auto gas" : "Gas off"}</button>
            <button
              className="ace-touch-small"
              onClick={async () => {
                if (tilt) {
                  controls.current.tiltOn = false;
                  setTilt(false);
                } else if (await controls.current.enableTilt()) setTilt(true);
              }}
            >
              {tilt ? "Buttons" : "Tilt"}
            </button>
          </div>
          <div className="ace-touch-pedals">
            <button aria-label="Drift" className="ace-touch-small" onPointerDown={() => setTouch({ drift: true })} onPointerUp={() => setTouch({ drift: false })} onPointerLeave={() => setTouch({ drift: false })}>Drift</button>
            <button aria-label="Nitro" className="ace-touch-small sky" onPointerDown={() => setTouch({ nitro: true })} onPointerUp={() => setTouch({ nitro: false })} onPointerLeave={() => setTouch({ nitro: false })}>Nitro</button>
            <button aria-label="Brake" className="brake" onPointerDown={() => setTouch({ brake: true, throttle: false })} onPointerUp={() => setTouch({ brake: false, throttle: autoGas })} onPointerLeave={() => setTouch({ brake: false, throttle: autoGas })}>Brake</button>
            {!autoGas && <button aria-label="Accelerate" className="go" onPointerDown={() => setTouch({ throttle: true })} onPointerUp={() => setTouch({ throttle: false })} onPointerLeave={() => setTouch({ throttle: false })}>Go</button>}
          </div>
        </div>
      )}
      {!touch && hud && hud.tick < COUNTDOWN + 300 && !result && (
        <div className="ace-keys">W/↑ accelerate · S/↓ brake · A D/← → steer · Shift nitro · Space drift · R back on track</div>
      )}
      {error && (
        <div className="ace-overlay">
          <div className="ar-panel">
            <p className="ar-error">{error}</p>
            <button className="ar-btn" onClick={props.onExit}>Back</button>
          </div>
        </div>
      )}
      {result && (
        <div className="ace-overlay">
          <div className="ar-panel ace-results">
            <p className="ar-eyebrow">Results</p>
            <h2>{(() => {
              const p = result.you?.place ?? result.order.findIndex((o) => o.seat === you) + 1;
              return p ? (p === 1 ? "You win" : `${ordinal(p)} place`) : "Race over";
            })()}</h2>
            <ol className="ace-standings">
              {result.order.map((o, i) => {
                const r = racers.find((x) => x.slot === o.seat);
                return (
                  <li key={o.seat} className={o.seat === you ? "you" : ""}>
                    <span className="ace-pos">{i + 1}</span>
                    {r && <Portrait id={r.character} name={r.handle} />}
                    <b>{r?.bot ? r.handle : `@${o.handle}`}</b>
                    <span className="mono">{fmtTicks(o.finished)}</span>
                    <span className="ar-dim mono">{o.bestLap != null ? `best ${fmtTicks(o.bestLap)}` : ""}</span>
                  </li>
                );
              })}
            </ol>
            <div className="ar-row">
              <button className="ar-btn ar-btn-primary" onClick={props.onAgain}>Race again</button>
              <button className="ar-btn" onClick={props.onExit}>Garage</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
