import { useState, useEffect } from "react";

const DAY = 864e5, INT = [0, 1, 2, 4, 8, 16, 32];
const ROOMS = ["Front door", "Sofa", "Kitchen table", "Fridge", "Bed", "Desk", "Window", "Bathroom sink"];
const PROMPTS = [
  "Imagine it huge, glowing and covered in slime.",
  "Picture it exploding like confetti in your hand.",
  "Hear it shouting the answer in a tiny cartoon voice.",
  "Smell it: warm popcorn, burnt toast or fresh rain?",
  "See your best friend wearing it at a wedding.",
];
const TIPS = [
  ["Understand first", "Add card asks you to confirm you understand before saving."],
  ["Link it", "Every card has a crazy link field. Tap Crazy idea for a nudge."],
  ["Sleep on it", "Bedtime look replays today’s cards before you sleep."],
  ["Self-test", "Review hides the answer until you try recalling it."],
  ["Distributed practice", "Right answers return in 1, 2, 4, 8, 16, 32 days. Misses return within the hour."],
  ["Write it out", "Type or write your answer before revealing."],
  ["Mnemonics and groups", "Acronym helper builds initials from your list (GRHM → graham cracker)."],
  ["Talk to yourself", "Tap Say it to hear the answer, then repeat it out loud."],
  ["Exercise", "Move break gives you a 30 second burst before studying."],
  ["Interleaving", "Reviews alternate topics so you never grind one subject."],
  ["Images and five senses", "Give each card an emoji, then smell, hear and feel it in your mind."],
  ["Memory palace", "Place items in rooms, then walk through and test yourself."],
  ["Songs and jingles", "Make a tune for tricky lists, then put the lyrics in the link field."],
];

const today = () => new Date().toDateString();

function seed() {
  const n = Date.now() - DAY, t = today();
  const base = [
    ["Capital of Louisiana?", "Baton Rouge", "Geography", "🔴", "Picture a girl named Louise twirling a red baton. Smell the rain, hear the drums."],
    ["Water boils at sea level at what °F?", "212", "Science", "🌊", "Throw your phone (212-…) into a boiling ocean."],
    ["Order of operations (PEMDAS)?", "Parentheses, Exponents, Multiply, Divide, Add, Subtract", "Math", "🧮", "Please Excuse My Dear Aunt Sally"],
    ["Four plants: garlic, rose, hawthorn, mustard", "Garlic, Rose, Hawthorn, Mustard", "Biology", "🍪", "GRHM sounds like a GRAHAM cracker. Picture it dusted with garlic."],
  ];
  return {
    cards: base.map((c, i) => ({ id: n + i, q: c[0], a: c[1], topic: c[2], emoji: c[3], link: c[4], box: 0, due: n, made: t })),
    palace: [], streak: 0, last: "",
  };
}

function load() {
  try { const r = localStorage.getItem("mpd1"); if (r) return JSON.parse(r); } catch {}
  return seed();
}

function interleave(list) {
  const pool = [...list].sort(() => Math.random() - 0.5), out = [];
  let last = "";
  while (pool.length) {
    let i = pool.findIndex((c) => c.topic !== last);
    if (i < 0) i = 0;
    const c = pool.splice(i, 1)[0];
    out.push(c); last = c.topic;
  }
  return out;
}

const speak = (t) => {
  try { const u = new SpeechSynthesisUtterance(t); speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {}
};

const emptyForm = { q: "", a: "", topic: "", emo: "", link: "", und: false };

export default function App() {
  const [S, setS] = useState(load);
  const [tab, setTab] = useState("today");
  const [sess, setSess] = useState(null);
  const [walk, setWalk] = useState(null);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [mine, setMine] = useState("");
  const [room, setRoom] = useState(ROOMS[0]);
  const [pit, setPit] = useState("");
  const [sec, setSec] = useState(0);

  useEffect(() => { try { localStorage.setItem("mpd1", JSON.stringify(S)); } catch {} }, [S]);
  useEffect(() => {
    if (sec <= 0) return;
    const id = setTimeout(() => {
      setSec(sec - 1);
      setMsg(sec - 1 > 0 ? `Move! ${sec - 1} seconds left. Cardio or weights both help memory.` : "Nice work. Your brain is primed. Start a review.");
    }, 1000);
    return () => clearTimeout(id);
  }, [sec]);

  const due = S.cards.filter((c) => c.due <= Date.now());
  const go = (t) => { setTab(t); setSess(null); setWalk(null); };
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function bumpStreak(s) {
    const t = today();
    if (s.last === t) return s;
    const y = new Date(Date.now() - DAY).toDateString();
    return { ...s, streak: s.last === y ? s.streak + 1 : 1, last: t };
  }

  function start(mode) {
    const q = mode === "sleep" ? S.cards.filter((c) => c.made === today() || c.seen === today()) : interleave(due);
    if (!q.length) {
      setMsg(mode === "sleep" ? "Nothing from today yet. Add or review a few cards first." : "All caught up. New cards unlock a few hours after you add them, so your brain can rest first.");
      return;
    }
    setMsg(""); setMine(""); setSess({ mode, ids: q.map((c) => c.id), i: 0, show: false, hint: false, done: 0 });
  }

  function advance(done) {
    const i = sess.i + 1;
    if (i >= sess.ids.length) {
      setSess(null);
      setMsg(`Session done. ${done} cards reviewed. Sleep on it tonight: try the bedtime look.`);
    } else { setMine(""); setSess({ ...sess, i, show: false, hint: false, done }); }
  }

  function grade(g) {
    const id = sess.ids[sess.i];
    setS((s) => bumpStreak({
      ...s,
      cards: s.cards.map((c) => {
        if (c.id !== id) return c;
        const box = g === "ok" ? Math.min(c.box + 1, 6) : g === "mid" ? Math.max(c.box, 1) : 0;
        const due = g === "bad" ? Date.now() + 36e5 : Date.now() + INT[box] * DAY;
        return { ...c, box, due, seen: today() };
      }),
    }));
    advance(sess.done + 1);
  }

  function acro() {
    const items = form.a.split(",").map((x) => x.trim()).filter(Boolean);
    if (items.length < 2) return alert("Type 2 or more items separated by commas in the answer box.");
    setF("link", `Acronym ${items.map((x) => x[0].toUpperCase()).join("")}. Turn it into a word or sentence and picture it vividly.`);
  }

  function addCard() {
    if (!form.q.trim() || !form.a.trim()) return alert("Fill in both the question and the answer.");
    if (!form.und) return alert("Tick the box once you understand it. Understanding comes before memorizing.");
    setS((s) => ({
      ...s,
      cards: [...s.cards, { id: Date.now(), q: form.q.trim(), a: form.a.trim(), topic: form.topic.trim() || "General", emoji: form.emo.trim() || "💡", link: form.link.trim(), box: 0, due: Date.now() + 3 * 36e5, made: today() }],
    }));
    setForm(emptyForm); setTab("today");
    setMsg("Saved. It unlocks for self-testing in about 3 hours. Say it out loud once now.");
  }

  function startWalk() {
    if (!S.palace.length) return;
    const l = ROOMS.flatMap((r) => S.palace.filter((p) => p.room === r));
    setWalk({ l, i: 0, show: false });
  }

  let body;
  if (tab === "today") {
    if (sess) {
      const c = S.cards.find((x) => x.id === sess.ids[sess.i]);
      const sl = sess.mode === "sleep";
      body = (
        <>
          <div className="card">
            <div className="mu">{sess.i + 1} of {sess.ids.length} · <span className="chip">{c.topic}</span>{sl && " · bedtime look"}</div>
            <div className="bar"><i style={{ width: `${(sess.i / sess.ids.length) * 100}%` }} /></div>
            <div className="q">{c.q}</div>
            {sl ? (
              <>
                <div className="big">{c.emoji}</div><div className="a">{c.a}</div>
                <p className="mu c">{c.link}</p>
                <p className="mu c">Say it out loud. Picture it with all five senses.</p>
                <div className="row"><button className="alt" onClick={() => speak(c.a)}>🔊 Hear it</button><button onClick={() => advance(sess.done)}>Next</button></div>
              </>
            ) : !sess.show ? (
              <>
                <label>Say it aloud or write it first (no peeking)</label>
                <textarea rows="2" value={mine} onChange={(e) => setMine(e.target.value)} placeholder="Your answer from memory…" />
                {sess.hint && (<><div className="big">{c.emoji}</div><p className="mu c">{c.link}</p></>)}
                <div className="row"><button className="alt" onClick={() => setSess({ ...sess, hint: true })}>💡 Hint</button><button onClick={() => setSess({ ...sess, show: true })}>Reveal</button></div>
              </>
            ) : (
              <>
                <div className="big">{c.emoji}</div><div className="a">{c.a}</div>
                <p className="mu c">{c.link}</p>
                <div className="row"><button className="alt" onClick={() => speak(c.a)}>🔊 Say it</button></div>
                <p className="mu c">How did you do?</p>
                <div className="row">
                  <button className="bad" onClick={() => grade("bad")}>Missed</button>
                  <button className="warm" onClick={() => grade("mid")}>Almost</button>
                  <button className="ok" onClick={() => grade("ok")}>Got it</button>
                </div>
              </>
            )}
          </div>
          <button className="alt" style={{ width: "100%" }} onClick={() => setSess(null)}>End session</button>
        </>
      );
    } else {
      body = (
        <>
          <div className="top"><h1>Mind Palace</h1><span className="pill">🔥 {S.streak}</span></div>
          <div className="card">
            <h2>{due.length ? `${due.length} card${due.length > 1 ? "s" : ""} ready` : "You’re all caught up"}</h2>
            <p className="mu">Reviews mix topics (interleaving) and come back on a widening schedule (spaced repetition).</p>
            <div className="row"><button onClick={() => start("review")}>▶ Start review</button><button className="alt" onClick={() => start("sleep")}>🌙 Bedtime look</button></div>
          </div>
          {msg && <div className="card"><b>{msg}</b></div>}
          <div className="card"><h3>Warm up your brain</h3><p className="mu">Exercise grows memory-related neurons. 30 seconds counts.</p>
            <button className="warm" onClick={() => { setSec(30); setMsg("Move! 30 seconds. Jumping jacks or squats."); }}>🏃 Move break</button></div>
          <div className="card"><h3>Your cards ({S.cards.length})</h3>
            {S.cards.length ? S.cards.map((c) => (
              <div className="item" key={c.id}>
                <span>{c.emoji} {c.q}<br /><span className="mu">{c.topic} · level {c.box}</span></span>
                <button className="alt" aria-label="Delete card" onClick={() => setS((s) => ({ ...s, cards: s.cards.filter((x) => x.id !== c.id) }))}>✕</button>
              </div>
            )) : <p className="mu">No cards yet. Tap Add to make your first.</p>}
          </div>
        </>
      );
    }
  } else if (tab === "add") {
    body = (
      <>
        <div className="top"><h1>New card</h1></div>
        <div className="card">
          <label>Question or prompt</label><input value={form.q} onChange={(e) => setF("q", e.target.value)} placeholder="Capital of Louisiana?" />
          <label>Answer (use commas for lists)</label><input value={form.a} onChange={(e) => setF("a", e.target.value)} placeholder="Baton Rouge" />
          <label>Topic (used for mixing)</label><input value={form.topic} onChange={(e) => setF("topic", e.target.value)} placeholder="Geography" />
          <label>Memorable image (an emoji)</label><input value={form.emo} onChange={(e) => setF("emo", e.target.value)} placeholder="🔴" maxLength={4} />
          <label>Crazy link or mnemonic</label>
          <textarea rows="3" value={form.link} onChange={(e) => setF("link", e.target.value)} placeholder="Connect it to something you know. Make it silly, use all five senses." />
          <div className="row"><button className="alt" onClick={acro}>🔤 Acronym helper</button><button className="alt" onClick={() => setF("link", PROMPTS[Math.floor(Math.random() * PROMPTS.length)])}>🎲 Crazy idea</button></div>
          <p><label><input type="checkbox" style={{ width: "auto", margin: "0 8px 0 0" }} checked={form.und} onChange={(e) => setF("und", e.target.checked)} />I understand this and I’ve said it out loud.</label></p>
          <button style={{ width: "100%" }} onClick={addCard}>Save card</button>
        </div>
      </>
    );
  } else if (tab === "palace") {
    if (walk) {
      const p = walk.l[walk.i];
      body = (
        <>
          <div className="top"><h1>Memory palace</h1></div>
          <div className="card">
            <div className="mu">Stop {walk.i + 1} of {walk.l.length}</div>
            <div className="q">📍 {p.room}</div>
            <p className="mu c">Close your eyes and see this spot. What did you leave here?</p>
            {walk.show && <div className="a">{p.item}</div>}
            {walk.show
              ? <button style={{ width: "100%" }} onClick={() => walk.i + 1 >= walk.l.length ? setWalk(null) : setWalk({ ...walk, i: walk.i + 1, show: false })}>Next stop</button>
              : <button style={{ width: "100%" }} onClick={() => setWalk({ ...walk, show: true })}>Reveal</button>}
          </div>
          <button className="alt" style={{ width: "100%" }} onClick={() => setWalk(null)}>Leave palace</button>
        </>
      );
    } else {
      body = (
        <>
          <div className="top"><h1>Memory palace</h1></div>
          <div className="card">
            <p className="mu">Picture your home. Drop each item in a room as a wild image, like a cracked egg dripping off the table.</p>
            <label>Place</label><select value={room} onChange={(e) => setRoom(e.target.value)}>{ROOMS.map((r) => <option key={r}>{r}</option>)}</select>
            <label>Item to remember</label><input value={pit} onChange={(e) => setPit(e.target.value)} placeholder="Apples" />
            <div className="row">
              <button onClick={() => { if (pit.trim()) { setS((s) => ({ ...s, palace: [...s.palace, { room, item: pit.trim() }] })); setPit(""); } }}>Place it</button>
              <button className="alt" onClick={startWalk}>🚶 Walk through</button>
            </div>
          </div>
          <div className="card">
            {S.palace.length ? S.palace.map((p, i) => (
              <div className="item" key={i}><span><b>{p.room}</b>: {p.item}</span>
                <button className="alt" aria-label="Remove" onClick={() => setS((s) => ({ ...s, palace: s.palace.filter((_, j) => j !== i) }))}>✕</button></div>
            )) : <p className="mu">Your palace is empty.</p>}
          </div>
        </>
      );
    }
  } else {
    body = (
      <>
        <div className="top"><h1>Techniques</h1></div>
        <div className="card"><p className="mu">You don’t need all of them. Try a few and keep what works.</p>
          {TIPS.map((t) => <details key={t[0]}><summary>{t[0]}</summary><p className="mu">{t[1]}</p></details>)}
        </div>
      </>
    );
  }

  return (
    <>
      <main>{body}</main>
      <nav>
        {[["today", "🏠", "Today"], ["add", "➕", "Add"], ["palace", "🏰", "Palace"], ["tips", "🧠", "Tips"]].map(([k, e, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)}><span>{e}</span>{l}</button>
        ))}
      </nav>
    </>
  );
}
