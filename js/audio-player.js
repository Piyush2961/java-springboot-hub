// ===== Java & Spring Boot SDE-2 Hub Audio Player =====
// Primary engine: Pre-generated Human Neural MP3s via HTML5 <audio>
//   -> Screen-off playback on iOS Safari & Android Chrome
//   -> Lock-screen & earphone controls via Media Session API
//   -> Continuous Auto-Next playback across all 26 modules
//   -> Offline caching via Cache API (with 206 Partial Content support in sw.js)
// Emergency fallback: Web Speech API if an MP3 is unreachable offline

(function () {
  'use strict';

  // ===== Ordered Curriculum Playlist (26 Modules) =====
  const PLAYLIST = [
    { slug: 'jvm-internals', title: '01 · JVM Internals, ClassLoaders, JMM & GC (G1/ZGC)', category: 'Core Java & JVM', duration: 413.3 },
    { slug: 'java-core-collections', title: '02 · Collections, HashMap, ConcurrentHashMap, Strings & Generics', category: 'Core Java & JVM', duration: 596.6 },
    { slug: 'modern-java', title: '03 · Java 8–21/25, Records, Sealed Types & Streams API Coding', category: 'Core Java & JVM', duration: 560.3 },
    { slug: 'concurrency-virtual-threads', title: '04 · Multithreading, Locks, CompletableFuture, Virtual Threads & JEP 491', category: 'Core Java & JVM', duration: 528.9 },
    { slug: 'spring-core-ioc', title: '05 · Spring IoC, 11-Step Bean Lifecycle, Scopes & Auto-Configuration', category: 'Spring Internals', duration: 577.9 },
    { slug: 'spring-aop-proxies', title: '06 · Spring AOP, JDK vs CGLIB Proxies & Self-Invocation Traps', category: 'Spring Internals', duration: 633.6 },
    { slug: 'spring-mvc-clients', title: '07 · Spring MVC, DispatcherServlet, ProblemDetail & RestClient/WebClient', category: 'Spring Internals', duration: 572.2 },
    { slug: 'spring-security', title: '08 · Spring Security 6, SecurityFilterChain, JWT, OAuth2 & HMAC', category: 'Spring Internals', duration: 581.0 },
    { slug: 'spring-observability-testing', title: '09 · Actuator, Micrometer, OpenTelemetry, Mockito & Testcontainers', category: 'Spring Internals', duration: 568.8 },
    { slug: 'jpa-hibernate-tuning', title: '10 · Hibernate L1/L2 Cache, OSIV Off, N+1 Fixes & Batch Tuning', category: 'Data & Persistence', duration: 655.2 },
    { slug: 'transactions-locking', title: '11 · @Transactional Propagation, Optimistic/Pessimistic Locks & HikariCP', category: 'Data & Persistence', duration: 547.2 },
    { slug: 'mysql-innodb-internals', title: '12 · MySQL InnoDB, B+Tree, MVCC, Gap Locks, Deadlocks & Sharding', category: 'Data & Persistence', duration: 510.1 },
    { slug: 'mongodb-nosql', title: '13 · MongoDB Document Modeling, ESR Indexing, Aggregation & Transactions', category: 'Data & Persistence', duration: 563.6 },
    { slug: 'microservices-resilience', title: '14 · Microservices, CAP/PACELC, Spring Cloud Gateway & Resilience4j', category: 'Distributed & Cloud', duration: 611.6 },
    { slug: 'apache-kafka-mastery', title: '15 · Apache Kafka, ISR, Consumer Lag, Rebalancing, EOS & @RetryableTopic', category: 'Distributed & Cloud', duration: 544.7 },
    { slug: 'redis-caching-locks', title: '16 · Redis Internals, Cache Stampede, Redisson Locks & Rate Limiters', category: 'Distributed & Cloud', duration: 517.5 },
    { slug: 'distributed-transactions', title: '17 · Saga Pattern, Transactional Outbox, Debezium CDC & Idempotency', category: 'Distributed & Cloud', duration: 511.6 },
    { slug: 'java-cloud-azure-k8s', title: '18 · Azure Key Vault, Blob Storage SAS, Kubernetes cgroups & JVM Tuning', category: 'Distributed & Cloud', duration: 505.7 },
    { slug: 'coding-concurrency', title: '19 · Live Coding: Producer-Consumer, Custom ThreadPool & Deadlock Fix', category: 'Live Coding', duration: 574.4 },
    { slug: 'coding-caches-pools', title: '20 · Live Coding: LRU/LFU Cache, TTL Cache, Consistent Hashing & Pools', category: 'Live Coding', duration: 533.9 },
    { slug: 'coding-spring-machine', title: '21 · Live Coding: Idempotent Payment API, Custom @RateLimited & Outbox', category: 'Live Coding', duration: 588.6 },
    { slug: 'coding-java-dsa-tricky', title: '22 · Live Coding: Tricky Java Puzzles, Memory Leaks & Streams Suite', category: 'Live Coding', duration: 621.3 },
    { slug: 'hld-kyc-document', title: '23 · HLD Case Study 1: Real-Time KYC Pipeline & Document Service (GoTo)', category: 'HLD & Resume', duration: 610.0 },
    { slug: 'hld-global-payments', title: '24 · HLD Case Study 2: Global Payment Gateway, Wallet & Ledger (MAF)', category: 'HLD & Resume', duration: 539.4 },
    { slug: 'hld-rate-limiter-notifications', title: '25 · HLD Case Study 3: Distributed Rate Limiter, Webhooks & Snowflake IDs', category: 'HLD & Resume', duration: 579.2 },
    { slug: 'behavioral-troubleshooting', title: '26 · SDE-2 War Stories, Prod Incident Playbooks & Worst-Case Drill', category: 'HLD & Resume', duration: 585.9 }
  ];

  // ===== Constants & Storage Keys =====
  const STORAGE_SPEED = 'jsb-audio-speed';
  const STORAGE_POSITIONS = 'jsb-audio-positions';
  const STORAGE_LAST = 'jsb-audio-last-slug';
  const STORAGE_AUTONEXT = 'jsb-audio-autonext';
  const STORAGE_PROGRESS = 'jsb-revision-progress';
  const AUDIO_CACHE = 'jsb-audio-v1';
  const SPEEDS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

  const IS_SUBPAGE = /(?:^|\/)pages\/[^/]+(?:\.html)?$/i.test(window.location.pathname) || !!document.querySelector('.detail-page');
  const PREFIX = IS_SUBPAGE ? '../' : '';

  // ===== State =====
  let audioEl = null;
  let currentSlug = null;
  let currentMode = 'audio';
  let playbackRate = parseFloat(localStorage.getItem(STORAGE_SPEED) || '1.0');
  if (!SPEEDS.includes(playbackRate)) playbackRate = 1.0;

  let autoNext = localStorage.getItem(STORAGE_AUTONEXT) !== 'false';
  let metadataMap = Object.fromEntries(PLAYLIST.map((t) => [t.slug, { duration: t.duration }]));
  let cachedSet = new Set();
  let playerEl = null;
  let queueOpen = false;
  let isSeeking = false;
  let lastSavedTime = 0;
  let batchDownloadFailure = null;

  // TTS fallback state
  let ttsChunks = [];
  let ttsIndex = 0;
  let ttsPlaying = false;
  let ttsPaused = false;
  let ttsVoice = null;

  function getTopicBySlug(slug) {
    return PLAYLIST.find((t) => t.slug === slug) || { slug, title: slug, category: 'Java & Spring Boot' };
  }

  function getTopicIndex(slug) {
    return PLAYLIST.findIndex((t) => t.slug === slug);
  }

  const AUDIO_REVISIONS = {
    'apache-kafka-mastery': '2',
    'coding-spring-machine': '2',
    'java-core-collections': '2',
    'jvm-internals': '2',
    'mongodb-nosql': '2',
    'redis-caching-locks': '2',
    'spring-observability-testing': '2',
    'transactions-locking': '2'
  };

  function withAudioRevision(slug, relPath) {
    const rev = AUDIO_REVISIONS[slug];
    return `${PREFIX}${relPath}${rev ? `?v=${rev}` : ''}`;
  }

  function audioUrl(slug) {
    return withAudioRevision(slug, `audio/${slug}.mp3`);
  }

  function scriptUrl(slug) {
    return withAudioRevision(slug, `audio-scripts/${slug}.txt`);
  }

  function absolutePath(relFromRoot) {
    return `${window.location.origin}/${relFromRoot.replace(/^\/+/, '')}`;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function formatMinsShort(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return '';
    return `${Math.max(1, Math.round(sec / 60))}m`;
  }

  function loadPositions() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_POSITIONS) || '{}');
    } catch {
      return {};
    }
  }

  function savePosition(slug, time, duration, immediate = false) {
    if (!slug || !Number.isFinite(time)) return;
    const positions = loadPositions();
    const resolvedDur = Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : (metadataMap[slug]?.duration || 0);
    positions[slug] = {
      time: Math.floor(time),
      duration: resolvedDur,
      updatedAt: Date.now()
    };
    try {
      localStorage.setItem(STORAGE_POSITIONS, JSON.stringify(positions));
      localStorage.setItem(STORAGE_LAST, slug);
    } catch {
      // Ignore quota errors
    }
    window.HubCloudSync?.recordAudioPosition(slug, time, resolvedDur, immediate);
  }

  function clearPosition(slug) {
    const positions = loadPositions();
    delete positions[slug];
    try {
      localStorage.setItem(STORAGE_POSITIONS, JSON.stringify(positions));
    } catch {
      // Ignore
    }
    window.HubCloudSync?.recordAudioCleared(slug);
  }

  function markTopicCompleted(slug) {
    if (!slug) return;
    try {
      const prog = JSON.parse(localStorage.getItem(STORAGE_PROGRESS) || '{}');
      if (!prog[slug]) {
        prog[slug] = true;
        localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(prog));
        window.HubCloudSync?.recordProgress(slug, true);
        window.dispatchEvent(new CustomEvent('jsb-progress-updated', { detail: { slug, completed: true } }));
      }
    } catch {
      // Ignore
    }
  }

  function isTopicCompleted(slug) {
    try {
      const prog = JSON.parse(localStorage.getItem(STORAGE_PROGRESS) || '{}');
      return !!prog[slug];
    } catch {
      return false;
    }
  }

  async function loadMetadata() {
    try {
      const res = await fetch(`${PREFIX}audio/metadata.json`);
      if (res.ok) {
        metadataMap = await res.json();
        refreshAllBadges();
      }
    } catch {
      // Metadata optional
    }
  }

  async function refreshCachedSet() {
    if (!('caches' in window)) return;
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const keys = await cache.keys();
      const nextSet = new Set();
      for (const req of keys) {
        const m = req.url.match(/\/audio\/([^/]+)\.mp3/);
        if (m) nextSet.add(m[1]);
      }
      cachedSet = nextSet;
      refreshAllBadges();
    } catch {
      // Cache API unavailable
    }
  }

  async function cacheLectureAudio(slug) {
    if (!('caches' in window)) return false;
    try {
      const cache = await caches.open(AUDIO_CACHE);
      const url = `/audio/${slug}.mp3`;
      const existing = await cache.match(url);
      if (existing) {
        cachedSet.add(slug);
        refreshAllBadges();
        return true;
      }
      const res = await fetch(audioUrl(slug));
      if (!res.ok) return false;
      await cache.put(url, res);
      cachedSet.add(slug);
      refreshAllBadges();
      return true;
    } catch {
      return false;
    }
  }

  async function cacheAllLectures(onProgress) {
    if (!('caches' in window)) return { ok: 0, total: PLAYLIST.length };
    let done = 0;
    let ok = 0;
    for (const item of PLAYLIST) {
      const success = await cacheLectureAudio(item.slug);
      done++;
      if (success) ok++;
      if (onProgress) onProgress(done, PLAYLIST.length, ok, item);
    }
    return { ok, total: PLAYLIST.length };
  }

  async function clearAudioCache() {
    if (!('caches' in window)) return;
    await caches.delete(AUDIO_CACHE);
    cachedSet.clear();
    batchDownloadFailure = null;
    refreshAllBadges();
  }

  function ensureAudioElement() {
    if (audioEl) return audioEl;

    audioEl = document.createElement('audio');
    audioEl.preload = 'metadata';
    audioEl.setAttribute('playsinline', '');
    audioEl.setAttribute('webkit-playsinline', '');
    audioEl.preservesPitch = true;
    audioEl.webkitPreservesPitch = true;
    audioEl.playbackRate = playbackRate;

    audioEl.addEventListener('loadedmetadata', () => {
      applyPlaybackRate();
      updatePlayerUI();
      updateMediaPositionState();
    });

    audioEl.addEventListener('play', () => {
      updateMediaSessionState('playing');
      updatePlayerUI();
      refreshAllBadges();
    });

    audioEl.addEventListener('pause', () => {
      if (!audioEl.ended && currentSlug && currentMode === 'audio' && audioEl.getAttribute('src') && !audioEl.error) {
        savePosition(currentSlug, audioEl.currentTime, audioEl.duration, true);
        updateMediaSessionState('paused');
        updatePlayerUI();
        refreshAllBadges();
      }
    });

    audioEl.addEventListener('timeupdate', () => {
      if (!isSeeking) {
        updateProgressUI();
      }
      const now = Math.floor(audioEl.currentTime);
      if (currentSlug && Math.abs(now - lastSavedTime) >= 4) {
        lastSavedTime = now;
        savePosition(currentSlug, audioEl.currentTime, audioEl.duration);
        updateMediaPositionState();
        if (audioEl.duration > 0 && audioEl.currentTime / audioEl.duration >= 0.9) {
          markTopicCompleted(currentSlug);
        }
      }
    });

    audioEl.addEventListener('ended', () => {
      if (currentSlug) {
        markTopicCompleted(currentSlug);
        clearPosition(currentSlug);
      }
      if (autoNext) {
        const idx = getTopicIndex(currentSlug);
        if (idx >= 0 && idx < PLAYLIST.length - 1) {
          const nextTopic = PLAYLIST[idx + 1];
          playSlug(nextTopic.slug, { restart: true });
          return;
        }
      }
      updateMediaSessionState('none');
      updatePlayerUI();
      refreshAllBadges();
    });

    audioEl.addEventListener('waiting', () => {
      setStatusText('Buffering...');
    });

    audioEl.addEventListener('playing', () => {
      setStatusText('');
      updateMediaPositionState();
    });

    audioEl.addEventListener('error', () => {
      const failedSlug = currentSlug;
      const wasAudioMode = currentMode === 'audio';
      audioEl.removeAttribute('src');
      audioEl.removeAttribute('data-slug');
      try {
        audioEl.load();
      } catch {
        // Ignore
      }
      if (failedSlug && wasAudioMode) {
        startTtsFallback(failedSlug);
      } else {
        updatePlayerUI();
        refreshAllBadges();
      }
    });

    document.body.appendChild(audioEl);
    return audioEl;
  }

  function applyPlaybackRate() {
    if (audioEl) {
      audioEl.defaultPlaybackRate = playbackRate;
      audioEl.playbackRate = playbackRate;
      audioEl.preservesPitch = true;
      audioEl.webkitPreservesPitch = true;
    }
  }

  function setupMediaSession(slug) {
    if (!('mediaSession' in navigator)) return;
    const topic = getTopicBySlug(slug);

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: topic.title,
        artist: 'Java & Spring Boot SDE-2 Hub',
        album: topic.category,
        artwork: [
          { src: absolutePath('icons/icon-192.png'), sizes: '192x192', type: 'image/png' },
          { src: absolutePath('icons/icon-512.png'), sizes: '512x512', type: 'image/png' }
        ]
      });
    } catch {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: topic.title,
        artist: 'Java & Spring Boot SDE-2 Hub',
        album: topic.category
      });
    }

    const bind = (action, handler) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported
      }
    };

    bind('play', () => resume());
    bind('pause', () => pause());
    bind('seekbackward', (details) => skipBy(-(details?.seekOffset || 15)));
    bind('seekforward', (details) => skipBy(details?.seekOffset || 15));
    bind('seekto', (details) => {
      if (currentMode === 'audio' && audioEl && Number.isFinite(details?.seekTime)) {
        audioEl.currentTime = Math.max(0, Math.min(details.seekTime, audioEl.duration || details.seekTime));
        updateMediaPositionState();
        updateProgressUI();
      }
    });
    bind('previoustrack', () => playPrevTrack());
    bind('nexttrack', () => playNextTrack());
    bind('stop', () => stop());
  }

  function updateMediaSessionState(state) {
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.playbackState = state;
      } catch {
        // Ignore
      }
    }
  }

  function updateMediaPositionState() {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
    if (currentMode !== 'audio' || !audioEl) return;
    const dur = audioEl.duration;
    const pos = audioEl.currentTime;
    if (Number.isFinite(dur) && dur > 0 && Number.isFinite(pos) && pos >= 0 && pos <= dur) {
      try {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: audioEl.playbackRate || 1.0,
          position: pos
        });
      } catch {
        // Ignore
      }
    }
  }

  function playSlug(slug, options = {}) {
    const topic = getTopicBySlug(slug);
    stopTtsOnly();

    currentSlug = topic.slug;
    currentMode = 'audio';
    lastSavedTime = 0;

    const el = ensureAudioElement();
    const targetSrc = audioUrl(topic.slug);
    const savedPos = options.restart ? 0 : (loadPositions()[topic.slug]?.time || 0);

    showPlayer();
    setupMediaSession(topic.slug);

    if (el.getAttribute('data-slug') !== topic.slug || el.error || !el.getAttribute('src')) {
      if (el._seekOnLoad) {
        el.removeEventListener('loadedmetadata', el._seekOnLoad);
        el._seekOnLoad = null;
      }
      el.setAttribute('data-slug', topic.slug);
      el.src = targetSrc;
      if (savedPos > 3) {
        const seekOnLoad = () => {
          el._seekOnLoad = null;
          if (el.duration && savedPos < el.duration - 5) {
            el.currentTime = savedPos;
          }
        };
        el._seekOnLoad = seekOnLoad;
        el.addEventListener('loadedmetadata', seekOnLoad, { once: true });
      }
      el.load();
    } else if (options.restart) {
      el.currentTime = 0;
    }

    applyPlaybackRate();
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => {
        if (err.name === 'NotAllowedError') {
          setStatusText('Tap ▶ to start audio');
        }
        updatePlayerUI();
      });
    }

    try {
      localStorage.setItem(STORAGE_LAST, topic.slug);
    } catch {
      // Ignore
    }
    window.HubCloudSync?.recordLastPlayed?.(topic.slug);

    updatePlayerUI();
    renderQueueList();
    refreshAllBadges();

    if ('caches' in window && navigator.onLine) {
      cacheLectureAudio(topic.slug);
    }
  }

  function pause() {
    if (currentMode === 'audio' && audioEl) {
      audioEl.pause();
    } else if (currentMode === 'tts' && ttsPlaying) {
      ttsPaused = true;
      window.speechSynthesis?.pause();
      updateMediaSessionState('paused');
      updatePlayerUI();
    }
    refreshAllBadges();
  }

  function canToggleCurrent(slug) {
    if (!slug || currentSlug !== slug) return false;
    if (currentMode === 'tts') return ttsPlaying;
    return Boolean(audioEl && audioEl.getAttribute('src') && !audioEl.error);
  }

  function resume() {
    if (currentMode === 'audio' && audioEl) {
      if ((!audioEl.getAttribute('src') || audioEl.error) && currentSlug) {
        playSlug(currentSlug);
        return;
      }
      applyPlaybackRate();
      audioEl.play().catch(() => {});
    } else if (currentMode === 'tts' && ttsPlaying) {
      ttsPaused = false;
      if (window.speechSynthesis?.paused) {
        window.speechSynthesis.resume();
      } else {
        speakTtsChunk(ttsIndex);
      }
      updateMediaSessionState('playing');
      updatePlayerUI();
    } else if (currentSlug) {
      playSlug(currentSlug);
    } else {
      const last = localStorage.getItem(STORAGE_LAST) || PLAYLIST[0].slug;
      playSlug(last);
    }
    refreshAllBadges();
  }

  function togglePlayPause() {
    if (isCurrentlyPlaying()) {
      pause();
    } else {
      resume();
    }
  }

  function stop() {
    if (audioEl) {
      if (currentMode === 'audio' && currentSlug && audioEl.currentTime > 0) {
        savePosition(currentSlug, audioEl.currentTime, audioEl.duration);
      }
      audioEl.pause();
    }
    stopTtsOnly();
    currentMode = 'audio';
    updateMediaSessionState('none');
    updatePlayerUI();
    refreshAllBadges();
  }

  function skipBy(seconds) {
    if (currentMode === 'audio' && audioEl && Number.isFinite(audioEl.duration)) {
      const next = Math.max(0, Math.min(audioEl.currentTime + seconds, audioEl.duration - 0.5));
      audioEl.currentTime = next;
      savePosition(currentSlug, next, audioEl.duration);
      updateProgressUI();
      updateMediaPositionState();
    } else if (currentMode === 'tts' && ttsPlaying) {
      window.speechSynthesis?.cancel();
      const delta = seconds > 0 ? 3 : -3;
      ttsIndex = Math.max(0, Math.min(ttsChunks.length - 1, ttsIndex + delta));
      ttsPaused = false;
      speakTtsChunk(ttsIndex);
    }
  }

  function playPrevTrack() {
    if (!currentSlug) return;
    if (currentMode === 'audio' && audioEl && audioEl.currentTime > 5) {
      audioEl.currentTime = 0;
      updateProgressUI();
      return;
    }
    const idx = getTopicIndex(currentSlug);
    const prevIdx = idx > 0 ? idx - 1 : PLAYLIST.length - 1;
    playSlug(PLAYLIST[prevIdx].slug, { restart: true });
  }

  function playNextTrack() {
    if (!currentSlug) {
      playSlug(PLAYLIST[0].slug);
      return;
    }
    const idx = getTopicIndex(currentSlug);
    const nextIdx = (idx + 1) % PLAYLIST.length;
    playSlug(PLAYLIST[nextIdx].slug, { restart: true });
  }

  function setSpeed(rate) {
    playbackRate = rate;
    try {
      localStorage.setItem(STORAGE_SPEED, String(rate));
    } catch {
      // Ignore
    }
    applyPlaybackRate();
    updateSpeedUI();
    updateMediaPositionState();
    window.HubCloudSync?.recordSpeed(rate);
    if (currentMode === 'tts' && ttsPlaying && !ttsPaused) {
      window.speechSynthesis?.cancel();
      speakTtsChunk(ttsIndex);
    }
  }

  function cycleSpeed() {
    const idx = SPEEDS.indexOf(playbackRate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(next);
  }

  function toggleAutoNext() {
    autoNext = !autoNext;
    try {
      localStorage.setItem(STORAGE_AUTONEXT, String(autoNext));
    } catch {
      // Ignore
    }
    updateAutoNextUI();
    window.HubCloudSync?.recordAutoNext(autoNext);
  }

  function isCurrentlyPlaying() {
    if (currentMode === 'audio') {
      return !!(audioEl && !audioEl.paused && !audioEl.ended && currentSlug);
    }
    return ttsPlaying && !ttsPaused;
  }

  async function startTtsFallback(slug) {
    if (!('speechSynthesis' in window)) {
      currentMode = 'audio';
      setStatusText('Audio unavailable offline');
      updatePlayerUI();
      refreshAllBadges();
      return;
    }
    try {
      const res = await fetch(scriptUrl(slug));
      if (!res.ok) throw new Error('Script missing');
      const text = await res.text();
      if (currentSlug !== slug) return;
      currentMode = 'tts';
      ttsChunks = chunkTextForTts(text);
      ttsIndex = 0;
      ttsPlaying = true;
      ttsPaused = false;
      ttsVoice = selectBestTtsVoice();
      setStatusText('Voice fallback');
      updateMediaSessionState('playing');
      updatePlayerUI();
      refreshAllBadges();
      speakTtsChunk(0);
    } catch {
      if (currentSlug !== slug) return;
      currentMode = 'audio';
      setStatusText('Audio unavailable offline');
      updatePlayerUI();
      refreshAllBadges();
    }
  }

  function stopTtsOnly() {
    ttsPlaying = false;
    ttsPaused = false;
    clearInterval(window._jsbSpeechKeepAlive);
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  function selectBestTtsVoice() {
    const voices = window.speechSynthesis?.getVoices() || [];
    const preferred = ['Neerja', 'Rishi', 'Samantha', 'Daniel', 'Karen', 'Google UK English', 'Google US English'];
    for (const p of preferred) {
      const v = voices.find((item) => item.name.includes(p));
      if (v) return v;
    }
    return voices.find((v) => v.lang.startsWith('en')) || voices[0] || null;
  }

  function chunkTextForTts(text) {
    const sentences = text.split(/(?<=[.!?])\s+/);
    const out = [];
    let buf = '';
    for (const s of sentences) {
      if ((buf + ' ' + s).length > 180) {
        if (buf.trim()) out.push(buf.trim());
        buf = s;
      } else {
        buf = buf ? `${buf} ${s}` : s;
      }
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  function speakTtsChunk(idx) {
    if (!ttsPlaying || idx >= ttsChunks.length) {
      const finished = ttsPlaying && idx >= ttsChunks.length;
      stopTtsOnly();
      if (finished) {
        currentMode = 'audio';
        setStatusText('');
        updateMediaSessionState('none');
        if (autoNext && currentSlug) {
          const topicIdx = getTopicIndex(currentSlug);
          if (topicIdx >= 0 && topicIdx < PLAYLIST.length - 1) {
            playSlug(PLAYLIST[topicIdx + 1].slug, { restart: true });
            return;
          }
        }
      }
      updatePlayerUI();
      refreshAllBadges();
      return;
    }
    ttsIndex = idx;
    const u = new SpeechSynthesisUtterance(ttsChunks[idx]);
    if (ttsVoice) u.voice = ttsVoice;
    u.rate = playbackRate;
    u.onend = () => {
      if (ttsPlaying && !ttsPaused) speakTtsChunk(idx + 1);
    };
    u.onerror = () => {
      if (ttsPlaying && !ttsPaused) setTimeout(() => speakTtsChunk(idx + 1), 300);
    };
    clearInterval(window._jsbSpeechKeepAlive);
    window._jsbSpeechKeepAlive = setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10000);
    window.speechSynthesis.speak(u);
    updateProgressUI();
  }

  function createPlayer() {
    if (playerEl) return;

    playerEl = document.createElement('div');
    playerEl.className = 'audio-player';
    playerEl.innerHTML = `
      <div class="audio-queue-drawer" aria-hidden="true">
        <div class="audio-queue-header">
          <div>
            <strong>🎧 Audio Revision Queue (${PLAYLIST.length} Modules)</strong>
            <span class="audio-queue-sub">Auto-plays seamlessly even with screen locked</span>
          </div>
          <div class="audio-queue-actions">
            <button type="button" class="queue-pill-btn queue-autonext-btn"></button>
            <button type="button" class="queue-close-btn" title="Close Queue">✕</button>
          </div>
        </div>
        <div class="audio-queue-list"></div>
      </div>

      <div class="audio-player-inner">
        <div class="audio-seek-track" role="slider" aria-label="Seek audio" tabindex="0">
          <div class="audio-progress-bar">
            <div class="audio-progress-fill"></div>
          </div>
        </div>
        <div class="audio-player-content">
          <div class="audio-info">
            <div class="audio-title">
              <span class="audio-badge-dot"></span>
              <span class="audio-topic-name">Select a module</span>
            </div>
            <div class="audio-meta-row">
              <span class="audio-time">0:00 / 0:00</span>
              <span class="audio-status-msg"></span>
            </div>
          </div>

          <div class="audio-controls">
            <button type="button" class="audio-btn audio-prev-track" title="Previous Lecture" aria-label="Previous Lecture">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="19,20 9,12 19,4"/><rect x="5" y="4" width="2.5" height="16"/>
              </svg>
            </button>
            <button type="button" class="audio-btn audio-skip-back" title="Rewind 15s" aria-label="Rewind 15 seconds">-15</button>
            <button type="button" class="audio-btn audio-play-pause" title="Play / Pause" aria-label="Play or Pause">
              <svg class="play-icon" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="6,3 20,12 6,21"/>
              </svg>
              <svg class="pause-icon" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" style="display:none">
                <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
              </svg>
            </button>
            <button type="button" class="audio-btn audio-skip-fwd" title="Forward 15s" aria-label="Forward 15 seconds">+15</button>
            <button type="button" class="audio-btn audio-next-track" title="Next Lecture" aria-label="Next Lecture">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5,4 15,12 5,20"/><rect x="16.5" y="4" width="2.5" height="16"/>
              </svg>
            </button>
            <button type="button" class="audio-btn audio-speed" title="Playback Speed">1x</button>
            <button type="button" class="audio-btn audio-save-offline" title="Save lecture for offline listening" aria-label="Save offline">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </button>
            <button type="button" class="audio-btn audio-queue-toggle" title="Open Lecture Queue" aria-label="Toggle Queue">☰</button>
            <button type="button" class="audio-btn audio-close" title="Close Player" aria-label="Close Player">✕</button>
          </div>
        </div>
      </div>
    `;

    playerEl.querySelector('.audio-play-pause').addEventListener('click', togglePlayPause);
    playerEl.querySelector('.audio-skip-back').addEventListener('click', () => skipBy(-15));
    playerEl.querySelector('.audio-skip-fwd').addEventListener('click', () => skipBy(15));
    playerEl.querySelector('.audio-prev-track').addEventListener('click', playPrevTrack);
    playerEl.querySelector('.audio-next-track').addEventListener('click', playNextTrack);
    playerEl.querySelector('.audio-speed').addEventListener('click', cycleSpeed);
    playerEl.querySelector('.audio-queue-toggle').addEventListener('click', toggleQueueDrawer);
    playerEl.querySelector('.queue-close-btn').addEventListener('click', () => setQueueOpen(false));
    playerEl.querySelector('.queue-autonext-btn').addEventListener('click', toggleAutoNext);
    playerEl.querySelector('.audio-save-offline').addEventListener('click', async () => {
      if (!currentSlug) return;
      setStatusText('Saving offline...');
      const ok = await cacheLectureAudio(currentSlug);
      setStatusText(ok ? 'Saved for offline' : 'Save failed');
      setTimeout(() => setStatusText(''), 2500);
    });
    playerEl.querySelector('.audio-close').addEventListener('click', () => {
      stop();
      setQueueOpen(false);
      hidePlayer();
    });

    const seekTrack = playerEl.querySelector('.audio-seek-track');
    const seekFromClientX = (clientX, immediateSync = false) => {
      if (currentMode !== 'audio' || !audioEl || !Number.isFinite(audioEl.duration) || audioEl.duration <= 0) return;
      const rect = seekTrack.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      audioEl.currentTime = ratio * audioEl.duration;
      savePosition(currentSlug, audioEl.currentTime, audioEl.duration, immediateSync);
      updateProgressUI();
      updateMediaPositionState();
    };

    seekTrack.addEventListener('click', (e) => seekFromClientX(e.clientX, true));
    seekTrack.addEventListener('touchstart', (e) => {
      isSeeking = true;
      if (e.touches[0]) seekFromClientX(e.touches[0].clientX, false);
    }, { passive: true });
    seekTrack.addEventListener('touchmove', (e) => {
      if (e.touches[0]) seekFromClientX(e.touches[0].clientX, false);
    }, { passive: true });
    seekTrack.addEventListener('touchend', () => {
      isSeeking = false;
      if (currentMode === 'audio' && audioEl && currentSlug) {
        savePosition(currentSlug, audioEl.currentTime, audioEl.duration, true);
      }
    }, { passive: true });

    document.body.appendChild(playerEl);
    updateAutoNextUI();
    updateSpeedUI();
    renderQueueList();
  }

  function showPlayer() {
    createPlayer();
    playerEl.classList.add('visible');
    document.body.classList.add('has-audio-player');
  }

  function hidePlayer() {
    if (playerEl) {
      playerEl.classList.remove('visible');
      document.body.classList.remove('has-audio-player');
    }
  }

  function setStatusText(msg) {
    const el = playerEl?.querySelector('.audio-status-msg');
    if (el) el.textContent = msg ? ` • ${msg}` : '';
  }

  function toggleQueueDrawer() {
    setQueueOpen(!queueOpen);
  }

  function setQueueOpen(open) {
    queueOpen = open;
    if (!playerEl) return;
    const drawer = playerEl.querySelector('.audio-queue-drawer');
    if (drawer) {
      drawer.classList.toggle('open', queueOpen);
      drawer.setAttribute('aria-hidden', String(!queueOpen));
    }
    playerEl.querySelector('.audio-queue-toggle')?.classList.toggle('active', queueOpen);
    if (queueOpen) renderQueueList();
  }

  function renderQueueList() {
    const list = playerEl?.querySelector('.audio-queue-list');
    if (!list) return;
    const positions = loadPositions();

    list.innerHTML = PLAYLIST.map((item, i) => {
      const active = item.slug === currentSlug;
      const playing = active && isCurrentlyPlaying();
      const dur = metadataMap[item.slug]?.duration || 0;
      const pos = positions[item.slug]?.time || 0;
      const completed = isTopicCompleted(item.slug);
      const offline = cachedSet.has(item.slug);

      let metaParts = [];
      if (dur > 0) metaParts.push(formatMinsShort(dur));
      if (pos > 5 && dur > 0 && pos < dur - 5) metaParts.push(`${formatTime(pos)} in`);
      if (offline) metaParts.push('Offline ✓');
      if (completed) metaParts.push('Done ✓');

      return `
        <button type="button" class="audio-queue-item ${active ? 'active' : ''}" data-queue-slug="${item.slug}">
          <span class="queue-idx">${playing ? '▶' : i + 1}</span>
          <span class="queue-item-info">
            <span class="queue-item-title">${item.title}</span>
            <span class="queue-item-meta">${item.category}${metaParts.length ? ' · ' + metaParts.join(' · ') : ''}</span>
          </span>
        </button>
      `;
    }).join('');

    list.querySelectorAll('.audio-queue-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-queue-slug');
        if (canToggleCurrent(slug)) {
          togglePlayPause();
        } else {
          playSlug(slug);
        }
      });
    });
  }

  function updateAutoNextUI() {
    const btn = playerEl?.querySelector('.queue-autonext-btn');
    if (btn) {
      btn.textContent = `Auto-Next: ${autoNext ? 'ON' : 'OFF'}`;
      btn.classList.toggle('on', autoNext);
    }
  }

  function updateSpeedUI() {
    const speedBtn = playerEl?.querySelector('.audio-speed');
    if (speedBtn) {
      speedBtn.textContent = `${playbackRate}x`;
    }
  }

  function updateProgressUI() {
    if (!playerEl) return;
    const fill = playerEl.querySelector('.audio-progress-fill');
    const timeEl = playerEl.querySelector('.audio-time');

    if (currentMode === 'audio' && audioEl) {
      const cur = audioEl.currentTime || 0;
      const dur = Number.isFinite(audioEl.duration) && audioEl.duration > 0
        ? audioEl.duration
        : (metadataMap[currentSlug]?.duration || 0);
      const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
      if (fill) fill.style.width = `${pct.toFixed(2)}%`;
      if (timeEl) timeEl.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
    } else if (currentMode === 'tts') {
      const pct = ttsChunks.length ? (ttsIndex / ttsChunks.length) * 100 : 0;
      if (fill) fill.style.width = `${pct.toFixed(1)}%`;
      if (timeEl) timeEl.textContent = `${Math.round(pct)}% (Voice Fallback)`;
    }
  }

  function updatePlayerUI() {
    if (!playerEl) return;
    const topic = currentSlug ? getTopicBySlug(currentSlug) : null;
    const titleEl = playerEl.querySelector('.audio-topic-name');
    if (titleEl) titleEl.textContent = topic ? topic.title : 'Select a module';

    const playing = isCurrentlyPlaying();
    const playIcon = playerEl.querySelector('.play-icon');
    const pauseIcon = playerEl.querySelector('.pause-icon');
    if (playIcon && pauseIcon) {
      playIcon.style.display = playing ? 'none' : '';
      pauseIcon.style.display = playing ? '' : 'none';
    }

    const offlineBtn = playerEl.querySelector('.audio-save-offline');
    if (offlineBtn) {
      offlineBtn.classList.toggle('saved', Boolean(currentSlug && cachedSet.has(currentSlug)));
    }

    updateSpeedUI();
    updateAutoNextUI();
    updateProgressUI();
  }

  function getLectureSlug() {
    const attrSlug =
      document.querySelector('[data-lecture-listen]')?.getAttribute('data-lecture-listen') ||
      document.querySelector('[data-lecture-float-listen]')?.getAttribute('data-lecture-float-listen');
    if (attrSlug) return attrSlug;
    const match = window.location.pathname.match(/pages\/([^/]+?)(?:\.html)?\/?$/i);
    return match ? match[1] : null;
  }

  function setupLecturePage() {
    const slug = getLectureSlug();
    if (!slug) return;

    const heroEl = document.querySelector('.detail-hero');
    let actions = heroEl?.querySelector('.lecture-audio-actions');

    if (heroEl && !actions) {
      actions = document.createElement('div');
      actions.className = 'lecture-audio-actions';
      actions.setAttribute('data-lecture-actions', slug);
      actions.innerHTML = `
        <button type="button" class="listen-btn" data-lecture-listen="${slug}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path d="M3 18v-6a9 9 0 0 1 18 0v6"/>
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>
          </svg>
          <span>▶ Listen Audio</span>
        </button>
        <button type="button" class="secondary-audio-btn restart-audio-btn" data-lecture-restart="${slug}" title="Restart audio from beginning" style="display:none">↻ Restart</button>
        <button type="button" class="secondary-audio-btn offline-lecture-btn" data-lecture-offline="${slug}">📥 Save Offline</button>
        <button type="button" class="secondary-audio-btn complete-lecture-btn" data-lecture-complete="${slug}">○ Mark Completed</button>
      `;
      heroEl.appendChild(actions);
    }

    const bindPlayClick = (btn) => {
      if (!btn || btn.dataset.audioBound) return;
      btn.dataset.audioBound = '1';
      btn.addEventListener('click', () => {
        if (canToggleCurrent(slug)) {
          togglePlayPause();
        } else {
          playSlug(slug);
        }
      });
    };

    document.querySelectorAll(`[data-lecture-listen="${slug}"], [data-lecture-float-listen="${slug}"]`).forEach(bindPlayClick);

    const restartBtn = document.querySelector(`[data-lecture-restart="${slug}"]`);
    if (restartBtn && !restartBtn.dataset.audioBound) {
      restartBtn.dataset.audioBound = '1';
      restartBtn.addEventListener('click', () => playSlug(slug, { restart: true }));
    }

    const offlineBtn = document.querySelector(`[data-lecture-offline="${slug}"]`);
    if (offlineBtn && !offlineBtn.dataset.audioBound) {
      offlineBtn.dataset.audioBound = '1';
      offlineBtn.addEventListener('click', async () => {
        offlineBtn.disabled = true;
        offlineBtn.textContent = 'Saving...';
        const ok = await cacheLectureAudio(slug);
        offlineBtn.disabled = false;
        offlineBtn.textContent = ok ? '✓ Saved Offline' : 'Retry Save';
        offlineBtn.classList.toggle('saved', ok);
      });
    }

    const completeBtn = document.querySelector(`[data-lecture-complete="${slug}"]`);
    if (completeBtn && !completeBtn.dataset.audioBound) {
      completeBtn.dataset.audioBound = '1';
      completeBtn.addEventListener('click', () => {
        try {
          const prog = JSON.parse(localStorage.getItem(STORAGE_PROGRESS) || '{}');
          if (prog[slug]) {
            delete prog[slug];
          } else {
            prog[slug] = true;
          }
          localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(prog));
          window.HubCloudSync?.recordProgress(slug, Boolean(prog[slug]));
          window.dispatchEvent(new CustomEvent('jsb-progress-updated', { detail: { slug, completed: Boolean(prog[slug]) } }));
        } catch {
          // Ignore
        }
        refreshAllBadges();
      });
    }

    refreshAllBadges();
  }

  function setupHomePage() {
    const cards = document.querySelectorAll('.topic-card');
    if (!cards.length) return;

    cards.forEach((card) => {
      const linkEl = card.matches('a[href]') ? card : card.querySelector('a[href]');
      const href = linkEl?.getAttribute('href') || '';
      const m = href.match(/pages\/([^/]+?)\.html/);
      const existingBtn = card.querySelector('.card-listen-btn');
      const slug = existingBtn?.getAttribute('data-card-listen') || (m ? m[1] : null);
      if (!slug) return;

      let btn = existingBtn;
      if (!btn) {
        const footer = card.querySelector('.card-footer');
        if (!footer) return;
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'card-listen-btn';
        btn.setAttribute('data-card-listen', slug);
        btn.title = 'Listen to audio lecture';
        btn.textContent = '▶ Listen Audio';
        footer.insertBefore(btn, footer.firstChild);
      }

      if (!btn.dataset.audioBound) {
        btn.dataset.audioBound = '1';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (canToggleCurrent(slug)) {
            togglePlayPause();
          } else {
            playSlug(slug);
          }
        });
      }
    });

    const playAllBtn = document.getElementById('walk-play-btn');
    const queueBtn = document.getElementById('walk-queue-btn');
    const downloadAllBtn = document.getElementById('walk-offline-btn');

    if (playAllBtn) {
      playAllBtn.addEventListener('click', () => {
        const last = localStorage.getItem(STORAGE_LAST);
        const target = last && getTopicIndex(last) >= 0 ? last : PLAYLIST[0].slug;
        if (canToggleCurrent(target)) {
          togglePlayPause();
        } else {
          playSlug(target);
        }
      });
    }

    if (queueBtn) {
      queueBtn.addEventListener('click', () => {
        showPlayer();
        setQueueOpen(true);
      });
    }

    if (downloadAllBtn) {
      downloadAllBtn.addEventListener('click', async () => {
        if (cachedSet.size === PLAYLIST.length) {
          await clearAudioCache();
          return;
        }
        batchDownloadFailure = null;
        downloadAllBtn.disabled = true;
        const res = await cacheAllLectures((done, total) => {
          downloadAllBtn.textContent = `📥 Downloading ${done} / ${total}...`;
        });
        downloadAllBtn.disabled = false;
        batchDownloadFailure = res.ok < res.total ? { ok: res.ok, total: res.total } : null;
        refreshAllBadges();
      });
    }

    refreshAllBadges();
  }

  function refreshAllBadges() {
    const positions = loadPositions();
    const playing = isCurrentlyPlaying();

    document.querySelectorAll('[data-lecture-listen]').forEach((btn) => {
      const slug = btn.getAttribute('data-lecture-listen');
      const span = btn.querySelector('span');
      const dur = metadataMap[slug]?.duration || 0;
      const pos = positions[slug]?.time || 0;
      const isThis = currentSlug === slug;

      btn.classList.toggle('playing', isThis && playing);

      if (span) {
        if (isThis && playing) {
          span.textContent = '⏸ Playing Audio';
        } else if (isThis && !playing && canToggleCurrent(slug)) {
          span.textContent = currentMode === 'audio' ? `▶ Resume (${formatTime(audioEl.currentTime)})` : '▶ Resume';
        } else if (pos > 5 && dur > 0 && pos < dur - 5) {
          span.textContent = `▶ Resume · ${formatMinsShort(dur - pos)} left`;
        } else if (dur > 0) {
          span.textContent = `▶ Listen · ${formatMinsShort(dur)}`;
        } else {
          span.textContent = '▶ Listen Audio';
        }
      }

      const restartBtn = document.querySelector(`[data-lecture-restart="${slug}"]`);
      if (restartBtn) {
        restartBtn.style.display = (pos > 5 || (isThis && (audioEl?.currentTime || 0) > 5)) ? '' : 'none';
      }
    });

    document.querySelectorAll('[data-lecture-float-listen]').forEach((btn) => {
      const slug = btn.getAttribute('data-lecture-float-listen');
      const span = btn.querySelector('span') || btn;
      const dur = metadataMap[slug]?.duration || 0;
      const pos = positions[slug]?.time || 0;
      const isThis = currentSlug === slug;

      btn.classList.toggle('playing', isThis && playing);

      if (isThis && playing) {
        span.textContent = '⏸ Playing';
      } else if (isThis && !playing && canToggleCurrent(slug)) {
        span.textContent = '▶ Resume';
      } else if (pos > 5 && dur > 0 && pos < dur - 5) {
        span.textContent = `▶ ${formatMinsShort(dur - pos)} left`;
      } else if (dur > 0) {
        span.textContent = `▶ Listen · ${formatMinsShort(dur)}`;
      } else {
        span.textContent = '▶ Listen';
      }
    });

    document.querySelectorAll('[data-lecture-offline]').forEach((btn) => {
      const slug = btn.getAttribute('data-lecture-offline');
      const saved = cachedSet.has(slug);
      btn.classList.toggle('saved', saved);
      if (!btn.disabled) {
        btn.textContent = saved ? '✓ Saved Offline' : '📥 Save Offline';
      }
    });

    const playerOfflineBtn = playerEl?.querySelector('.audio-save-offline');
    if (playerOfflineBtn) {
      playerOfflineBtn.classList.toggle('saved', Boolean(currentSlug && cachedSet.has(currentSlug)));
    }

    document.querySelectorAll('[data-lecture-complete]').forEach((btn) => {
      const slug = btn.getAttribute('data-lecture-complete');
      const done = isTopicCompleted(slug);
      btn.classList.toggle('saved', done);
      btn.textContent = done ? '✓ Completed' : '○ Mark Completed';
    });

    document.querySelectorAll('[data-card-listen]').forEach((btn) => {
      const slug = btn.getAttribute('data-card-listen');
      const dur = metadataMap[slug]?.duration || 0;
      const pos = positions[slug]?.time || 0;
      const isThis = currentSlug === slug;
      const card = btn.closest('.topic-card');

      btn.classList.toggle('playing', isThis && playing);
      if (card) card.classList.toggle('is-playing', isThis && playing);

      if (isThis && playing) {
        btn.textContent = '⏸ Playing Audio';
      } else if (isThis && !playing && canToggleCurrent(slug)) {
        btn.textContent = currentMode === 'audio' ? `▶ Resume (${formatTime(audioEl.currentTime)})` : '▶ Resume';
      } else if (pos > 5 && dur > 0 && pos < dur - 5) {
        btn.textContent = `▶ Resume · ${formatMinsShort(dur - pos)} left`;
      } else if (dur > 0) {
        btn.textContent = `▶ Listen · ${formatMinsShort(dur)}`;
      } else {
        btn.textContent = '▶ Listen Audio';
      }
    });

    const playAllBtn = document.getElementById('walk-play-btn');
    if (playAllBtn) {
      const last = localStorage.getItem(STORAGE_LAST);
      const lastTopic = last ? getTopicBySlug(last) : null;
      if (playing && currentSlug) {
        playAllBtn.textContent = `⏸ Pause: ${getTopicBySlug(currentSlug).title}`;
      } else if (lastTopic && positions[last]?.time > 5) {
        playAllBtn.textContent = `▶ Resume: ${lastTopic.title}`;
      } else {
        playAllBtn.textContent = `▶ Start Audio Revision (All ${PLAYLIST.length})`;
      }
    }

    const downloadAllBtn = document.getElementById('walk-offline-btn');
    if (downloadAllBtn && !downloadAllBtn.disabled) {
      if (cachedSet.size === PLAYLIST.length) {
        batchDownloadFailure = null;
        downloadAllBtn.textContent = `✓ All ${PLAYLIST.length} Saved Offline (Clear)`;
        downloadAllBtn.classList.add('saved');
      } else if (batchDownloadFailure) {
        downloadAllBtn.textContent = `Saved ${batchDownloadFailure.ok}/${batchDownloadFailure.total} — Retry`;
        downloadAllBtn.classList.remove('saved');
      } else if (cachedSet.size > 0) {
        downloadAllBtn.textContent = `📥 Save All Offline (${cachedSet.size}/${PLAYLIST.length})`;
        downloadAllBtn.classList.remove('saved');
      } else {
        downloadAllBtn.textContent = '📥 Save All for Offline Prep';
        downloadAllBtn.classList.remove('saved');
      }
    }

    if (queueOpen) renderQueueList();
  }

  function init() {
    setupLecturePage();
    setupHomePage();
    loadMetadata();
    refreshCachedSet();

    window.addEventListener('jsb-progress-updated', refreshAllBadges);
    window.addEventListener('jsb-sync-updated', () => {
      const savedRate = parseFloat(localStorage.getItem(STORAGE_SPEED) || '1.0');
      if (SPEEDS.includes(savedRate)) playbackRate = savedRate;
      autoNext = localStorage.getItem(STORAGE_AUTONEXT) !== 'false';
      applyPlaybackRate();
      updateSpeedUI();
      updateAutoNextUI();
      if (!isCurrentlyPlaying() && currentSlug && audioEl && Number.isFinite(audioEl.duration)) {
        const syncedPos = loadPositions()[currentSlug]?.time;
        if (Number.isFinite(syncedPos) && syncedPos >= 0 && syncedPos < audioEl.duration - 2) {
          audioEl.currentTime = syncedPos;
        }
      }
      updatePlayerUI();
      refreshAllBadges();
    });

    window.addEventListener('pagehide', () => {
      if (currentMode === 'audio' && audioEl && currentSlug && audioEl.currentTime > 0) {
        savePosition(currentSlug, audioEl.currentTime, audioEl.duration);
      }
    });

    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.JSBAudioPlayer = {
    play: playSlug,
    pause,
    resume,
    stop,
    toggle: togglePlayPause,
    next: playNextTrack,
    prev: playPrevTrack,
    setSpeed,
    isPlaying: isCurrentlyPlaying,
    playlist: PLAYLIST
  };
})();
