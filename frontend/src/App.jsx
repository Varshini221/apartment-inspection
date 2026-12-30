import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Home, ClipboardList, LogOut, ArrowLeftRight, FileText, ArrowRight, Calendar, Check, Camera, Mic, Sofa, Bath, Bed, WashingMachine, Fence, CookingPot, Sparkles, Wrench, Printer } from "lucide-react";
import "./styles.css";

const icons = { Entrance: LogOut, "Living room": Sofa, Kitchen: CookingPot, Bathroom: Bath, Bedroom: Bed, "Laundry closet": WashingMachine, Balcony: Fence };
const words = ["", "Unsafe", "Poor", "Fair", "Good", "Excellent"];
const tabs = [["Move-in", ClipboardList], ["Move-out", LogOut], ["Changes", ArrowLeftRight], ["Report", FileText]];
const Pill = ({ n }) => <span className={`pill r${n || 0}`}>{n ? `${n} · ${words[n]}` : "Not rated"}</span>;
const Head = ({ room, sub }) => { const I = icons[room]; return <div className="row"><i className="ico big"><I /></i><div><h2>{room}</h2><p>{sub}</p></div></div>; };
const Photo = ({ src, label, date }) => <figure>{src ? <img src={src} alt={`${label} photo`} /> : <div className="empty"><Camera />No photo recorded</div>}<figcaption><b>{label}</b><span>{date}</span></figcaption></figure>;

async function api(url, method = "GET", body) {
  const form = body instanceof FormData;
  const res = await fetch("/api" + url, { method, body: form ? body : body && JSON.stringify(body), headers: body && !form ? { "Content-Type": "application/json" } : {} });
  if (res.status === 502) throw new Error("AI-based suggestions are currently unavailable.");
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || "Is the backend running?");
  return res.json();
}

function Webcam({ onPhoto, onClose }) {
  const video = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stream, closed = false;
    navigator.mediaDevices.getUserMedia({ video: true }).then(s => {
      if (closed) return s.getTracks().forEach(t => t.stop());
      stream = s; video.current.srcObject = s;
    }).catch(() => setError("Camera unavailable. Allow camera access or choose a file."));
    return () => { closed = true; stream?.getTracks().forEach(t => t.stop()); };
  }, []);
  const snap = () => {
    const v = video.current, c = document.createElement("canvas");
    if (!v.videoWidth) return;
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    c.toBlob(b => { onPhoto(new File([b], "camera.jpg", { type: "image/jpeg" })); onClose(); }, "image/jpeg");
  };
  return <div className="cam">{error ? <p>{error}</p> : <video ref={video} autoPlay playsInline muted />}
    <div className="row">{!error && <button className="btn primary" onClick={snap}><Camera />Capture</button>}<button className="btn" onClick={onClose}>Cancel</button></div></div>;
}

function Form({ x, run }) {
  const [rating, setRating] = useState(x.rating ?? null);
  const [tips, setTips] = useState("");
  const [note, setNote] = useState(x.note || "");
  const speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const [hearing, setHearing] = useState("");
  const [busy, setBusy] = useState(false);
  const [cam, setCam] = useState(false);
  const add = text => setNote(n => n.includes(text) ? n : `${n} ${text}`.trim());
  const rec = useRef(null);
  const listen = () => {
    if (rec.current) return rec.current.stop();
    const s = new speech(), before = note.trim();
    let text = "", failed = "";
    s.lang = "en-CA";
    s.continuous = true;
    s.interimResults = false;
    s.onresult = e => {
      text = Array.from(e.results, r => r[0].transcript.trim()).join(" ");
      setNote(`${before} ${text}`.trim());
    };
    s.onerror = e => { failed = e.error; };
    s.onend = async () => {
      rec.current = null;
      setBusy(false);
      if (!text) return setHearing(failed && failed !== "no-speech" ? "Voice note unavailable. Check microphone access." : "Nothing heard. Try again.");
      setHearing("Working…");
      try {
        const r = await api("/voice", "POST", { text });
        setNote(`${before} ${r.note}`.trim());
        setHearing("Check the rating and note, then save.");
      } catch { setHearing("AI-based suggestions are currently unavailable. Your note was kept."); }
    };
    rec.current = s;
    setBusy(true);
    setHearing("Listening… tap Stop when you finish.");
    s.start();
  };
  useEffect(() => () => rec.current?.abort(), []);
  const empty = !rating && !note.trim();
  const saved = !empty && x.rating === rating && (x.note || "") === note;
  const clearing = empty && x.rating !== undefined;
  const [menu, setMenu] = useState(false);
  const phoneCamera = useRef(null);
  const takePhoto = () => {
    setMenu(false);
    if (window.matchMedia("(pointer: coarse)").matches || !navigator.mediaDevices) phoneCamera.current.click();
    else setCam(true);
  };
  useEffect(() => {
    if (clearing) run(() => api(`/items/${x.id}`, "PUT", { rating: null, note: "" }), "Item cleared.");
  }, [clearing]);
  const upload = (when, file) => { if (!file) return; const f = new FormData(); f.append("file", file); run(() => api(`/items/${x.id}/photo/${when}`, "POST", f), "Photo saved."); };
  return <>
    <hr /><p>Move-in rating: <Pill n={x.before} /></p>
    <h4>Move-out rating</h4>
    <div className="ratings">{[1, 2, 3, 4, 5].map(n => <button key={n} className={rating === n ? "on" : ""} onClick={() => setRating(rating === n ? null : n)}>{n}</button>)}</div>
    <div className="between"><span>1 is unsafe · 5 is excellent</span><button className={"link" + (rating === 0 ? " on" : "")} onClick={() => setRating(rating === 0 ? null : 0)}>Not checked</button></div>
    <div className="between"><h4>Condition notes</h4>{speech && <button className="btn" onClick={listen}><Mic />{busy ? "Stop" : "Voice note"}</button>}</div>
    {hearing && <p>{hearing}</p>}<textarea value={note} onChange={e => setNote(e.target.value)} placeholder="What looks or works differently?" />
    <h4>Photo evidence</h4>
    {x.photos.in && !x.photos.out && <p><b>This item has a move-in photo.</b> Add a move-out photo to compare. (Optional)</p>}
    {[["out", "Add move-out photo", "Take or upload a photo"]].map(([w, title, t]) => <div key={w}>
      <label className="drop" onClick={w === "out" ? e => { if (e.target.tagName !== "INPUT") { e.preventDefault(); setMenu(m => !m); } } : undefined}><Camera /><div><b>{title}</b><br />{x.photos[w] ? "Photo added ✓" : `${t} (JPEG, PNG, or WebP)`}</div><input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={e => { upload(w, e.target.files[0]); e.target.value = ""; }} /></label>
      {w === "out" && menu && <div className="menu"><button onClick={takePhoto}>Take photo</button><button onClick={e => { setMenu(false); e.currentTarget.closest(".menu").parentElement.querySelector("input").click(); }}>Upload photo</button></div>}
      {w === "out" && <input ref={phoneCamera} type="file" hidden accept="image/*" capture="environment" onChange={e => { upload("out", e.target.files[0]); e.target.value = ""; }} />}
      {w === "out" && cam && <Webcam onPhoto={f => upload("out", f)} onClose={() => setCam(false)} />}
      {x.photos[w] && <div className="shot"><img className="thumb" src={x.photos[w]} alt={title} /><button aria-label="Delete photo" onClick={() => run(() => api(`/items/${x.id}/photo/${w}`, "DELETE"), "Photo deleted.")}>✕</button></div>}
    </div>)}
    {x.photos.in && x.photos.out && <><button className="btn wide" onClick={() => { setTips("Comparing…"); api(`/items/${x.id}/compare`, "POST").then(r => setTips(r.text)).catch(e => setTips(e.message)); }}><Sparkles />Compare with move-in</button><p>{tips}</p></>}
    <button className={"btn primary wide" + (saved ? " saved" : "")} disabled={saved || empty} onClick={() => run(() => api(`/items/${x.id}`, "PUT", { rating, note }), "Changes saved.")}>{saved && <Check />}{saved ? "Saved" : "Save item"}</button>
  </>;
}

function Change({ x, run }) {
  const [label, setLabel] = useState("");
  const value = label || x.final || x.ai || "";
  return <section className="card">
    <div className="between"><div><p>{x.room}</p><h3>{x.name}</h3></div><span className="pill r3">{x.status}</span></div>
    <p><Pill n={x.before} /> → <Pill n={x.rating} /></p>
    <Photo src={x.photos.in} label="Move-in" date="Sep 1, 2024" /><Photo src={x.photos.out} label="Move-out" date="Dec 15, 2026" />
    <p><b>Move-in:</b> {x.inNote || "No note"}</p><p><b>Move-out:</b> {x.note || "No note"}</p>
    {x.status === "Worsened" && <div className="ai">
      <div className="row"><Sparkles /><b>AI-based suggestion</b><span className="pill r4">{x.ai || (x.unclear ? "No suggestion" : "Waiting")}</span></div>
      {x.reason && <p>{x.reason}{x.check && <b> Needs a closer look.</b>}</p>}
      <h4>Manager’s final label</h4>
      <div className="row"><select value={value} onChange={e => setLabel(e.target.value)}><option value="" disabled>Choose</option>{["Normal wear", "Damage", "Maintenance"].map(l => <option key={l}>{l}</option>)}</select>
        <button className="btn" disabled={!value} onClick={() => run(() => api(`/items/${x.id}/label`, "PUT", { label: value }), "Label confirmed.")}>{x.final === value ? "Confirmed ✓" : "Confirm label"}</button></div>
    </div>}
  </section>;
}

function ask(message) {
  return new Promise(resolve => {
    const d = document.createElement("dialog");
    d.className = "ask";
    d.innerHTML = '<p></p><div class="row"><button class="btn">Cancel</button><button class="btn primary">Delete</button></div>';
    d.querySelector("p").textContent = message;
    const [no, yes] = d.querySelectorAll("button");
    no.onclick = () => d.close();
    yes.onclick = () => d.close("yes");
    d.onclose = () => { d.remove(); resolve(d.returnValue === "yes"); };
    document.body.append(d);
    d.showModal();
  });
}

function App() {
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState(0);
  const [room, setRoom] = useState("Kitchen");
  const [id, setId] = useState(null);
  const [filter, setFilter] = useState("Changed");
  const [msg, setMsg] = useState("");
  const [final, setFinal] = useState(false);
  const [zoom, setZoom] = useState(null);
  const open = e => { if (e.target.tagName === "IMG") setZoom(e.target.src); };
  const urgent = x => x.urgent ?? x.rating <= 1;
  const todo = items.filter(x => x.final === "Maintenance").sort((a, b) => !!a.done - !!b.done || urgent(b) - urgent(a) || a.rating - b.rating);
  const load = () => api("/items").then(setItems);
  const run = async (fn, ok = "") => { try { await fn(); await load(); setMsg(ok); setFinal(false); } catch (e) { setMsg(e.message); } };
  useEffect(() => { load().catch(e => setMsg(e.message)); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 2000); return () => clearTimeout(t); }, [msg]);
  const go = n => { setTab(n); setMsg(""); window.scrollTo(0, 0); if (n === 2) { setMsg("Getting AI suggestions…"); run(() => api("/suggest", "POST")); } };

  const rooms = [...new Set(items.map(x => x.room))];
  const here = items.filter(x => x.room === room);
  const item = here.find(x => x.id === id) || here[0];
  const done = x => x.rating !== undefined;
  const review = x => x.status === "Worsened" && !x.final;
  const filters = { Changed: x => ["Worsened", "Improved"].includes(x.status), "Needs review": review, "Can't compare": x => x.status === "Can't compare", "All items": () => true };
  const ready = items.length > 0 && items.every(done) && !items.some(review);
  const titles = [["Move-in record", "Review the original condition of each room before starting your move-out walkthrough."], ["Move-out inspection", "Walk through the apartment, rate each item, and add notes and photos as you go."], ["Review changes", "Compare both inspections and confirm or correct the suggested labels."], ["Inspection report", "A room-by-room record of the two inspections, the manager’s decisions, and what needs attention."]];

  return <>
    <header><div className="row"><i className="logo"><Home /></i><h1>INSPEC</h1></div>
      <nav>{tabs.map(([t, I], n) => <button key={t} className={tab === n ? "on" : ""} onClick={() => go(n)}><I />{t}</button>)}</nav></header>
    <main onClick={open}>
      <div className="step">INSPECTION STEP 0{tab + 1} / 04</div><h1 className="title">{titles[tab][0]}</h1><p>{titles[tab][1]}</p>
      {tab === 0 && <button className="btn primary" onClick={() => go(1)}>Go to move-out<ArrowRight /></button>}
      {tab === 1 && <button className="btn" onClick={() => go(2)}>Review changes<ArrowRight /></button>}
      {tab === 2 && <button className="btn primary" onClick={() => go(3)}>View report<ArrowRight /></button>}
      {tab === 3 && <button className="btn" onClick={() => window.print()}><Printer />Print / Save PDF</button>}
      {msg && <div className="note" role="status">{msg}</div>}

      {tab === 0 && <>
        <div className="banner"><i className="ico"><Calendar /></i><div><b>Original inspection</b><br />Sep 1, 2024 · Maple Court, Apt 210<br /><span className="tag">✓ Baseline loaded</span></div></div>
        <section className="card"><div className="between"><h3>Rooms</h3><span className="tag">{rooms.length} rooms</span></div>
          <div className="grid">{rooms.map(r => { const I = icons[r]; return <button key={r} className={r === room ? "on" : ""} onClick={() => setRoom(r)}><i className="ico"><I /></i><span><b>{r}</b><br />{items.filter(x => x.room === r).length} items</span></button>; })}</div></section>
        {item && <section className="card"><Head room={room} sub="Condition at move-in" /><span className="tag">{here.length} checklist items</span>
          <figure className="overview"><img src={`/rooms/${room.toLowerCase().replaceAll(" ", "-")}.jpg`} alt="" key={room} onError={e => e.target.parentElement.style.display = "none"} /><figcaption><span>{room} overview</span><span>Sep 1, 2024</span></figcaption></figure>
          <h3>Condition checklist</h3><div className="list">{here.map(x => <div key={x.id}><div className="between"><b>{x.name} {x.photos.in && <Camera />}</b><Pill n={x.before} /></div><p>{x.age}<br />{x.inNote || "—"}</p>
          {x.photos.in
  ? <div className="shot"><img className="thumb" src={x.photos.in} alt="Move-in" /><button aria-label="Delete photo" onClick={async () => { if (await ask("Are you sure you want to delete this photo?")) run(() => api(`/items/${x.id}/photo/in`, "DELETE"), "Photo deleted."); }}>✕</button></div>
  : <label className="btn"><Camera />Add move-in photo<input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={e => { const file = e.target.files[0]; if (!file) return; const f = new FormData(); f.append("file", file); run(() => api(`/items/${x.id}/photo/in`, "POST", f), "Photo saved."); }} /></label>}</div>)}</div></section>}
      </>}

      {tab === 1 && item && <>
        <div className="banner"><i className="ico"><LogOut /></i><div><b>{items.filter(done).length} of {items.length} items recorded</b><br />{rooms.filter(r => items.filter(x => x.room === r).every(done)).length} of {rooms.length} rooms completed</div></div>
        <section className="card"><div className="between"><h3>Rooms</h3><span className="tag">{rooms.length} rooms</span></div>
          <select value={room} onChange={e => { setRoom(e.target.value); setId(null); }}>{rooms.map(r => { const list = items.filter(x => x.room === r); return <option key={r} value={r}>{r} · {list.filter(done).length}/{list.length} saved</option>; })}</select></section>
        <section className="card"><Head room={room} sub="Move-out checklist" /><h4>Item to inspect</h4>
          <select value={item.id} onChange={e => { setId(+e.target.value); setMsg(""); }}>{here.map(x => <option key={x.id} value={x.id}>{x.name}{done(x) ? " ✓" : ""}</option>)}</select>
          <Form key={item.id} x={item} run={run} /></section>
      </>}

      {tab === 2 && <>
        <div className="banner"><i className="ico"><ArrowLeftRight /></i><div><b>{items.filter(review).length} labels need review</b><br />The property manager makes the final call.</div></div>
        <div className="chips">{Object.entries(filters).map(([k, f]) => <button key={k} className={"btn" + (filter === k ? " on" : "")} onClick={() => setFilter(k)}>{k} <span className="tag">{items.filter(f).length}</span></button>)}</div>
        {items.filter(filters[filter]).map(x => <Change key={x.id} x={x} run={run} />)}
      </>}

      {tab === 3 && <>
        <p className="printonly">Move-in: Sep 1, 2024. Move-out: Dec 15, 2026. 835 days apart.</p>
        <div className="banner"><i className="ico"><FileText /></i><div><b>{final ? "Final" : "Draft"} inspection report</b><br />Maple Court · Apt 210</div></div>
        <section className="card noprint"><h3>Finalize the report</h3><p>Record every item and confirm all suggested labels before finalizing.</p><button className="btn primary" disabled={!ready} onClick={() => setFinal(true)}>Finalize report</button></section>
        <section className="card todo"><h3><Wrench /> Maintenance to-do</h3>
          {todo.map(x => <label key={x.id}><input type="checkbox" checked={!!x.done} onChange={e => run(() => api(`/items/${x.id}/done`, "PUT", { done: e.target.checked }))} />
            <div><b>{x.name} · {x.room}</b><p>{x.note || x.reason}</p></div><span className="pill r3">{x.done ? "Done" : urgent(x) ? "Urgent" : "Routine"}</span></label>)}
          {!todo.length && <p>Items appear here when the manager confirms a Maintenance label.</p>}</section>
        {rooms.map(r => { const I = icons[r]; return <section className="card" key={r}><h3><I /> {r}</h3><div className="report">{items.filter(x => x.room === r).map(x => <div key={x.id}>
          <div className="between"><b>{x.name}</b><span className="tag">{x.final || (review(x) ? "Needs review" : x.status)}</span></div>
          <p><b>Move-in:</b> {x.before ?? "Not rated"}{x.inNote && ` · ${x.inNote}`} → <b>Move-out:</b> {x.rating || "Not rated"}{x.note && ` · ${x.note}`}</p>
          {(x.photos.in || x.photos.out) && <><Photo src={x.photos.in} label="Move-in" date="Sep 1, 2024" /><Photo src={x.photos.out} label="Move-out" date="Dec 15, 2026" /></>}</div>)}</div></section>; })}
      </>}
      <footer>INSPEC · Property inspections<br />Maple Court / Apt 210</footer>
    </main>
    {zoom && <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setZoom(null)}><div><button aria-label="Close photo" autoFocus onClick={() => setZoom(null)}>✕</button><img src={zoom} alt="Full size" /></div></div>}
  </>;
}
createRoot(document.getElementById("root")).render(<App />);
