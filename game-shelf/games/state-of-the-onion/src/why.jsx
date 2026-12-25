/* Why? (pipeline brief 14): the screens for tell.js. The words and numbers all come from there. */
const T = window.ONION_TELL;
const openWhy = (a) => window.dispatchEvent(new CustomEvent("soo-why", { detail: a }));
function Why({ a, label }) {
  return <button className="whyb" aria-label={`Why? ${label || ""}`} onClick={() => openWhy(a)}>Why?</button>;
}
// one short answer, then the next question, until it says how you win
function WhySheet({ game, viewer, start, onClose }) {
  const [n, setN] = useState(1);
  const steps = useRef(null); if (!steps.current) steps.current = T.ladder(game, viewer, start);
  const all = steps.current, last = n >= all.length;
  const end = useRef(null);
  useEffect(() => { if (n > 1 && end.current) end.current.scrollIntoView({ block: "nearest" }); }, [n]);
  return (
    <Sheet onClose={onClose}>
      <div className="ladder">{all.slice(0, n).map((x, i) => <div key={i} className="rung"><h4>{x.q}</h4><p>{x.t}</p></div>)}</div>
      <div className="stack" ref={end}>
        {!last && <button className="btn gold" data-next="1" onClick={() => setN(n + 1)}>{all[n].q}</button>}
        <button className="btn outline" onClick={onClose}>{last ? "Got it" : "Close"}</button>
      </div>
    </Sheet>
  );
}
// your votes, your place and who to catch: always on screen, under the top bar
function YouStrip({ game, viewer }) {
  const p = T.place(game, viewer); if (!p) return null;
  return (
    <button className="you-strip" onClick={() => openWhy({ topic: "place" })} aria-label="Your place. Why?">
      <span className="swatch" style={{ background: `var(--${p.party})` }} />
      <span className="yv"><b>{p.votes}</b> {p.votes === 1 ? "vote" : "votes"}</span><span className="yp">{p.text}</span><span className="yt">🪙{p.tokens}</span>
      <span className="yr">{T.strip(game, viewer)}</span><u>Why?</u>
    </button>
  );
}
function MyResults({ r }) {
  return (
    <div className="myres">
      <p className="big">{r.t}</p>
      {r.end && <p><b>{r.end}</b></p>}
      {!r.rows.length && <p>You had no card in play.</p>}
      {r.rows.map((x) => (
        <div key={x.sid} className="resrow">
          <div className="why-row">
            <b>{x.won ? "🏆 " : ""}{x.region}</b><span className="rv">+{x.votes}</span><Why a={x.why} label={x.region} />
          </div>
          {x.lines.map((l, i) => <p key={i}>{l}</p>)}
          {!x.won && <p className="who">{x.winner ? `${x.winner}${x.team ? ", your partner," : ""} won the State.` : "Nobody won the State."}</p>}
        </div>
      ))}
    </div>
  );
}
function NudgePhase({ game, pid, act, last }) {
  const [all, setAll] = useState(false);
  const p = game.players.find((x) => x.id === pid), c = T.caught(game, pid);
  const go = (a) => act(a, pid);
  if (c) return (
    <div className="nudge bad" id="nudge-phase">
      <h3>🚨 Caught at {c.region}!</h3>
      <button className="opt" disabled={!c.can} onClick={() => go({ t: "doubleDown" })}><span><b>Double Down</b><small>{c.can ? c.go : `Costs ${c.cost}. You have ${p.tokens}.`}</small></span><span className="opt-r">🪙{c.cost}</span></button>
      <div className="optrow"><button className="opt" onClick={() => go({ t: "withdraw" })}><span><b>Withdraw</b><small>{c.quit}</small></span></button><Why a={{ topic: "quit" }} label="Withdraw" /></div>
    </div>
  );
  if (last && last.withdrawn) return (
    <div className="nudge bad" id="nudge-phase">
      <h3>Withdrawn</h3>
      <p>You pulled your card out of <b>{last.region}</b> and gave up {last.lostVotes} vote{last.lostVotes === 1 ? "" : "s"}.</p>
      <button className="btn lg gold" onClick={() => go({ t: "continue" })}>Continue</button>
    </div>
  );
  const n = T.nudges(game, pid), show = all ? n.list : n.list.slice(0, 3);
  return (
    <div className="nudge" id="nudge-phase">
      <div className="why-row"><h3>Nudge a number by 1?</h3><Why a={{ topic: "pass" }} label="pass" /></div>
      {last && !last.caught && <p className="safe">✓ Safe! You rolled {last.roll}. {last.issueName}: {last.oldStance} → {last.newStance}.</p>}
      <p>{!n.list.length ? "No single nudge would win you more votes." : !n.can ? `A nudge costs ${n.cost}. You have ${p.tokens}.` : `${n.odds.t} (${n.odds.f}). You have ${p.tokens} token${p.tokens === 1 ? "" : "s"}.`}</p>
      {show.map((o, i) => (
        <div key={i} className="optrow">
          <button className="opt" disabled={!o.can} onClick={() => go({ t: "nudge", stateId: o.sid, issueIdx: o.idx, dir: o.dir })}>
            <span><b>{o.region}: {o.from} → {o.to}</b><small>{T.nudgeText(o)}{o.moved ? ` ${o.place}.` : ""}{o.lose > 0 ? ` Caught: up to −${o.lose}.` : ""}</small></span><span className="opt-r">🪙{o.cost}</span>
          </button>
          <Why a={{ topic: "nudge", sid: o.sid, idx: o.idx, dir: o.dir }} label={o.region} />
        </div>
      ))}
      {n.list.length > 3 && <button className="linkish" onClick={() => setAll(!all)}>{all ? "Show the best 3" : `Show all ${n.list.length}`}</button>}
      <button className="opt pass" onClick={() => go({ t: "nudgePass" })}><span><b>Pass</b><small>Keep your {p.tokens} token{p.tokens === 1 ? "" : "s"}. Done for the round.</small></span></button>
    </div>
  );
}
