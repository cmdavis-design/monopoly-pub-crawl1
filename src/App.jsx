import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import QRCode from "qrcode";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const PIECES = ["🚗", "🐶", "🎩", "🚢", "👞", "🛒", "🐈", "🪙", "🚕", "🦆", "🚂", "🏎️", "🐧", "🚌", "🚁", "🛵"];

const LOCATIONS = [
  { id: "old-kent-road", name: "Old Kent Road", colour: "#7c2d12", text: "#ffffff", group: "Brown" },
  { id: "whitechapel-road", name: "Whitechapel Road", colour: "#7c2d12", text: "#ffffff", group: "Brown" },
  { id: "the-angel-islington", name: "The Angel Islington", colour: "#7dd3fc", text: "#0f172a", group: "Light Blue" },
  { id: "euston-road", name: "Euston Road", colour: "#7dd3fc", text: "#0f172a", group: "Light Blue" },
  { id: "pentonville-road", name: "Pentonville Road", colour: "#7dd3fc", text: "#0f172a", group: "Light Blue" },
  { id: "pall-mall", name: "Pall Mall", colour: "#ec4899", text: "#ffffff", group: "Pink" },
  { id: "whitehall", name: "Whitehall", colour: "#ec4899", text: "#ffffff", group: "Pink" },
  { id: "northumberland-avenue", name: "Northumberland Avenue", colour: "#ec4899", text: "#ffffff", group: "Pink" },
  { id: "bow-street", name: "Bow Street", colour: "#f97316", text: "#ffffff", group: "Orange" },
  { id: "marlborough-street", name: "Marlborough Street", colour: "#f97316", text: "#ffffff", group: "Orange" },
  { id: "vine-street", name: "Vine Street", colour: "#f97316", text: "#ffffff", group: "Orange" },
  { id: "strand", name: "Strand", colour: "#dc2626", text: "#ffffff", group: "Red" },
  { id: "fleet-street", name: "Fleet Street", colour: "#dc2626", text: "#ffffff", group: "Red" },
  { id: "trafalgar-square", name: "Trafalgar Square", colour: "#dc2626", text: "#ffffff", group: "Red" },
  { id: "leicester-square", name: "Leicester Square", colour: "#facc15", text: "#0f172a", group: "Yellow" },
  { id: "coventry-street", name: "Coventry Street", colour: "#facc15", text: "#0f172a", group: "Yellow" },
  { id: "piccadilly", name: "Piccadilly", colour: "#facc15", text: "#0f172a", group: "Yellow" },
  { id: "regent-street", name: "Regent Street", colour: "#16a34a", text: "#ffffff", group: "Green" },
  { id: "oxford-street", name: "Oxford Street", colour: "#16a34a", text: "#ffffff", group: "Green" },
  { id: "bond-street", name: "Bond Street", colour: "#16a34a", text: "#ffffff", group: "Green" },
  { id: "park-lane", name: "Park Lane", colour: "#1e40af", text: "#ffffff", group: "Dark Blue" },
  { id: "mayfair", name: "Mayfair", colour: "#1e40af", text: "#ffffff", group: "Dark Blue" }
];

const BOARD_ORDER = LOCATIONS.map((location) => location.id);
const SCORE_LOCATIONS = LOCATIONS;
const LOCATIONS_BY_ID = Object.fromEntries(LOCATIONS.map((location) => [location.id, location]));

function money(value) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(Number(value || 0));
}

function stars(value) {
  const rating = Math.round(Number(value || 0));
  return "★★★★★".slice(0, rating) + "☆☆☆☆☆".slice(0, 5 - rating);
}

function byBestRatingThenCheapest(a, b) {
  if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
  return a.totalPrice - b.totalPrice;
}

export default function App() {
  const [players, setPlayers] = useState([]);
  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [currentPlayerId, setCurrentPlayerId] = useState(localStorage.getItem("currentPlayerId") || "");
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState("old-kent-road");
  const [pubName, setPubName] = useState("");
  const [drink, setDrink] = useState("");
  const [rating, setRating] = useState("5");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [search, setSearch] = useState("");
  const [areaSort, setAreaSort] = useState("rating");
  const [qrCodeUrl, setQrCodeUrl] = useState("");

  const shareUrl = typeof window !== "undefined" ? window.location.origin : "";
  const currentPlayer = players.find((player) => player.id === currentPlayerId);
  const usedEmojis = players.map((player) => player.emoji);
  const currentPlayerScores = scores.filter((score) => score.player_id === currentPlayerId);
  const currentPlayerScoredLocationIds = new Set(currentPlayerScores.map((score) => score.location_id));
  const alreadyScoredSelectedLocation = Boolean(currentPlayer && currentPlayerScoredLocationIds.has(selectedLocationId));

  useEffect(() => {
    loadData();
    const interval = window.setInterval(loadData, 5000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (currentPlayerId) localStorage.setItem("currentPlayerId", currentPlayerId);
  }, [currentPlayerId]);

  useEffect(() => {
    if (!shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 260,
      color: {
        dark: "#0f172a",
        light: "#ffffff"
      }
    }).then(setQrCodeUrl).catch(() => setQrCodeUrl(""));
  }, [shareUrl]);

  async function loadData() {
    setLoading(true);
    const [playersResult, scoresResult] = await Promise.all([
      supabase.from("players").select("*").order("created_at", { ascending: true }),
      supabase.from("scores").select("*").order("created_at", { ascending: false })
    ]);

    if (playersResult.error || scoresResult.error) {
      setMessage(playersResult.error?.message || scoresResult.error?.message || "Could not load data.");
    } else {
      setPlayers(playersResult.data || []);
      setScores(scoresResult.data || []);
    }
    setLoading(false);
  }

  async function addPlayer(event) {
    event.preventDefault();
    setMessage("");
    const name = newName.trim();

    if (!name) return setMessage("Enter your name first.");
    if (!newEmoji) return setMessage("Choose a Monopoly piece.");
    if (usedEmojis.includes(newEmoji)) return setMessage("That Monopoly piece has already been taken.");

    const { data, error } = await supabase.from("players").insert({ name, emoji: newEmoji }).select().single();
    if (error) {
      setMessage(error.message.includes("duplicate") ? "That emoji has already been taken." : error.message);
      return;
    }

    setPlayers((previous) => [...previous, data]);
    setCurrentPlayerId(data.id);
    setNewName("");
    setNewEmoji("");
    setMessage(`Added ${data.emoji} ${data.name}.`);
  }

  async function submitScore(event) {
    event.preventDefault();
    setMessage("");

    if (!currentPlayer) return setMessage("Choose or add your player first.");
    if (alreadyScoredSelectedLocation) return setMessage("You have already scored this location. Ask admin to delete it if it was a mistake.");

    const cleanedPubName = pubName.trim();
    const cleanedDrink = drink.trim();
    const numericRating = Number(rating);
    const numericPrice = Number(price);

    if (!cleanedPubName) return setMessage("Enter the pub name.");
    if (!cleanedDrink) return setMessage("Enter the drink.");
    if (numericRating < 1 || numericRating > 5) return setMessage("Rating must be between 1 and 5.");
    if (Number.isNaN(numericPrice) || numericPrice < 0) return setMessage("Enter a valid price.");

    const { data, error } = await supabase
      .from("scores")
      .insert({
        player_id: currentPlayer.id,
        location_id: selectedLocationId,
        pub_name: cleanedPubName,
        drink: cleanedDrink,
        rating: numericRating,
        price: numericPrice,
        note: note.trim()
      })
      .select()
      .single();

    if (error) {
      setMessage(error.message.includes("duplicate") ? "You have already scored this location." : error.message);
      await loadData();
      return;
    }

    setScores((previous) => [data, ...previous]);
    setPubName("");
    setDrink("");
    setRating("5");
    setPrice("");
    setNote("");
    setMessage("Score added.");

    const nextLocation = SCORE_LOCATIONS.find((location) => location.id !== selectedLocationId && !currentPlayerScoredLocationIds.has(location.id));
    if (nextLocation) setSelectedLocationId(nextLocation.id);
    await loadData();
  }

  async function deleteScore(scoreId) {
    if (!isAdmin) return;
    setMessage("");

    const { error } = await supabase.rpc("delete_score_admin", {
      p_score_id: scoreId,
      p_pin: adminPin
    });

    if (error) {
      setMessage(error.message || "Could not delete score.");
      return;
    }

    setScores((previous) => previous.filter((score) => score.id !== scoreId));
    setMessage("Score deleted.");
    await loadData();
  }

  async function kickPlayer(playerId, playerName) {
    if (!isAdmin) return;
    const confirmed = window.confirm(`Kick ${playerName}? This will delete the player and all of their scores.`);
    if (!confirmed) return;

    setMessage("");
    const { error } = await supabase.rpc("delete_player_admin", {
      p_player_id: playerId,
      p_pin: adminPin
    });

    if (error) {
      setMessage(error.message || "Could not kick player.");
      return;
    }

    if (currentPlayerId === playerId) {
      setCurrentPlayerId("");
      localStorage.removeItem("currentPlayerId");
    }

    setPlayers((previous) => previous.filter((player) => player.id !== playerId));
    setScores((previous) => previous.filter((score) => score.player_id !== playerId));
    setMessage(`${playerName} has been kicked and their scores have been removed.`);
    await loadData();
  }

  function loginAdmin() {
    if (!adminPin.trim()) return setMessage("Enter the admin PIN.");
    setIsAdmin(true);
    setMessage("Admin mode switched on. Delete and kick buttons are now visible.");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setMessage("Link copied.");
    } catch {
      setMessage("Could not copy link. You can copy it from your browser address bar.");
    }
  }

  function locationStatus(locationId) {
    const locationScores = scores.filter((score) => score.location_id === locationId);
    const currentDone = currentPlayer ? locationScores.some((score) => score.player_id === currentPlayer.id) : false;
    const everyoneDone = players.length > 0 && locationScores.length >= players.length;
    const totalRating = locationScores.reduce((sum, score) => sum + Number(score.rating || 0), 0);
    const totalPrice = locationScores.reduce((sum, score) => sum + Number(score.price || 0), 0);
    const averageRating = locationScores.length ? totalRating / locationScores.length : 0;
    return { locationScores, currentDone, everyoneDone, totalRating, totalPrice, averageRating };
  }

  const playerLeague = useMemo(() => {
    return players.map((player) => {
      const playerScores = scores.filter((score) => score.player_id === player.id);
      const totalRating = playerScores.reduce((sum, score) => sum + Number(score.rating || 0), 0);
      const totalPrice = playerScores.reduce((sum, score) => sum + Number(score.price || 0), 0);
      const averageRating = playerScores.length ? totalRating / playerScores.length : 0;
      return { ...player, scoreCount: playerScores.length, totalRating, totalPrice, averageRating };
    }).sort(byBestRatingThenCheapest);
  }, [players, scores]);

  const areaLeague = useMemo(() => {
    return SCORE_LOCATIONS.map((location) => {
      const areaScores = scores.filter((score) => score.location_id === location.id);
      const totalRating = areaScores.reduce((sum, score) => sum + Number(score.rating || 0), 0);
      const totalPrice = areaScores.reduce((sum, score) => sum + Number(score.price || 0), 0);
      const averageRating = areaScores.length ? totalRating / areaScores.length : 0;
      return { ...location, scoreCount: areaScores.length, totalRating, totalPrice, averageRating };
    })
      .filter((area) => area.scoreCount > 0)
      .sort((a, b) => {
        if (areaSort === "price") return a.totalPrice - b.totalPrice;
        if (areaSort === "totalRating") return b.totalRating - a.totalRating;
        return byBestRatingThenCheapest(a, b);
      });
  }, [scores, areaSort]);

  const allResults = useMemo(() => {
    const term = search.trim().toLowerCase();
    const joined = scores.map((score) => ({
      ...score,
      player: players.find((player) => player.id === score.player_id),
      location: LOCATIONS_BY_ID[score.location_id]
    }));

    if (!term) return joined;

    return joined.filter((score) => [score.player?.name, score.player?.emoji, score.location?.name, score.pub_name, score.drink, score.note].filter(Boolean).join(" ").toLowerCase().includes(term));
  }, [scores, players, search]);

  const completionRequired = players.length * SCORE_LOCATIONS.length;
  const completionPercent = completionRequired ? Math.round((scores.length / completionRequired) * 100) : 0;

  return (
    <main>
      <style>{css}</style>

      <section className="hero">
        <div>
          <div className="badges">
            <span>London Pub Crawl</span>
            <span>{completionPercent}% complete</span>
            {isAdmin && <span className="admin-badge">Admin mode</span>}
          </div>
          <h1>Monopoly Board Pub Crawl Tracker</h1>
          <p>Pick a unique token, score each house/hotel Monopoly property once, and watch the board and league tables update for everyone.</p>
        </div>
        <div className="progress-card">
          <small>Progress</small>
          <strong>{scores.length} / {completionRequired}</strong>
          <div className="progress"><div style={{ width: `${completionPercent}%` }} /></div>
        </div>
      </section>

      {message && <div className="message">{message}</div>}
      {loading && <div className="message muted">Loading latest scores...</div>}

      <section className="grid two-one">
        <div className="card">
          <h2>Player login</h2>
          <label>Choose existing player</label>
          <select value={currentPlayerId} onChange={(event) => setCurrentPlayerId(event.target.value)}>
            <option value="">Select your name</option>
            {players.map((player) => <option key={player.id} value={player.id}>{player.emoji} {player.name}</option>)}
          </select>

          <form onSubmit={addPlayer} className="panel">
            <h3>Add new player</h3>
            <input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Name" />
            <div className="pieces">
              {PIECES.map((piece) => {
                const taken = usedEmojis.includes(piece);
                return (
                  <button key={piece} type="button" disabled={taken} onClick={() => setNewEmoji(piece)} className={newEmoji === piece ? "selected" : ""} title={taken ? "Already taken" : "Available"}>
                    {piece}
                  </button>
                );
              })}
            </div>
            <button type="submit" className="primary">Add and log in</button>
          </form>

          {currentPlayer && <p className="success">Logged in as <strong>{currentPlayer.emoji} {currentPlayer.name}</strong>. Completed {currentPlayerScores.length} of {SCORE_LOCATIONS.length} scoring stops.</p>}
        </div>

        <div className="card qr-card">
          <h2>Join with QR code</h2>
          <p>Scan this code to open the live pub crawl tracker.</p>
          {qrCodeUrl ? <img src={qrCodeUrl} alt="QR code for the pub crawl website" className="qr-code" /> : <div className="qr-placeholder">QR loading...</div>}
          <div className="share-row">
            <input value={shareUrl} readOnly />
            <button type="button" onClick={copyLink}>Copy link</button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Enter a pub score</h2>
        <form onSubmit={submitScore} className="score-form">
          <label>Location</label>
          <select value={selectedLocationId} onChange={(event) => setSelectedLocationId(event.target.value)} disabled={!currentPlayer}>
            {SCORE_LOCATIONS.map((location) => {
              const done = currentPlayer && currentPlayerScoredLocationIds.has(location.id);
              return <option key={location.id} value={location.id} disabled={done}>{done ? "✓ " : ""}{location.name}</option>;
            })}
          </select>

          <div className="row">
            <div>
              <label>Pub name</label>
              <input value={pubName} onChange={(event) => setPubName(event.target.value)} placeholder="e.g. The Red Lion" disabled={!currentPlayer || alreadyScoredSelectedLocation} />
            </div>
            <div>
              <label>Drink</label>
              <input value={drink} onChange={(event) => setDrink(event.target.value)} placeholder="e.g. Guinness, IPA, Coke" disabled={!currentPlayer || alreadyScoredSelectedLocation} />
            </div>
          </div>

          <div className="row">
            <div>
              <label>Rating</label>
              <select value={rating} onChange={(event) => setRating(event.target.value)} disabled={!currentPlayer || alreadyScoredSelectedLocation}>
                {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score} {stars(score)}</option>)}
              </select>
            </div>
            <div>
              <label>Price</label>
              <input type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" disabled={!currentPlayer || alreadyScoredSelectedLocation} />
            </div>
          </div>

          <label>Optional note</label>
          <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Quick note about the pub or drink" disabled={!currentPlayer || alreadyScoredSelectedLocation} />

          {alreadyScoredSelectedLocation ? <div className="locked">You have already scored this location. It is locked to prevent double scoring.</div> : <button type="submit" className="primary">Submit score</button>}
        </form>
      </section>

      <section className="card">
        <h2>Admin</h2>
        <div className="admin-row">
          <input type="password" value={adminPin} onChange={(event) => setAdminPin(event.target.value)} placeholder="Admin PIN" />
          {!isAdmin ? <button onClick={loginAdmin}>Switch on admin mode</button> : <button onClick={() => setIsAdmin(false)}>Exit admin mode</button>}
        </div>
        <p className="hint">Admin can delete mistaken scores and kick users. Kicking a user also removes all their scores.</p>

        {isAdmin && (
          <div className="admin-player-list">
            <h3>Kick users</h3>
            {players.length === 0 && <p>No players added yet.</p>}
            {players.map((player) => (
              <div className="admin-player-row" key={player.id}>
                <span>{player.emoji} {player.name}</span>
                <button className="danger" type="button" onClick={() => kickPlayer(player.id, player.name)}>Kick user</button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2>Live board</h2>
        <div className="board">
          {BOARD_ORDER.map((id) => {
            const location = LOCATIONS_BY_ID[id];
            const status = locationStatus(id);
            return (
              <button key={id} className={`board-square ${status.currentDone ? "done" : ""} ${status.everyoneDone ? "complete" : ""}`} style={{ background: location.colour, color: location.text }} onClick={() => setSelectedLocationId(id)}>
                <strong>{location.name}</strong>
                <small>{location.group}</small>
                <div className="square-info"><span>{status.locationScores.length}/{players.length} scored</span><span>Avg {status.averageRating ? status.averageRating.toFixed(1) : "-"} ⭐</span><span>{money(status.totalPrice)}</span></div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid half">
        <div className="card table-card">
          <h2>Player league table</h2>
          <table>
            <thead><tr><th>#</th><th>Player</th><th>Scores</th><th>Avg</th><th>Total rating</th><th>Running price</th></tr></thead>
            <tbody>
              {playerLeague.map((player, index) => <tr key={player.id}><td>{index + 1}</td><td><strong>{player.emoji} {player.name}</strong></td><td>{player.scoreCount}</td><td>{player.averageRating.toFixed(2)} ⭐</td><td>{player.totalRating}</td><td><strong>{money(player.totalPrice)}</strong></td></tr>)}
              {!playerLeague.length && <tr><td colSpan="6">Add players to start the league.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card table-card">
          <div className="table-heading">
            <h2>Best area table</h2>
            <select value={areaSort} onChange={(event) => setAreaSort(event.target.value)}>
              <option value="rating">Best average rating</option>
              <option value="totalRating">Best total rating</option>
              <option value="price">Cheapest total price</option>
            </select>
          </div>
          <table>
            <thead><tr><th>#</th><th>Area</th><th>Scores</th><th>Avg</th><th>Total rating</th><th>Total price</th></tr></thead>
            <tbody>
              {areaLeague.map((area, index) => <tr key={area.id}><td>{index + 1}</td><td><span className="dot" style={{ background: area.colour }} />{area.name}</td><td>{area.scoreCount}</td><td>{area.averageRating.toFixed(2)} ⭐</td><td>{area.totalRating}</td><td><strong>{money(area.totalPrice)}</strong></td></tr>)}
              {!areaLeague.length && <tr><td colSpan="6">Area rankings will appear once scores are entered.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card table-card">
        <div className="table-heading">
          <h2>All results</h2>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search player, area, pub or drink" />
        </div>
        <table>
          <thead><tr><th>Player</th><th>Area</th><th>Pub</th><th>Drink</th><th>Rating</th><th>Price</th><th>Note</th>{isAdmin && <th>Admin</th>}</tr></thead>
          <tbody>
            {allResults.map((score) => <tr key={score.id}><td><strong>{score.player?.emoji} {score.player?.name || "Unknown"}</strong></td><td>{score.location?.name}</td><td>{score.pub_name}</td><td>{score.drink}</td><td>{score.rating} {stars(score.rating)}</td><td><strong>{money(score.price)}</strong></td><td>{score.note || "-"}</td>{isAdmin && <td><button className="danger" onClick={() => deleteScore(score.id)}>Delete</button></td>}</tr>)}
            {!allResults.length && <tr><td colSpan={isAdmin ? 8 : 7}>No scores entered yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </main>
  );
}

const css = `
* { box-sizing: border-box; }
body { margin: 0; font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: linear-gradient(135deg, #fffbeb, #ecfdf5, #eff6ff); color: #0f172a; }
button, input, select { font: inherit; }
main { width: min(1400px, calc(100% - 24px)); margin: 0 auto; padding: 24px 0 40px; }
.hero, .card { background: rgba(255,255,255,0.88); border-radius: 28px; box-shadow: 0 18px 50px rgba(15,23,42,0.12); padding: 24px; border: 1px solid rgba(255,255,255,0.8); }
.hero { display: flex; justify-content: space-between; gap: 20px; align-items: center; margin-bottom: 18px; }
h1 { font-size: clamp(32px, 5vw, 58px); line-height: 0.95; margin: 8px 0; letter-spacing: -0.05em; }
h2 { margin: 0 0 16px; font-size: 22px; }
h3 { margin: 0 0 12px; }
p { color: #475569; }
.badges { display: flex; flex-wrap: wrap; gap: 8px; }
.badges span { background: #0f172a; color: white; padding: 7px 12px; border-radius: 999px; font-size: 13px; font-weight: 800; }
.badges span:first-child { background: #dc2626; }
.admin-badge { background: #f59e0b !important; color: #111827 !important; }
.progress-card { min-width: 230px; background: #0f172a; color: white; border-radius: 22px; padding: 18px; }
.progress-card small { display: block; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.12em; }
.progress-card strong { display: block; font-size: 30px; margin: 8px 0; }
.progress { height: 12px; background: #334155; border-radius: 99px; overflow: hidden; }
.progress div { height: 100%; background: #34d399; border-radius: 99px; transition: width 0.35s ease; }
.message { background: #fef3c7; border: 1px solid #f59e0b; padding: 12px 16px; border-radius: 18px; margin: 12px 0; font-weight: 700; }
.message.muted { background: #e0f2fe; border-color: #38bdf8; }
.grid { display: grid; gap: 18px; margin: 18px 0; }
.two-one { grid-template-columns: 1fr 1fr; }
.half { grid-template-columns: 1fr 1fr; }
label { display: block; font-weight: 800; font-size: 13px; margin: 10px 0 6px; color: #334155; }
input, select { width: 100%; border: 1px solid #cbd5e1; border-radius: 14px; padding: 12px 13px; background: white; color: #0f172a; }
input:disabled, select:disabled { background: #f1f5f9; color: #64748b; }
button { border: 0; border-radius: 14px; padding: 12px 14px; font-weight: 900; cursor: pointer; background: #e2e8f0; color: #0f172a; }
button:hover:not(:disabled) { transform: translateY(-1px); }
button:disabled { cursor: not-allowed; opacity: 0.35; }
.primary { width: 100%; background: #16a34a; color: white; margin-top: 12px; }
.panel { margin-top: 16px; padding: 16px; border-radius: 20px; background: #f8fafc; }
.pieces { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; margin-top: 10px; }
.pieces button { background: white; border: 1px solid #cbd5e1; font-size: 24px; padding: 8px; }
.pieces button.selected { background: #fde68a; border: 2px solid #0f172a; }
.success { background: #dcfce7; color: #166534; padding: 12px; border-radius: 16px; font-weight: 700; }
.score-form .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.locked { background: #f1f5f9; color: #475569; padding: 14px; border-radius: 16px; margin-top: 14px; font-weight: 800; }
.admin-row, .share-row { display: grid; grid-template-columns: 1fr auto; gap: 10px; }
.hint { margin-bottom: 0; font-size: 13px; }
.qr-card { text-align: center; }
.qr-card p { margin-top: -8px; }
.qr-code { width: min(260px, 100%); background: white; padding: 12px; border-radius: 20px; border: 1px solid #e2e8f0; box-shadow: 0 10px 24px rgba(15,23,42,0.08); }
.qr-placeholder { display: grid; place-items: center; min-height: 260px; background: #f8fafc; border-radius: 20px; color: #64748b; font-weight: 900; }
.share-row { margin-top: 14px; text-align: left; }
.admin-player-list { margin-top: 18px; padding-top: 18px; border-top: 1px solid #e2e8f0; }
.admin-player-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid #e2e8f0; }
.admin-player-row span { font-weight: 900; }
.board { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
.board-square { min-height: 118px; text-align: left; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid rgba(15,23,42,0.2); box-shadow: 0 6px 14px rgba(15,23,42,0.08); }
.board-square strong { text-transform: uppercase; font-size: 12px; line-height: 1.05; }
.board-square small { opacity: 0.85; margin-top: 4px; }
.board-square.done { filter: grayscale(1); opacity: 0.55; }
.board-square.complete { outline: 4px solid #34d399; }
.square-info { margin-top: 8px; background: rgba(255,255,255,0.84); color: #0f172a; border-radius: 12px; padding: 7px; display: grid; gap: 2px; font-size: 11px; }
.table-card { overflow-x: auto; }
.table-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.table-heading h2 { margin: 0; }
.table-heading input, .table-heading select { max-width: 320px; }
table { width: 100%; border-collapse: collapse; min-width: 720px; }
th, td { text-align: left; padding: 12px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
th { color: #64748b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; }
.dot { display: inline-block; width: 13px; height: 13px; border-radius: 99px; margin-right: 8px; vertical-align: -1px; border: 1px solid rgba(0,0,0,0.2); }
.danger { background: #dc2626; color: white; padding: 8px 10px; }
@media (max-width: 1100px) { .two-one, .half { grid-template-columns: 1fr; } .board { grid-template-columns: repeat(4, 1fr); } }
@media (max-width: 700px) { main { width: min(100% - 14px, 1400px); padding-top: 8px; } .hero { flex-direction: column; align-items: stretch; } .progress-card { min-width: unset; } .pieces { grid-template-columns: repeat(4, 1fr); } .score-form .row, .admin-row, .share-row { grid-template-columns: 1fr; } .board { grid-template-columns: repeat(2, 1fr); } .board-square { min-height: 110px; } .card, .hero { padding: 16px; border-radius: 20px; } .admin-player-row { align-items: stretch; flex-direction: column; } }
`;
