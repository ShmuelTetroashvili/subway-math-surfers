/* ============================================================================
   SUBWAY MATH SURFERS 3D — FIREBASE CLOUD FIRESTORE SYNC ENGINE
   - Cross-device player profiles & Admin Analytics aggregation
   - Global Public Leaderboard across all devices
   - Atomic Simultaneous-Session Lock (runTransaction + 15s heartbeat + instant release)
   - Graceful offline / localStorage fallback with zero blocking errors
============================================================================ */
(function (global) {
  "use strict";

  const FIREBASE_CONFIG = {
    projectId: "subway-math-surfers-st-f7caf",
    appId: "1:839553975569:web:7343e8e99d05561a98f8b0",
    storageBucket: "subway-math-surfers-st-f7caf.firebasestorage.app",
    apiKey: "AIzaSyDzT87Rt81Gb3_rTEsgQL7N4ZxtDLhbgLM",
    authDomain: "subway-math-surfers-st-f7caf.firebaseapp.com",
    messagingSenderId: "839553975569",
    measurementId: "G-H1B5060XNY"
  };

  const LEASE_TTL_MS = 45000;
  const HEARTBEAT_INTERVAL_MS = 15000;
  const FEEDBACK_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
  const VALID_FEEDBACK_CATEGORIES = new Set(["bug", "difficulty", "design", "idea", "other"]);
  const VALID_FEEDBACK_MOODS = new Set(["love", "ok", "improve"]);
  const VALID_FEEDBACK_STATUSES = new Set(["new", "done"]);
  const VALID_AVATARS = new Set([
    "fox", "unicorn", "lion", "robot", "panda",
    "dragon", "astronaut", "owl", "penguin", "cat"
  ]);
  const VALID_MODES = new Set(["action", "relaxed"]);
  const VALID_TOPICS = new Set(["mult", "div", "addsub", "mix"]);

  // Per-tab device/session ID stored in sessionStorage:
  // - Reloading the SAME tab keeps the same ID (never locks yourself out on F5!)
  // - Opening a SECOND tab or ANOTHER device gets a different ID (enforces exclusive active session!)
  function getOrCreateDeviceId() {
    const key = "mult_surfer_session_device_id_v1";
    try {
      let id = sessionStorage.getItem(key);
      if (id && id.length >= 8 && id.length <= 72) return id;
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(key, id);
      return id;
    } catch (err) {
      return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
  }

  const deviceId = getOrCreateDeviceId();

  let fb = null; // { db, doc, collection, getDoc, getDocs, setDoc, runTransaction, increment }
  let online = false;
  let initError = null;
  let saveDebounceId = null;
  let pendingSave = null;
  let heartbeatTimerId = null;
  let activeSessionKey = null;
  let activeProfileGetter = null;

  function toDocId(userKey) {
    return String(userKey || "")
      .trim()
      .toLowerCase()
      .replace(/\//g, "_")
      .slice(0, 64);
  }

  function clampNum(v, minV, maxV) {
    const n = Number(v);
    if (!Number.isFinite(n)) return minV;
    return Math.min(maxV, Math.max(minV, Math.round(n)));
  }

  function buildFirestorePayload(profile, activeDev, heartbeatAt) {
    const now = Date.now();
    const p = profile || {};
    const eq = p.equippedAccessories || {};
    const cleanEq = {
      eyes: typeof eq.eyes === "string" && eq.eyes ? eq.eyes.slice(0, 40) : null,
      head: typeof eq.head === "string" && eq.head ? eq.head.slice(0, 40) : null,
      back: typeof eq.back === "string" && eq.back ? eq.back.slice(0, 40) : null,
      board: typeof eq.board === "string" && eq.board ? eq.board.slice(0, 40) : null,
      aura: typeof eq.aura === "string" && eq.aura ? eq.aura.slice(0, 40) : null
    };

    const a = p.analytics || {};
    // Cap factStats to 450 entries (rule max = 500) & recentRuns to 20 (rule max = 25)
    const rawFacts = a.factStats && typeof a.factStats === "object" ? a.factStats : {};
    const cleanFacts = {};
    let factCount = 0;
    for (const [k, v] of Object.entries(rawFacts)) {
      if (factCount >= 450) break;
      if (v && typeof v === "object") {
        cleanFacts[String(k).slice(0, 24)] = {
          ok: clampNum(v.ok, 0, 1000000),
          fail: clampNum(v.fail, 0, 1000000)
        };
        factCount++;
      }
    }

    const cleanAnalytics = {
      createdAt: clampNum(a.createdAt || now, 0, now + 60000),
      lastSeenAt: clampNum(now, 0, now + 60000),
      sessionsCount: clampNum(a.sessionsCount, 0, 1000000),
      totalAppSeconds: clampNum(a.totalAppSeconds, 0, 100000000),
      totalPlaySeconds: clampNum(a.totalPlaySeconds, 0, 100000000),
      totalGatesPassed: clampNum(a.totalGatesPassed, 0, 10000000),
      totalCorrect: clampNum(a.totalCorrect, 0, 10000000),
      totalWrong: clampNum(a.totalWrong, 0, 10000000),
      totalCoinsEarned: clampNum(a.totalCoinsEarned, 0, 100000000),
      byDifficulty: a.byDifficulty && typeof a.byDifficulty === "object" ? a.byDifficulty : {},
      byMode: a.byMode && typeof a.byMode === "object" ? a.byMode : {},
      avatarUsage: a.avatarUsage && typeof a.avatarUsage === "object" ? a.avatarUsage : {},
      featureCounts: a.featureCounts && typeof a.featureCounts === "object" ? a.featureCounts : {},
      factStats: cleanFacts,
      recentRuns: Array.isArray(a.recentRuns) ? a.recentRuns.slice(0, 20) : []
    };

    const owned = Array.isArray(p.ownedAccessories)
      ? [...new Set(p.ownedAccessories.filter(x => typeof x === "string" && x.length >= 1).map(x => x.slice(0, 40)))].slice(0, 40)
      : [];
    const stickers = Array.isArray(p.unlockedStickers)
      ? [...new Set(p.unlockedStickers.filter(x => typeof x === "string" && x.length >= 1).map(x => x.slice(0, 40)))].slice(0, 70)
      : [];

    const displayName = String(p.displayName || "שחקן").trim().slice(0, 50) || "שחקן";

    return {
      displayName,
      coins: clampNum(p.coins, 0, 1000000),
      totalStars: clampNum(p.totalStars, 0, 1000000),
      bestStreak: clampNum(p.bestStreak, 0, 100000),
      bestGates: clampNum(p.bestGates, 0, 100000),
      selectedAvatar: VALID_AVATARS.has(p.selectedAvatar) ? p.selectedAvatar : "fox",
      ownedAccessories: owned,
      equippedAccessories: cleanEq,
      unlockedStickers: stickers,
      preferredMode: VALID_MODES.has(p.preferredMode) ? p.preferredMode : "action",
      preferredTopic: VALID_TOPICS.has(p.preferredTopic) ? p.preferredTopic : "mult",
      soundEnabled: Boolean(p.soundEnabled !== undefined ? p.soundEnabled : true),
      musicEnabled: Boolean(p.musicEnabled !== undefined ? p.musicEnabled : true),
      gamesPlayed: clampNum(p.gamesPlayed, 0, 100000),
      lastPlayedAt: clampNum(now, 0, now + 60000),
      analytics: cleanAnalytics,
      passwordHash: typeof p.passwordHash === "string" && p.passwordHash.length > 0 ? p.passwordHash.slice(0, 64) : null,
      activeDeviceId: activeDev ? String(activeDev).slice(0, 80) : null,
      sessionHeartbeatAt: activeDev ? clampNum(heartbeatAt || now, 0, now + 60000) : 0
    };
  }

  function mergeHigherProgress(cloudProf, localProf, sanitizeFn, displayName) {
    if (!cloudProf && !localProf) return null;
    if (!cloudProf) return sanitizeFn(localProf, displayName);
    if (!localProf) return sanitizeFn(cloudProf, displayName);

    const c = sanitizeFn(cloudProf, displayName);
    const l = sanitizeFn(localProf, displayName);
    // Prefer the most recently played profile as base, while preserving maximum bests & unlocked items!
    const base = (c.lastPlayedAt || 0) >= (l.lastPlayedAt || 0) ? c : l;
    const other = base === c ? l : c;
    // Cloud passwordHash is authoritative if cloud profile exists
    base.passwordHash = c.passwordHash || null;
    base.bestGates = Math.max(base.bestGates, other.bestGates);
    base.bestStreak = Math.max(base.bestStreak, other.bestStreak);
    base.totalStars = Math.max(base.totalStars, other.totalStars);
    base.coins = Math.max(base.coins, other.coins);
    base.gamesPlayed = Math.max(base.gamesPlayed, other.gamesPlayed);
    base.ownedAccessories = [...new Set([...base.ownedAccessories, ...other.ownedAccessories])];
    base.unlockedStickers = [...new Set([...base.unlockedStickers, ...other.unlockedStickers])];
    base.analytics.totalGatesPassed = Math.max(base.analytics.totalGatesPassed, other.analytics.totalGatesPassed);
    base.analytics.totalCoinsEarned = Math.max(base.analytics.totalCoinsEarned, other.analytics.totalCoinsEarned);
    return base;
  }

  const isQaLocalMode = (() => {
    try {
      const qs = new URLSearchParams(global.location ? global.location.search : "");
      return qs.get("qa") === "1" || qs.get("local") === "1";
    } catch (e) {
      return false;
    }
  })();

  // Initialize Firebase Modular Web SDK v11 asynchronously (non-blocking)
  const ready = (async () => {
    if (isQaLocalMode) {
      online = false;
      return false;
    }
    try {
      const [appMod, fsMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js")
      ]);
      const app = appMod.initializeApp(FIREBASE_CONFIG);
      const db = fsMod.getFirestore(app);
      fb = {
        db,
        doc: fsMod.doc,
        collection: fsMod.collection,
        getDoc: fsMod.getDoc,
        getDocs: fsMod.getDocs,
        setDoc: fsMod.setDoc,
        updateDoc: fsMod.updateDoc,
        deleteDoc: fsMod.deleteDoc,
        runTransaction: fsMod.runTransaction,
        increment: fsMod.increment
      };
      online = true;
      return true;
    } catch (err) {
      initError = err;
      online = false;
      console.warn("CloudDB offline fallback active:", err && err.message ? err.message : err);
      return false;
    }
  })();

  function withTimeout(promise, ms = 6000) {
    return Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error("CLOUD_TIMEOUT")), ms))
    ]);
  }

  function startHeartbeat(userKey, profileGetter) {
    stopHeartbeat();
    activeSessionKey = toDocId(userKey);
    activeProfileGetter = profileGetter;
    heartbeatTimerId = setInterval(() => {
      if (!activeSessionKey || !activeProfileGetter || !online || !fb) return;
      const prof = activeProfileGetter();
      if (!prof) return;
      saveProfile(activeSessionKey, prof, true);
    }, HEARTBEAT_INTERVAL_MS);
  }

  function stopHeartbeat() {
    if (heartbeatTimerId) {
      clearInterval(heartbeatTimerId);
      heartbeatTimerId = null;
    }
  }

  // Peek cloud profile auth & active lock state WITHOUT mutating or claiming the lock!
  async function peekPlayerAuth(userKey) {
    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) return { fromCloud: false, exists: false, isLockedByOther: false, passwordHash: null, displayName: null };
    const docId = toDocId(userKey);
    if (!docId) return { fromCloud: false, exists: false, isLockedByOther: false, passwordHash: null, displayName: null };
    try {
      const snap = await withTimeout(fb.getDoc(fb.doc(fb.db, "players", docId)), 5000);
      if (!snap.exists()) {
        return { fromCloud: true, exists: false, isLockedByOther: false, passwordHash: null, displayName: null };
      }
      const d = snap.data();
      const now = Date.now();
      const holder = d.activeDeviceId;
      const hb = Number(d.sessionHeartbeatAt) || 0;
      const isLockedByOther = Boolean(holder && holder !== deviceId && (now - hb) <= LEASE_TTL_MS);
      return {
        fromCloud: true,
        exists: true,
        isLockedByOther,
        passwordHash: typeof d.passwordHash === "string" && d.passwordHash ? d.passwordHash : null,
        displayName: d.displayName || userKey
      };
    } catch (err) {
      return { fromCloud: false, exists: false, isLockedByOther: false, passwordHash: null, displayName: null };
    }
  }

  // Atomic simultaneous-session lock acquisition + cloud profile load!
  async function claimSessionAndLoad(userKey, displayName, localProf, defaultFactory, sanitizeFn, opts = {}) {
    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      const p = localProf ? sanitizeFn(localProf, displayName) : defaultFactory(displayName);
      if (opts && opts.clearPassword) p.passwordHash = null;
      return { ok: true, fromCloud: false, profile: p };
    }

    const docId = toDocId(userKey);
    if (!docId) return { ok: false, reason: "INVALID_KEY" };
    const ref = fb.doc(fb.db, "players", docId);

    try {
      const result = await withTimeout(
        fb.runTransaction(fb.db, async tx => {
          const snap = await tx.get(ref);
          const now = Date.now();
          let existing = snap.exists() ? snap.data() : null;

          if (existing) {
            const holder = existing.activeDeviceId;
            const hb = Number(existing.sessionHeartbeatAt) || 0;
            const leaseActive = Boolean(holder && holder !== deviceId && (now - hb) <= LEASE_TTL_MS);
            if (leaseActive) {
              const err = new Error("SESSION_LOCKED");
              err.code = "SESSION_LOCKED";
              err.displayName = existing.displayName || displayName;
              throw err;
            }
          }

          let merged;
          if (existing) {
            merged = mergeHigherProgress(existing, localProf, sanitizeFn, existing.displayName || displayName);
          } else {
            merged = localProf ? sanitizeFn(localProf, displayName) : defaultFactory(displayName);
          }
          if (opts && opts.clearPassword) {
            merged.passwordHash = null;
          }
          merged.analytics.sessionsCount = (merged.analytics.sessionsCount || 0) + 1;
          merged.analytics.lastSeenAt = now;
          merged.lastPlayedAt = now;

          const payload = buildFirestorePayload(merged, deviceId, now);
          tx.set(ref, payload);
          return { profile: sanitizeFn(payload, payload.displayName), isNew: !existing };
        }),
        8000
      );

      activeSessionKey = docId;
      return { ok: true, fromCloud: true, profile: result.profile, isNew: result.isNew };
    } catch (err) {
      if (err && (err.code === "SESSION_LOCKED" || err.message === "SESSION_LOCKED" || err.code === "permission-denied")) {
        // Double check if permission-denied was caused by server-side simultaneous session lock!
        if (err.code === "SESSION_LOCKED" || err.message === "SESSION_LOCKED") {
          return { ok: false, reason: "SESSION_LOCKED", displayName: err.displayName || displayName };
        }
        try {
          const snap = await fb.getDoc(ref);
          if (snap.exists()) {
            const d = snap.data();
            if (d.activeDeviceId && d.activeDeviceId !== deviceId && (Date.now() - (Number(d.sessionHeartbeatAt) || 0)) <= LEASE_TTL_MS) {
              return { ok: false, reason: "SESSION_LOCKED", displayName: d.displayName || displayName };
            }
          }
        } catch (e2) {}
      }
      console.warn("CloudDB claim fallback to local:", err && err.message ? err.message : err);
      const p = localProf ? sanitizeFn(localProf, displayName) : defaultFactory(displayName);
      if (opts && opts.clearPassword) p.passwordHash = null;
      return { ok: true, fromCloud: false, profile: p };
    }
  }

  // Teacher/Admin cloud password reset for any offline/inactive student profile
  async function clearPlayerPasswordCloud(userKey) {
    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) return false;
    const docId = toDocId(userKey);
    if (!docId) return false;
    const ref = fb.doc(fb.db, "players", docId);
    try {
      await withTimeout(
        fb.runTransaction(fb.db, async tx => {
          const snap = await tx.get(ref);
          if (!snap.exists()) return;
          const d = snap.data();
          const payload = buildFirestorePayload({ ...d, passwordHash: null }, d.activeDeviceId || null, d.sessionHeartbeatAt || 0);
          tx.set(ref, payload);
        }),
        6000
      );
      return true;
    } catch (err) {
      console.warn("CloudDB clearPlayerPasswordCloud failed:", err && err.message ? err.message : err);
      return false;
    }
  }

  async function flushSave(userKey, profile) {
    if (!online || !fb || !userKey || !profile) return false;
    const docId = toDocId(userKey);
    if (!docId) return false;
    try {
      const ref = fb.doc(fb.db, "players", docId);
      const payload = buildFirestorePayload(profile, deviceId, Date.now());
      await fb.setDoc(ref, payload);
      return true;
    } catch (err) {
      console.warn("CloudDB save failed:", err && err.message ? err.message : err);
      return false;
    }
  }

  function saveProfile(userKey, profile, immediate = false) {
    if (!userKey || !profile) return;
    pendingSave = { userKey, profile };
    if (immediate) {
      if (saveDebounceId) { clearTimeout(saveDebounceId); saveDebounceId = null; }
      const item = pendingSave;
      pendingSave = null;
      return flushSave(item.userKey, item.profile);
    }
    if (saveDebounceId) return;
    saveDebounceId = setTimeout(() => {
      saveDebounceId = null;
      if (!pendingSave) return;
      const item = pendingSave;
      pendingSave = null;
      flushSave(item.userKey, item.profile);
    }, 1200);
  }

  function releaseViaKeepalive(docId) {
    if (!docId || !FIREBASE_CONFIG.projectId || !FIREBASE_CONFIG.apiKey) return;
    const url =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId)}` +
      `/databases/(default)/documents/players/${encodeURIComponent(docId)}` +
      `?updateMask.fieldPaths=activeDeviceId&updateMask.fieldPaths=sessionHeartbeatAt&key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`;
    const body = JSON.stringify({
      fields: {
        activeDeviceId: { nullValue: null },
        sessionHeartbeatAt: { integerValue: "0" }
      }
    });
    try {
      fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true
      }).catch(() => {});
    } catch (err) {}
  }

  async function releaseSession(userKey, profile, useKeepalive = false) {
    stopHeartbeat();
    if (saveDebounceId) { clearTimeout(saveDebounceId); saveDebounceId = null; }
    pendingSave = null;
    const docId = toDocId(userKey || activeSessionKey);
    activeSessionKey = null;
    activeProfileGetter = null;
    if (!docId) return;

    if (useKeepalive) {
      releaseViaKeepalive(docId);
      return;
    }
    if (!online || !fb) return;
    try {
      const ref = fb.doc(fb.db, "players", docId);
      if (profile) {
        const payload = buildFirestorePayload(profile, null, 0);
        await withTimeout(fb.setDoc(ref, payload), 4000);
      } else {
        releaseViaKeepalive(docId);
      }
    } catch (err) {
      releaseViaKeepalive(docId);
    }
  }

  async function bumpGuestTelemetry(patch) {
    await ready.catch(() => false);
    if (!online || !fb || !patch) return;
    try {
      const ref = fb.doc(fb.db, "meta", "guestTelemetry");
      const update = { lastAt: Date.now() };
      for (const k of ["sessions", "runs", "playSeconds", "appSeconds", "gatesPassed"]) {
        const v = Math.max(0, Math.round(Number(patch[k]) || 0));
        if (v > 0) update[k] = fb.increment(v);
      }
      await fb.setDoc(ref, update, { merge: true });
    } catch (err) {
      // Non-critical
    }
  }

  async function fetchAllPlayers() {
    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { fromCloud: false, players: {}, guestTelemetry: null, onlineCount: 0 };
    }
    try {
      const [playersSnap, guestSnap] = await withTimeout(
        Promise.all([
          fb.getDocs(fb.collection(fb.db, "players")),
          fb.getDoc(fb.doc(fb.db, "meta", "guestTelemetry"))
        ]),
        8000
      );
      const players = {};
      const now = Date.now();
      let onlineCount = 0;
      playersSnap.forEach(d => {
        const data = d.data();
        const isLive = Boolean(data.activeDeviceId && (now - (Number(data.sessionHeartbeatAt) || 0)) <= LEASE_TTL_MS);
        if (isLive) onlineCount++;
        players[d.id] = { ...data, _isOnlineNow: isLive };
      });
      const guestTelemetry = guestSnap.exists() ? guestSnap.data() : null;
      return { fromCloud: true, players, guestTelemetry, onlineCount };
    } catch (err) {
      console.warn("CloudDB fetchAllPlayers failed:", err && err.message ? err.message : err);
      return { fromCloud: false, players: {}, guestTelemetry: null, onlineCount: 0 };
    }
  }

  // Admin-only read of archived deleted players (never shown in Friends/Leaderboard)
  async function fetchDeletedPlayers() {
    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { fromCloud: false, deletedPlayers: {} };
    }
    try {
      const snap = await withTimeout(fb.getDocs(fb.collection(fb.db, "deletedPlayers")), 8000);
      const deletedPlayers = {};
      snap.forEach(d => {
        const data = d.data();
        deletedPlayers[d.id] = {
          ...data,
          _isOnlineNow: false,
          _isDeleted: true,
          deletedAt: Number(data.deletedAt) || Number(data.lastPlayedAt) || Date.now()
        };
      });
      return { fromCloud: true, deletedPlayers };
    } catch (err) {
      console.warn("CloudDB fetchDeletedPlayers failed:", err && err.message ? err.message : err);
      return { fromCloud: false, deletedPlayers: {} };
    }
  }

  // Atomic user self-deletion: archives snapshot + deletedAt to deletedPlayers/{docId} and deletes players/{docId}
  async function deleteAndArchivePlayer(userKey, profile) {
    stopHeartbeat();
    if (saveDebounceId) { clearTimeout(saveDebounceId); saveDebounceId = null; }
    pendingSave = null;
    const docId = toDocId(userKey || activeSessionKey);
    activeSessionKey = null;
    activeProfileGetter = null;
    const now = Date.now();
    if (!docId) return { ok: false, reason: "INVALID_KEY", deletedAt: now };

    const basePayload = buildFirestorePayload(profile || { displayName: userKey }, null, 0);
    const archivedPayload = { ...basePayload, deletedAt: now };

    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { ok: true, fromCloud: false, deletedAt: now, archived: archivedPayload };
    }

    const playerRef = fb.doc(fb.db, "players", docId);
    const deletedRef = fb.doc(fb.db, "deletedPlayers", docId);
    try {
      await withTimeout(
        fb.runTransaction(fb.db, async tx => {
          const snap = await tx.get(playerRef);
          const src = snap.exists() ? { ...snap.data(), ...(profile || {}) } : (profile || { displayName: userKey });
          const cleanSnap = buildFirestorePayload(src, null, 0);
          tx.set(deletedRef, { ...cleanSnap, deletedAt: now });
          if (snap.exists()) {
            tx.delete(playerRef);
          }
        }),
        8000
      );
      return { ok: true, fromCloud: true, deletedAt: now, archived: archivedPayload };
    } catch (err) {
      console.warn("CloudDB deleteAndArchivePlayer failed:", err && err.message ? err.message : err);
      return { ok: false, fromCloud: false, reason: (err && err.code) || "DELETE_FAILED", deletedAt: now, archived: archivedPayload };
    }
  }

  // Atomic Admin restore: moves deletedPlayers/{docId} back into players/{docId} and deletes deletedPlayers/{docId}
  async function restoreDeletedPlayer(userKey, fallbackLocalProf = null) {
    const docId = toDocId(userKey);
    if (!docId) return { ok: false, reason: "INVALID_KEY" };

    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      const localRestored = fallbackLocalProf ? buildFirestorePayload(fallbackLocalProf, null, 0) : null;
      return { ok: Boolean(localRestored), fromCloud: false, profile: localRestored };
    }

    const playerRef = fb.doc(fb.db, "players", docId);
    const deletedRef = fb.doc(fb.db, "deletedPlayers", docId);
    try {
      const restored = await withTimeout(
        fb.runTransaction(fb.db, async tx => {
          const [delSnap, plSnap] = await Promise.all([tx.get(deletedRef), tx.get(playerRef)]);
          const src = delSnap.exists() ? delSnap.data() : fallbackLocalProf;
          if (!src) throw new Error("NOT_FOUND");
          if (plSnap.exists()) {
            const d = plSnap.data();
            const now = Date.now();
            const leaseActive = Boolean(d.activeDeviceId && d.activeDeviceId !== deviceId && (now - (Number(d.sessionHeartbeatAt) || 0)) <= LEASE_TTL_MS);
            if (leaseActive) throw new Error("PLAYER_ACTIVE_LOCKED");
          }
          const payload = buildFirestorePayload(src, null, 0);
          tx.set(playerRef, payload);
          if (delSnap.exists()) {
            tx.delete(deletedRef);
          }
          return payload;
        }),
        8000
      );
      return { ok: true, fromCloud: true, profile: restored };
    } catch (err) {
      console.warn("CloudDB restoreDeletedPlayer failed:", err && err.message ? err.message : err);
      return { ok: false, fromCloud: false, reason: (err && err.message) || "RESTORE_FAILED" };
    }
  }

  // Admin permanent purge: hard-deletes an archived profile from deletedPlayers/{docId} so zero trace remains on server
  async function permanentlyPurgeDeletedPlayer(userKey) {
    const docId = toDocId(userKey);
    if (!docId) return { ok: false, reason: "INVALID_KEY" };

    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { ok: true, fromCloud: false };
    }

    const deletedRef = fb.doc(fb.db, "deletedPlayers", docId);
    try {
      await withTimeout(fb.deleteDoc(deletedRef), 8000);
      return { ok: true, fromCloud: true };
    } catch (err) {
      console.warn("CloudDB permanentlyPurgeDeletedPlayer failed:", err && err.message ? err.message : err);
      return { ok: false, fromCloud: false, reason: (err && err.code) || (err && err.message) || "PURGE_FAILED" };
    }
  }

  // ============================================================================
  // ANONYMOUS-SAFE USER FEEDBACK SYSTEM (30-DAY SERVER-ENFORCED COOLDOWN)
  // - feedbackCooldowns/{userKey}: stores ONLY lastSubmittedAt (no content, list forbidden!)
  // - feedback/{randomId}: stores ONLY feedback content (no userKey, day-rounded date, null sender when anonymous!)
  // ============================================================================
  function generateRandomFeedbackId() {
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let out = "fb_";
    if (global.crypto && typeof global.crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(16);
      global.crypto.getRandomValues(bytes);
      for (let i = 0; i < bytes.length; i++) out += chars[bytes[i] % chars.length];
      return out;
    }
    for (let i = 0; i < 16; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  async function checkFeedbackCooldown(userKey) {
    const docId = toDocId(userKey);
    if (!docId) return { ok: false, canSubmit: false, remainingMs: 0, remainingDays: 0, fromCloud: false };

    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { ok: true, canSubmit: true, remainingMs: 0, remainingDays: 0, lastSubmittedAt: 0, fromCloud: false };
    }

    try {
      const snap = await withTimeout(fb.getDoc(fb.doc(fb.db, "feedbackCooldowns", docId)), 5000);
      if (!snap.exists()) {
        return { ok: true, canSubmit: true, remainingMs: 0, remainingDays: 0, lastSubmittedAt: 0, fromCloud: true };
      }
      const lastTs = Number(snap.data().lastSubmittedAt) || 0;
      const elapsed = Date.now() - lastTs;
      const remainingMs = Math.max(0, FEEDBACK_COOLDOWN_MS - elapsed);
      const remainingDays = remainingMs > 0 ? Math.ceil(remainingMs / 86400000) : 0;
      return {
        ok: true,
        canSubmit: remainingMs <= 0,
        remainingMs,
        remainingDays,
        lastSubmittedAt: lastTs,
        fromCloud: true
      };
    } catch (err) {
      console.warn("CloudDB checkFeedbackCooldown failed:", err && err.message ? err.message : err);
      return { ok: false, canSubmit: true, remainingMs: 0, remainingDays: 0, lastSubmittedAt: 0, fromCloud: false };
    }
  }

  async function submitFeedback(userKey, entry) {
    const docId = toDocId(userKey);
    if (!docId) return { ok: false, reason: "INVALID_KEY" };

    const category = VALID_FEEDBACK_CATEGORIES.has(entry && entry.category) ? entry.category : "other";
    const mood = VALID_FEEDBACK_MOODS.has(entry && entry.mood) ? entry.mood : "ok";
    const message = String((entry && entry.message) || "").trim().slice(0, 500);
    if (message.length < 3) return { ok: false, reason: "MESSAGE_TOO_SHORT" };

    const isAnonymous = Boolean(entry && entry.isAnonymous);
    const cleanSender = isAnonymous
      ? null
      : (String((entry && entry.senderName) || "שחקן").trim().slice(0, 50) || "שחקן");
    const appVersion = String((entry && entry.appVersion) || "v5.2.0").trim().slice(0, 24) || "v5.2.0";

    const now = Date.now();
    // Day-rounded UTC midnight timestamp so Admin can sort by date without ever correlating exact time-of-day!
    const submittedDay = Math.floor(now / 86400000) * 86400000;
    const feedbackId = generateRandomFeedbackId();
    const payload = {
      category,
      mood,
      message,
      isAnonymous,
      senderName: cleanSender,
      submittedDay,
      appVersion,
      status: "new"
    };

    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { ok: true, fromCloud: false, id: feedbackId, entry: payload, lastSubmittedAt: now };
    }

    const cooldownRef = fb.doc(fb.db, "feedbackCooldowns", docId);
    const feedbackRef = fb.doc(fb.db, "feedback", feedbackId);
    try {
      await withTimeout(
        fb.runTransaction(fb.db, async tx => {
          const cdSnap = await tx.get(cooldownRef);
          const txNow = Date.now();
          if (cdSnap.exists()) {
            const prevTs = Number(cdSnap.data().lastSubmittedAt) || 0;
            const remainingMs = FEEDBACK_COOLDOWN_MS - (txNow - prevTs);
            if (remainingMs > 0) {
              const err = new Error("COOLDOWN_ACTIVE");
              err.code = "COOLDOWN_ACTIVE";
              err.remainingDays = Math.ceil(remainingMs / 86400000);
              err.lastSubmittedAt = prevTs;
              throw err;
            }
          }
          tx.set(cooldownRef, { lastSubmittedAt: txNow });
          tx.set(feedbackRef, payload);
        }),
        8000
      );
      return { ok: true, fromCloud: true, id: feedbackId, entry: payload, lastSubmittedAt: now };
    } catch (err) {
      if (err && err.code === "COOLDOWN_ACTIVE") {
        return {
          ok: false,
          fromCloud: true,
          reason: "COOLDOWN_ACTIVE",
          remainingDays: err.remainingDays || 30,
          lastSubmittedAt: err.lastSubmittedAt || now
        };
      }
      console.warn("CloudDB submitFeedback failed:", err && err.message ? err.message : err);
      return { ok: false, fromCloud: false, reason: (err && err.code) || (err && err.message) || "SUBMIT_FAILED" };
    }
  }

  async function fetchAllFeedback() {
    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { fromCloud: false, items: [] };
    }
    try {
      const snap = await withTimeout(fb.getDocs(fb.collection(fb.db, "feedback")), 8000);
      const items = [];
      snap.forEach(d => {
        const data = d.data() || {};
        items.push({
          id: d.id,
          category: VALID_FEEDBACK_CATEGORIES.has(data.category) ? data.category : "other",
          mood: VALID_FEEDBACK_MOODS.has(data.mood) ? data.mood : "ok",
          message: String(data.message || ""),
          isAnonymous: Boolean(data.isAnonymous),
          senderName: data.isAnonymous ? null : (data.senderName || null),
          submittedDay: Number(data.submittedDay) || 0,
          appVersion: String(data.appVersion || ""),
          status: VALID_FEEDBACK_STATUSES.has(data.status) ? data.status : "new"
        });
      });
      items.sort((a, b) => (b.submittedDay - a.submittedDay) || (a.status === "new" ? -1 : 1));
      return { fromCloud: true, items };
    } catch (err) {
      console.warn("CloudDB fetchAllFeedback failed:", err && err.message ? err.message : err);
      return { fromCloud: false, items: [] };
    }
  }

  async function updateFeedbackStatus(feedbackId, nextStatus) {
    const id = String(feedbackId || "").trim();
    const status = VALID_FEEDBACK_STATUSES.has(nextStatus) ? nextStatus : "done";
    if (!id) return { ok: false, reason: "INVALID_ID" };

    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { ok: true, fromCloud: false, status };
    }
    try {
      await withTimeout(fb.updateDoc(fb.doc(fb.db, "feedback", id), { status }), 6000);
      return { ok: true, fromCloud: true, status };
    } catch (err) {
      console.warn("CloudDB updateFeedbackStatus failed:", err && err.message ? err.message : err);
      return { ok: false, fromCloud: false, reason: (err && err.code) || "UPDATE_FAILED" };
    }
  }

  async function deleteFeedbackEntry(feedbackId) {
    const id = String(feedbackId || "").trim();
    if (!id) return { ok: false, reason: "INVALID_ID" };

    await withTimeout(ready, 5000).catch(() => false);
    if (!online || !fb) {
      return { ok: true, fromCloud: false };
    }
    try {
      await withTimeout(fb.deleteDoc(fb.doc(fb.db, "feedback", id)), 6000);
      return { ok: true, fromCloud: true };
    } catch (err) {
      console.warn("CloudDB deleteFeedbackEntry failed:", err && err.message ? err.message : err);
      return { ok: false, fromCloud: false, reason: (err && err.code) || "DELETE_FAILED" };
    }
  }

  // Immediately release active username lock when player closes or navigates away from tab
  global.addEventListener("pagehide", () => {
    if (activeSessionKey) {
      releaseSession(activeSessionKey, null, true);
    }
  });
  global.addEventListener("beforeunload", () => {
    if (activeSessionKey) {
      releaseSession(activeSessionKey, null, true);
    }
  });

  global.CloudDB = {
    ready,
    deviceId,
    LEASE_TTL_MS,
    isOnline: () => online,
    getInitError: () => initError,
    peekPlayerAuth,
    claimSessionAndLoad,
    clearPlayerPasswordCloud,
    saveProfile,
    startHeartbeat,
    stopHeartbeat,
    releaseSession,
    bumpGuestTelemetry,
    fetchAllPlayers,
    fetchDeletedPlayers,
    deleteAndArchivePlayer,
    restoreDeletedPlayer,
    permanentlyPurgeDeletedPlayer,
    FEEDBACK_COOLDOWN_MS,
    checkFeedbackCooldown,
    submitFeedback,
    fetchAllFeedback,
    updateFeedbackStatus,
    deleteFeedbackEntry
  };
})(window);
