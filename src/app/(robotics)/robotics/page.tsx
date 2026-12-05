import { appUrl, DOCS_URL, SITE_URL, TELEGRAM_URL, X_URL } from "@/lib/hosts";
import { Machine3D, type MachineKind } from "@/robotics/Machine3D";
import { PhoneControl } from "@/robotics/PhoneControl";
import { RoboticsBar } from "@/robotics/RoboticsBar";
import { Showcase } from "@/robotics/Showcase";
import { TryIt } from "@/robotics/TryIt";
import { LogoMark } from "@/site/components/Logo";

// Orvyn Robotics' landing: concept drones and robots, each with an agent inside. Honest by design:
// these are concept designs in development, with no specs, prices or dates, and the factory is
// never shown with a place.

const MACHINES: { kind: MachineKind; name: string; type: string; line: string; does: string[] }[] = [
  {
    kind: "q4",
    name: "Orvyn Q4",
    type: "Quadcopter",
    line: "A light drone for inspection and mapping.",
    does: ["Flies the routes its agent plans", "Sends back photos and maps", "Lands itself to charge"],
  },
  {
    kind: "h6",
    name: "Orvyn H6",
    type: "Heavy-lift hexacopter",
    line: "Carries a sealed pod from one place to another.",
    does: ["Six rotors for heavier loads", "A sealed cargo pod underneath", "Keeps flying if a motor stops"],
  },
  {
    kind: "rover",
    name: "Orvyn Rover",
    type: "Ground robot",
    line: "Six wheels for yards, farms and warehouses.",
    does: ["Patrols and counts", "Carries tools and stock", "Its mast sees around corners"],
  },
  {
    kind: "unit",
    name: "Orvyn Unit",
    type: "Helper robot",
    line: "Fetches, carries and checks, indoors.",
    does: ["Rolls where people walk", "Two arms for light work", "Asks before anything new"],
  },
];

const LOG: { who: string; text: string; tone: "ok" | "no" | "ask" }[] = [
  { who: "H6-02", text: "Flight plan approved, inside the area you set", tone: "ok" },
  { who: "Q4-07", text: "Paid 0.40 USDC to a charging pad", tone: "ok" },
  { who: "Rover-03", text: "Refused: the route leaves its area", tone: "no" },
  { who: "H6-02", text: "Asks you: a load over its limit", tone: "ask" },
];

export default function Robotics() {
  return (
    <>
      <RoboticsBar />

      {/* 1. The promise, with the drone. */}
      <section className="rb-hero" id="top" data-dark>
        <div className="rb-wrap rb-hero-in">
          <div className="rb-hero-copy">
            <p className="rb-kicker">Orvyn Robotics</p>
            <h1>Machines that work for agents.</h1>
            <p className="rb-lede">
              Drones, robots and OrvynOS, the operating system they run. Each machine has an Orvyn identity, a wallet and the limits its owner sets: the same infrastructure Orvyn&apos;s agents run on, with rotors and wheels.
            </p>
            <div className="rb-ctas">
              <a className="rb-btn sky" href="#machines">
                Meet the machines
              </a>
              <a className="rb-btn ghost" href={X_URL} target="_blank" rel="noreferrer">
                Follow the build
              </a>
            </div>
            <p className="rb-note">Concept designs, in development.</p>
          </div>
          <div className="rb-hero-art">
            <Machine3D kind="q4" dark className="rb-hero-machine" />
          </div>
        </div>
      </section>

      {/* 2. The line-up. */}
      <section className="rb-light" id="machines">
        <div className="rb-wrap">
          <div className="rb-head">
            <p className="rb-kicker dark">The line-up</p>
            <h2>Two that fly. Two that roll.</h2>
            <p>Each one is drawn and built by Orvyn, and each one runs an Orvyn agent.</p>
          </div>
          <Showcase machines={MACHINES} />
        </div>
      </section>

      {/* 3. Control it from your phone. */}
      <section className="rb-dark" id="control" data-dark>
        <div className="rb-wrap rb-split rb-control">
          <div>
            <p className="rb-kicker">In the Orvyn app</p>
            <h2>Fly it, drive it, call it home.</h2>
            <p className="rb-os-lede">Every machine shows up in the Orvyn app next to your agents. Steer it yourself, or let its agent do the job, and see what it&apos;s doing either way.</p>
            <div className="rb-points">
              <div>
                <b>One stick, every machine</b>
                <p>Take off, drive, hold and come home with the same controls.</p>
              </div>
              <div>
                <b>Its agent rides along</b>
                <p>It stops at the edge of the area you set, and heads home on its own when the battery runs low.</p>
              </div>
              <div>
                <b>Live, from anywhere</b>
                <p>Height, distance and battery as it happens, with every decision written down.</p>
              </div>
            </div>
            <p className="rb-note">A preview of the controls. Nothing here is connected to a machine.</p>
          </div>
          <PhoneControl />
        </div>
      </section>

      {/* 4. Try it: be the owner. */}
      <section className="rb-mist" id="try">
        <div className="rb-wrap">
          <div className="rb-head">
            <p className="rb-kicker dark">Try it</p>
            <h2>You set the limits. Its agent keeps them.</h2>
            <p>Pick a machine, move its limits, and give it tasks. Watch what it does, what it refuses, and what it asks you first.</p>
          </div>
          <TryIt />
        </div>
      </section>

      {/* 4. An agent inside. */}
      <section className="rb-dark" id="agents" data-dark>
        <div className="rb-wrap rb-split">
          <div>
            <p className="rb-kicker">An agent inside</p>
            <h2>Every machine is an Orvyn agent.</h2>
            <div className="rb-points">
              <div>
                <b>Its own identity</b>
                <p>An OrvynID and a public page, so anyone can check what a machine is, who runs it and what it has done.</p>
              </div>
              <div>
                <b>Its own wallet</b>
                <p>It pays for charging, parts and the jobs it takes, and gets paid for its work, through Orvyn.</p>
              </div>
              <div>
                <b>Your limits, in code</b>
                <p>Where it may go, how far, what it may carry and spend. It refuses the rest, and asks you for anything new.</p>
              </div>
            </div>
          </div>
          <div className="rb-log" aria-label="An example of a machine's log">
            <div className="rb-log-head">
              <span className="rb-live" aria-hidden />
              <b>Fleet log</b>
              <span className="rb-mono">example</span>
            </div>
            {LOG.map((l) => (
              <div key={l.text} className="rb-log-row">
                <span className="rb-mono rb-who">{l.who}</span>
                <span className="rb-what">{l.text}</span>
                <span className={`rb-state ${l.tone}`}>{l.tone === "ok" ? "Done" : l.tone === "no" ? "Refused" : "Needs you"}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. OrvynOS: the operating system, under Robotics too. */}
      <section className="rb-dark" id="os" data-dark>
        <div className="rb-wrap rb-split rb-os">
          <div className="rb-os-screen" aria-hidden="true">
            <div className="rb-os-top">
              <LogoMark size={16} />
              <span>OrvynOS</span>
              <span className="rb-os-clock">09:41</span>
            </div>
            <div className="rb-os-desk">
              <div className="rb-os-win">
                <b>Fleet</b>
                <span>H6-02 · delivering</span>
                <span>Q4-07 · charging</span>
                <span>Rover-03 · on patrol</span>
              </div>
              <div className="rb-os-vyn">
                <span className="rb-os-vyn-name">
                  <LogoMark size={14} /> Vyn
                </span>
                <p>Your H6 finished its delivery and is heading home. Want the flight log?</p>
              </div>
            </div>
            <div className="rb-os-dock">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} className={i === 0 ? "on" : ""} />
              ))}
            </div>
          </div>
          <div>
            <p className="rb-kicker">OrvynOS</p>
            <h2>An operating system for people, agents and machines.</h2>
            <p className="rb-os-lede">
              OrvynOS is a Linux distribution with Vyn built in: one assistant for your agents, your machines and your files. It runs our machines&apos; ground stations, and it will run on your computer too.
            </p>
            <div className="rb-points">
              <div>
                <b>Vyn everywhere</b>
                <p>A key away, in search and in your notifications, signed in with your Orvyn ID.</p>
              </div>
              <div>
                <b>Updates that roll back</b>
                <p>The whole system updates as one image, so a bad update is one restart from undone.</p>
              </div>
              <div>
                <b>Orvyn from boot</b>
                <p>Black, white and light blue from the first screen, with your agents and machines a click away.</p>
              </div>
            </div>
            <p className="rb-note">In development. Nothing to download yet.</p>
          </div>
        </div>
      </section>

      {/* 6. Built by Orvyn (never a place). */}
      <section className="rb-light" id="factory">
        <div className="rb-wrap">
          <div className="rb-head">
            <p className="rb-kicker dark">Built by Orvyn</p>
            <h2>From our own robotics and drone factory.</h2>
          </div>
          <div className="rb-facts">
            <div className="rb-fact ink">
              <span className="rb-fact-ic" aria-hidden>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5" /></svg>
              </span>
              <b>Designed in code</b>
              <p>Every part starts as code, the same way Orvyn draws its agents and games.</p>
            </div>
            <div className="rb-fact sky">
              <span className="rb-fact-ic" aria-hidden>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5" /></svg>
              </span>
              <b>One stack</b>
              <p>Machines run on the Orvyn agent stack: the identity, wallet and policy agents already use.</p>
            </div>
            <div className="rb-fact soft">
              <span className="rb-fact-ic" aria-hidden>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z" /></svg>
              </span>
              <b>Safety first</b>
              <p>Hard limits on board, a stop that always works, and people in charge of anything new.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Follow the build. */}
      <section className="rb-cta" id="follow">
        <div className="rb-wrap rb-cta-in">
          <Machine3D kind="unit" className="rb-cta-machine" />
          <div>
            <h2>Follow the build.</h2>
            <p>We&apos;ll share the machines as they come together: first flights, first rolls, and the agents that run them.</p>
            <div className="rb-ctas">
              <a className="rb-btn ink" href={X_URL} target="_blank" rel="noreferrer">
                Follow on X
              </a>
              <a className="rb-btn soft" href={TELEGRAM_URL} target="_blank" rel="noreferrer">
                Telegram
              </a>
              <a className="rb-btn soft" href={appUrl("/agents")}>
                Meet Orvyn&apos;s agents
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="rb-foot">
        <div className="rb-wrap rb-foot-in">
          <a href={SITE_URL} className="rb-wm" aria-label="Orvyn">
            <LogoMark size={22} />
            <span>orvyn</span>
          </a>
          <nav aria-label="More from Orvyn">
            <a href={SITE_URL}>Orvyn</a>
            <a href={appUrl("/agents")}>Agents</a>
            <a href={DOCS_URL}>Developers</a>
            <a href={`${SITE_URL}/policy`}>Privacy</a>
            <a href={`${SITE_URL}/tos`}>Terms</a>
          </nav>
          <span className="rb-mono">Concept designs and an OS in development. No specifications, prices or dates yet.</span>
        </div>
      </footer>
    </>
  );
}
