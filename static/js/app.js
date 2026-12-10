/**
 * Web Stream Deck - Client Application Logic
 * Ultra-responsive touch handling, WebSockets, Live Previews, Audio Synthesis, and Offline QR
 */

(function () {
  'use strict';

  // --- STATE ---
  let config = {
    activePageId: 'page_streaming',
    settings: {
      columns: 4,
      rows: 3,
      hapticFeedback: true,
      soundFeedback: true,
      wakeLock: true
    },
    pages: []
  };

  let isEditMode = false;
  let currentEditingButton = null;
  let cachedAudioDevices = [];
  let currentDefaultAudio = null;
  let ws = null;
  let wsReconnectTimer = null;
  let wakeLockSentinel = null;
  let audioContext = null;
  let serverIp = window.location.hostname;
  let serverPort = window.location.port || '5000';
  let qrCodeInstance = null;
  let serverHostname = 'streamdeck';
  let serverLocalUrl = '';

  // Preset Color Palettes
  const COLOR_PRESETS = [
    { name: 'Obsidian', hex: '#1e293b' },
    { name: 'Neon Mavi', hex: '#0284c7' },
    { name: 'Siber Cyan', hex: '#06b6d4' },
    { name: 'Yayıncı Moru', hex: '#8b5cf6' },
    { name: 'Fuşya', hex: '#ec4899' },
    { name: 'Kırmızı', hex: '#dc2626' },
    { name: 'Turuncu', hex: '#ea580c' },
    { name: 'Kehribar', hex: '#d97706' },
    { name: 'Zümrüt Yeşil', hex: '#059669' },
    { name: 'Gece Siyahı', hex: '#0f172a' }
  ];

  // Preset Emojis for quick icon selection
  const POPULAR_EMOJIS = [
    '🎙️', '🔊', '🔇', '🎧', '🎮', '📺', '📸', '📹',
    '▶️', '⏸️', '⏭️', '⏮️', '🛑', '🔥', '⚡', '💻',
    '🚀', '⭐', '❤️', '💬', '🔔', '✂️', '📁', '🔑'
  ];

  // --- DOM ELEMENTS ---
  const el = {
    statusPill: document.getElementById('statusPill'),
    statusText: document.getElementById('statusText'),
    gpuTempText: document.getElementById('gpuTempText'),
    cpuTempText: document.getElementById('cpuTempText'),
    pageTabsContainer: document.getElementById('pageTabsContainer'),
    addPageBtn: document.getElementById('addPageBtn'),
    deckGrid: document.getElementById('deckGrid'),
    cpuText: document.getElementById('cpuText'),
    cpuBarFill: document.getElementById('cpuBarFill'),
    ramText: document.getElementById('ramText'),
    ramBarFill: document.getElementById('ramBarFill'),
    editModeBtn: document.getElementById('editModeBtn'),
    editBtnText: document.getElementById('editBtnText'),
    addKeyBtn: document.getElementById('addKeyBtn'),
    wakeLockBtn: document.getElementById('wakeLockBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    qrConnectBtn: document.getElementById('qrConnectBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
    toast: document.getElementById('toast'),

    // Edit Modal
    editModal: document.getElementById('editModal'),
    closeEditModalBtn: document.getElementById('closeEditModalBtn'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    saveKeyBtn: document.getElementById('saveKeyBtn'),
    deleteKeyBtn: document.getElementById('deleteKeyBtn'),
    duplicateKeyBtn: document.getElementById('duplicateKeyBtn'),
    modalPreviewKey: document.getElementById('modalPreviewKey'),
    previewTitle: document.getElementById('previewTitle'),
    previewSub: document.getElementById('previewSub'),
    previewIcon: document.getElementById('previewIcon'),
    editTitleInput: document.getElementById('editTitleInput'),
    editSubInput: document.getElementById('editSubInput'),
    editEmojiInput: document.getElementById('editEmojiInput'),
    iconGridContainer: document.getElementById('iconGridContainer'),
    iconCategoryTabs: document.getElementById('iconCategoryTabs'),
    colorSwatchesContainer: document.getElementById('colorSwatchesContainer'),
    customColorPicker: document.getElementById('customColorPicker'),
    editActionTypeSelect: document.getElementById('editActionTypeSelect'),
    editAudioModeSelect: document.getElementById('editAudioModeSelect'),
    audioModePills: document.getElementById('audioModePills'),
    editAudioDev1Select: document.getElementById('editAudioDev1Select'),
    editAudioDev2Select: document.getElementById('editAudioDev2Select'),
    editAudioTargetSelect: document.getElementById('editAudioTargetSelect'),
    quickAudioTargetBadges: document.getElementById('quickAudioTargetBadges'),
    quickAudioDev1Badges: document.getElementById('quickAudioDev1Badges'),
    quickAudioDev2Badges: document.getElementById('quickAudioDev2Badges'),
    audioToggleGroup: document.getElementById('audioToggleGroup'),
    audioSetGroup: document.getElementById('audioSetGroup'),
    refreshAudioDevicesBtn: document.getElementById('refreshAudioDevicesBtn'),
    audioDeviceStatusText: document.getElementById('audioDeviceStatusText'),
    editHotkeyInput: document.getElementById('editHotkeyInput'),
    editYoutubeSelect: document.getElementById('editYoutubeSelect'),
    editMediaSelect: document.getElementById('editMediaSelect'),
    editAppInput: document.getElementById('editAppInput'),
    editUrlInput: document.getElementById('editUrlInput'),
    editTextarea: document.getElementById('editTextarea'),
    editSystemSelect: document.getElementById('editSystemSelect'),
    editMonitorSelect: document.getElementById('editMonitorSelect'),
    editTargetPageSelect: document.getElementById('editTargetPageSelect'),

    // Settings Modal
    settingsModal: document.getElementById('settingsModal'),
    closeSettingsModalBtn: document.getElementById('closeSettingsModalBtn'),
    closeSettingsBtn2: document.getElementById('closeSettingsBtn2'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    qrContainer: document.getElementById('qrContainer'),
    serverUrlText: document.getElementById('serverUrlText'),
    copyUrlBtn: document.getElementById('copyUrlBtn'),
    localUrlText: document.getElementById('localUrlText'),
    copyLocalUrlBtn: document.getElementById('copyLocalUrlBtn'),
    settingsGridSelect: document.getElementById('settingsGridSelect'),
    settingsHapticSelect: document.getElementById('settingsHapticSelect'),
    settingsSoundSelect: document.getElementById('settingsSoundSelect'),
    exportConfigBtn: document.getElementById('exportConfigBtn'),
    importConfigBtn: document.getElementById('importConfigBtn'),
    importFileInput: document.getElementById('importFileInput'),

    // Add Page Modal
    addPageModal: document.getElementById('addPageModal'),
    closeAddPageModalBtn: document.getElementById('closeAddPageModalBtn'),
    cancelAddPageBtn: document.getElementById('cancelAddPageBtn'),
    confirmAddPageBtn: document.getElementById('confirmAddPageBtn'),
    newPageNameInput: document.getElementById('newPageNameInput')
  };

  // --- AUDIO SYNTHESIS (Zero-latency mechanical key click) ---
  function getAudioContext() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioContext = new AudioCtx();
      }
    }
    if (audioContext && audioContext.state === 'suspended') {
      audioContext.resume();
    }
    return audioContext;
  }

  function playClickSound() {
    if (!config.settings.soundFeedback) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.045);
    } catch (e) {
      // Audio autoplay policy fallback
    }
  }

  function vibrateDevice(duration = 20) {
    if (config.settings.hapticFeedback && 'vibrate' in navigator) {
      try {
        navigator.vibrate(duration);
      } catch (e) {}
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function showToast(msg, duration = 2500) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    setTimeout(() => {
      el.toast.classList.remove('show');
    }, duration);
  }

  // --- WEBSOCKET CONNECTION ---
  function connectWebSocket() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;

    if (ws) {
      try { ws.close(); } catch (e) {}
    }

    ws = new WebSocket(wsUrl);

    ws.onopen = function () {
      el.statusPill.classList.remove('disconnected');
      el.statusText.textContent = `Bağlı (${serverIp})`;
      clearTimeout(wsReconnectTimer);
    };

    ws.onmessage = function (event) {
      try {
        const msg = JSON.parse(event.data);
        handleServerMessage(msg);
      } catch (e) {
        console.error('WS parse error:', e);
      }
    };

    ws.onclose = function () {
      el.statusPill.classList.add('disconnected');
      el.statusText.textContent = 'Yeniden Bağlanıyor...';
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = setTimeout(connectWebSocket, 1500);
    };

    ws.onerror = function () {
      try { ws.close(); } catch (e) {}
    };
  }

  // Auto-reconnect when phone screen turns on, tab is focused or device comes back online
  ['visibilitychange', 'focus', 'pageshow', 'online'].forEach(evt => {
    window.addEventListener(evt, () => {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        connectWebSocket();
      }
    });
  });

  // Tap status pill to manually reconnect
  if (el.statusPill) {
    el.statusPill.addEventListener('click', () => {
      showToast('Sunucuya yeniden bağlanılıyor...');
      connectWebSocket();
    });
  }

  function sendWsMessage(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  }

  function handleServerMessage(msg) {
    switch (msg.type) {
      case 'init':
        if (msg.config) {
          config = msg.config;
        }
        if (msg.devices || msg.audioDevices) {
          cachedAudioDevices = msg.devices || msg.audioDevices;
        }
        if (msg.currentAudio) {
          currentDefaultAudio = msg.currentAudio;
        }
        if (msg.serverIp) {
          serverIp = msg.serverIp;
          serverPort = msg.serverPort || '5000';
          serverHostname = msg.hostname || serverHostname;
          serverLocalUrl = msg.localUrl || `http://${serverHostname}.local:${serverPort}`;
          if (el.statusText) el.statusText.textContent = `Bağlı (${serverIp})`;
          updateServerUrlDisplay();
        }
        if (msg.stats) {
          updateSystemMetrics(msg.stats);
        }
        renderApp();
        if (cachedAudioDevices.length > 0) {
          populateAudioSelects();
        }
        break;

      case 'stats_update':
        updateSystemMetrics(msg);
        break;

      case 'config_updated':
        if (msg.config) {
          config = msg.config;
          renderApp();
        }
        break;

      case 'page_changed':
        if (msg.pageId && config.activePageId !== msg.pageId) {
          config.activePageId = msg.pageId;
          renderPageTabs();
          renderButtonsGrid();
        }
        break;

      case 'audio_switched':
        if (msg.device || msg.current) {
          const devObj = msg.device || msg.current;
          currentDefaultAudio = devObj;
          const devName = devObj.name || 'Ses Çıkışı';
          showToast(`🎧 Ses Çıkışı: ${devName}`);
          if (cachedAudioDevices && cachedAudioDevices.length > 0) {
            cachedAudioDevices.forEach(d => {
              d.isDefault = (d.id === devObj.id || d.name === devObj.name);
            });
            populateAudioSelects();
          }
          renderButtonsGrid();
        }
        break;

      case 'audio_devices':
        const incomingDevs = msg.devices || msg.audioDevices;
        if (incomingDevs && incomingDevs.length > 0) {
          cachedAudioDevices = incomingDevs;
          currentDefaultAudio = msg.current || currentDefaultAudio;
          populateAudioSelects();
          renderButtonsGrid();
        }
        break;

      case 'press_ack':
        // Action completed acknowledgment
        break;
    }
  }

  // Current hardware metrics state
  let currentMetrics = {
    cpu: 0,
    ram: 0,
    gpu_temp: 45,
    cpu_temp: 40,
    gpu_hotspot: 55
  };

  // --- SYSTEM METRICS (CPU / RAM / TEMPS) ---
  function updateSystemMetrics(stats) {
    if (!stats) return;
    currentMetrics = { ...currentMetrics, ...stats };

    const cpuVal = Math.round(currentMetrics.cpu || 0);
    const ramVal = Math.round(currentMetrics.ram || 0);
    const gpuTempVal = currentMetrics.gpu_temp !== undefined ? Math.round(currentMetrics.gpu_temp) : null;
    const cpuTempVal = currentMetrics.cpu_temp !== undefined ? Math.round(currentMetrics.cpu_temp) : null;

    if (el.cpuText) el.cpuText.textContent = `${cpuVal}%`;
    if (el.cpuBarFill) el.cpuBarFill.style.width = `${cpuVal}%`;

    if (el.ramText) el.ramText.textContent = `${ramVal}%`;
    if (el.ramBarFill) el.ramBarFill.style.width = `${ramVal}%`;

    if (el.gpuTempText && gpuTempVal !== null) {
      el.gpuTempText.textContent = `${gpuTempVal}°C`;
    }
    if (el.cpuTempText && cpuTempVal !== null) {
      el.cpuTempText.textContent = `${cpuTempVal}°C`;
    }

    // Update any hardware monitor buttons rendered on the current grid
    document.querySelectorAll('.deck-key[data-action="system_monitor"]').forEach(key => {
      const monType = key.getAttribute('data-monitor-type');
      const valEl = key.querySelector('.key-gauge-value');
      const fillEl = key.querySelector('.key-gauge-fill');
      if (!valEl || !fillEl) return;

      if (monType === 'gpu_temp') {
        const val = gpuTempVal !== null ? `${gpuTempVal}°C` : '--°C';
        const pct = gpuTempVal !== null ? Math.min(100, Math.max(0, (gpuTempVal / 95) * 100)) : 0;
        valEl.textContent = val;
        fillEl.style.width = `${pct}%`;
        fillEl.style.background = gpuTempVal > 75 ? 'linear-gradient(90deg, #f59e0b, #ef4444)' : 'linear-gradient(90deg, #06b6d4, #10b981)';
      } else if (monType === 'cpu_temp') {
        const val = cpuTempVal !== null ? `${cpuTempVal}°C` : '--°C';
        const pct = cpuTempVal !== null ? Math.min(100, Math.max(0, (cpuTempVal / 95) * 100)) : 0;
        valEl.textContent = val;
        fillEl.style.width = `${pct}%`;
        fillEl.style.background = cpuTempVal > 75 ? 'linear-gradient(90deg, #f59e0b, #ef4444)' : 'linear-gradient(90deg, #3b82f6, #06b6d4)';
      } else if (monType === 'cpu') {
        valEl.textContent = `${cpuVal}%`;
        fillEl.style.width = `${cpuVal}%`;
        fillEl.style.background = 'linear-gradient(90deg, #00d2ff, #3b82f6)';
      } else if (monType === 'ram') {
        valEl.textContent = `${ramVal}%`;
        fillEl.style.width = `${ramVal}%`;
        fillEl.style.background = 'linear-gradient(90deg, #9d4edd, #ec4899)';
      }
    });
  }

  // --- RENDER APPLICATION ---
  function renderApp() {
    applyGridSettings();
    renderPageTabs();
    renderButtonsGrid();
    setupColorSwatches();
  }

  function applyGridSettings() {
    const cols = config.settings.columns || 4;
    const rows = config.settings.rows || 3;
    document.documentElement.style.setProperty('--grid-cols', cols);
    document.documentElement.style.setProperty('--grid-rows', rows);
    el.settingsGridSelect.value = `${cols}x${rows}`;
    el.settingsHapticSelect.value = String(config.settings.hapticFeedback);
    el.settingsSoundSelect.value = String(config.settings.soundFeedback);
  }

  function getActivePage() {
    if (!config.pages || config.pages.length === 0) {
      config.pages = [{ id: 'page_default', name: 'Ana Sayfa', columns: 4, buttons: [] }];
      config.activePageId = 'page_default';
    }
    let page = config.pages.find(p => p.id === config.activePageId);
    if (!page) {
      page = config.pages[0];
      config.activePageId = page.id;
    }
    return page;
  }

  // --- PAGE TABS ---
  function renderPageTabs() {
    el.pageTabsContainer.innerHTML = '';
    config.pages.forEach(page => {
      const btn = document.createElement('button');
      btn.className = `page-tab-btn ${page.id === config.activePageId ? 'active' : ''}`;
      btn.textContent = page.name || 'Sayfa';
      btn.onclick = () => switchPage(page.id);
      el.pageTabsContainer.appendChild(btn);
    });
  }

  function switchPage(pageId) {
    if (config.activePageId === pageId) return;
    config.activePageId = pageId;
    renderPageTabs();
    renderButtonsGrid();
    sendWsMessage({ type: 'change_page', pageId: pageId });
    playClickSound();
    vibrateDevice(15);
  }

  // --- BUTTONS GRID ---
  function renderButtonsGrid() {
    const page = getActivePage();
    el.deckGrid.innerHTML = '';

    const cols = config.settings.columns || 4;
    const rows = config.settings.rows || 3;
    const totalSlots = cols * rows;

    const buttons = page.buttons || [];

    // Render active buttons
    buttons.forEach((btn, index) => {
      const keyEl = createKeyElement(btn, index);
      el.deckGrid.appendChild(keyEl);
    });

    // In edit mode, fill empty slots with "+ Yeni Buton"
    if (isEditMode && buttons.length < totalSlots) {
      const addKey = document.createElement('div');
      addKey.className = 'deck-key deck-key-add';
      addKey.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        <span>Buton Ekle</span>
      `;
      addKey.onclick = () => openCreateButtonModal();
      el.deckGrid.appendChild(addKey);
    }
  }

  function createKeyElement(btn, index) {
    const key = document.createElement('div');
    key.className = 'deck-key';
    key.id = `key_${btn.id}`;
    key.setAttribute('data-id', btn.id);
    key.setAttribute('data-action', btn.actionType || '');
    if (btn.monitorType) key.setAttribute('data-monitor-type', btn.monitorType);

    const btnColor = btn.color || '#1e293b';
    const textColor = btn.textColor || '#ffffff';
    key.style.setProperty('--key-color', btnColor);
    key.style.setProperty('--key-text-color', textColor);
    key.style.setProperty('--key-glow', btnColor);

    // Edit badge
    const editBadge = `
      <div class="key-edit-badge" title="Düzenle">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
      </div>
    `;

    // Sub label
    let subText = btn.sub || '';
    if (btn.actionType === 'audio_switch' && currentDefaultAudio && currentDefaultAudio.name) {
      const defNameLower = currentDefaultAudio.name.toLowerCase();
      if (btn.audioMode === 'toggle' && btn.audioDev1 && btn.audioDev2) {
        const isDev1 = defNameLower.includes(btn.audioDev1.toLowerCase());
        const isDev2 = defNameLower.includes(btn.audioDev2.toLowerCase());
        if (isDev1) subText = `● ${btn.audioDev1}`;
        else if (isDev2) subText = `● ${btn.audioDev2}`;
      } else if (btn.audioMode === 'set' && btn.audioTarget) {
        const isTarget = defNameLower.includes(btn.audioTarget.toLowerCase());
        if (isTarget) subText = `● Aktif`;
      }
    }
    const subLabel = subText ? `<span class="key-sub-label">${escapeHtml(subText)}</span>` : '<span class="key-sub-label"></span>';

    // Center icon or hardware gauge
    let centerHtml = '';
    if (btn.actionType === 'system_monitor') {
      let initialVal = '0%';
      let initialPct = 0;
      if (btn.monitorType === 'gpu_temp') {
        const val = currentMetrics.gpu_temp || 45;
        initialVal = `${val}°C`;
        initialPct = Math.min(100, Math.max(0, (val / 95) * 100));
      } else if (btn.monitorType === 'cpu_temp') {
        const val = currentMetrics.cpu_temp || 40;
        initialVal = `${val}°C`;
        initialPct = Math.min(100, Math.max(0, (val / 95) * 100));
      } else if (btn.monitorType === 'cpu') {
        const val = Math.round(currentMetrics.cpu || 0);
        initialVal = `${val}%`;
        initialPct = val;
      } else if (btn.monitorType === 'ram') {
        const val = Math.round(currentMetrics.ram || 0);
        initialVal = `${val}%`;
        initialPct = val;
      }
      centerHtml = `
        <div class="key-icon-wrapper" style="flex-direction: column;">
          <div class="key-gauge-value">${initialVal}</div>
          <div class="key-gauge-progress"><div class="key-gauge-fill" style="width: ${initialPct}%;"></div></div>
        </div>
      `;
    } else {
      centerHtml = `<div class="key-icon-wrapper">${window.getIconSvg ? window.getIconSvg(btn.icon) : ''}</div>`;
    }

    // Title
    const titleLabel = `<span class="key-title">${escapeHtml(btn.title || '')}</span>`;

    key.innerHTML = editBadge + subLabel + centerHtml + titleLabel;

    // Instant Touch & Click Handling
    key.addEventListener('pointerdown', (e) => onKeyPointerDown(e, key, btn));

    return key;
  }

  function onKeyPointerDown(e, keyEl, btn) {
    if (isEditMode) {
      e.preventDefault();
      openEditButtonModal(btn);
      return;
    }

    // Normal mode: Trigger Action
    keyEl.classList.add('is-pressed');
    createRipple(e, keyEl);
    playClickSound();
    vibrateDevice(25);

    // If it's a page jump action
    if (btn.actionType === 'goto_page' && btn.targetPageId) {
      switchPage(btn.targetPageId);
      setTimeout(() => keyEl.classList.remove('is-pressed'), 120);
      return;
    }

    // Safety confirmation for shutdown / restart
    const isShutdown = (btn.actionType === 'system' && (btn.systemAction === 'shutdown' || btn.id === 'btn_shutdown' || (btn.title && btn.title.toLowerCase().includes('kapat'))));
    const isRestart = (btn.actionType === 'system' && (btn.systemAction === 'restart' || (btn.title && btn.title.toLowerCase().includes('yeniden'))));

    if (isShutdown) {
      if (!confirm('⚠️ Bilgisayarı kapatmak istediğinize emin misiniz?')) {
        keyEl.classList.remove('is-pressed');
        return;
      }
    }
    if (isRestart) {
      if (!confirm('⚠️ Bilgisayarı yeniden başlatmak istediğinize emin misiniz?')) {
        keyEl.classList.remove('is-pressed');
        return;
      }
    }

    let sysAction = btn.systemAction;
    if (btn.actionType === 'system' && (!sysAction || sysAction === 'desktop')) {
      if (isShutdown) sysAction = 'shutdown';
      else if (isRestart) sysAction = 'restart';
    }

    // Send action to server
    sendWsMessage({
      type: 'press',
      buttonId: btn.id,
      action: {
        actionType: btn.actionType,
        buttonId: btn.id,
        title: btn.title,
        hotkey: btn.hotkey,
        ytCmd: btn.ytCmd,
        mediaAction: btn.mediaAction,
        appTarget: btn.appTarget,
        urlTarget: btn.urlTarget,
        textValue: btn.textValue,
        systemAction: sysAction || btn.systemAction,
        scriptCmd: btn.scriptCmd,
        audioMode: btn.audioMode || 'toggle',
        audioDev1: btn.audioDev1 || '',
        audioDev2: btn.audioDev2 || '',
        audioTarget: btn.audioTarget || ''
      }
    });

    const releaseKey = () => {
      keyEl.classList.remove('is-pressed');
      window.removeEventListener('pointerup', releaseKey);
      window.removeEventListener('pointercancel', releaseKey);
    };
    window.addEventListener('pointerup', releaseKey);
    window.addEventListener('pointercancel', releaseKey);
  }

  function createRipple(e, keyEl) {
    const rect = keyEl.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'key-ripple';
    const size = Math.max(rect.width, rect.height);
    const x = (e.clientX || (rect.left + rect.width / 2)) - rect.left - size / 2;
    const y = (e.clientY || (rect.top + rect.height / 2)) - rect.top - size / 2;

    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;

    keyEl.appendChild(ripple);
    setTimeout(() => ripple.remove(), 450);
  }

  // --- EDIT MODE TOGGLE ---
  function toggleEditMode() {
    isEditMode = !isEditMode;
    document.body.classList.toggle('edit-mode', isEditMode);
    el.editModeBtn.classList.toggle('edit-active', isEditMode);
    el.editBtnText.textContent = isEditMode ? 'Tamam' : 'Düzenle';

    renderButtonsGrid();
    showToast(isEditMode ? 'Düzenleme modu açık. Düzenlemek istediğiniz butona dokunun.' : 'Düzenleme modu kapatıldı.');
  }

  // --- EDIT MODAL LOGIC ---
  function openCreateButtonModal() {
    const page = getActivePage();
    const newBtn = {
      id: `btn_${Date.now()}`,
      title: 'Yeni Buton',
      sub: '',
      icon: 'sparkles',
      color: '#0284c7',
      textColor: '#ffffff',
      actionType: 'hotkey',
      hotkey: '',
      sound: 'click'
    };
    openEditModalWithButton(newBtn, true);
  }

  function openEditButtonModal(btn) {
    openEditModalWithButton(JSON.parse(JSON.stringify(btn)), false);
  }

  function openEditModalWithButton(btn, isNew) {
    currentEditingButton = btn;
    currentEditingButton._isNew = isNew;

    // Fill inputs
    el.editTitleInput.value = btn.title || '';
    el.editSubInput.value = btn.sub || '';
    el.editEmojiInput.value = '';
    el.editActionTypeSelect.value = btn.actionType || 'hotkey';
    el.customColorPicker.value = btn.color || '#1e293b';

    // Action fields
    el.editHotkeyInput.value = btn.hotkey || '';
    if (el.editYoutubeSelect) el.editYoutubeSelect.value = btn.ytCmd || 'play_pause';
    el.editMediaSelect.value = btn.mediaAction || 'play_pause';
    el.editAppInput.value = btn.appTarget || '';
    el.editUrlInput.value = btn.urlTarget || '';
    el.editTextarea.value = btn.textValue || '';
    el.editSystemSelect.value = btn.systemAction || (btn.id === 'btn_shutdown' ? 'shutdown' : 'desktop');
    if (!el.editSystemSelect.value && el.editSystemSelect.options.length > 0) {
      el.editSystemSelect.value = 'desktop';
    }
    el.editMonitorSelect.value = btn.monitorType || 'cpu';
    const targetMode = btn.audioMode || (btn.audioTarget ? 'set' : 'toggle');
    if (el.editAudioModeSelect) el.editAudioModeSelect.value = targetMode;
    fetchAudioDevices(true);
    updateAudioModeFieldVisibility();

    // Populate target pages for goto_page
    el.editTargetPageSelect.innerHTML = '';
    config.pages.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      if (p.id === btn.targetPageId) opt.selected = true;
      el.editTargetPageSelect.appendChild(opt);
    });

    updateActionFieldVisibility();
    renderIconPicker();
    updateLivePreview();

    el.deleteKeyBtn.style.display = isNew ? 'none' : 'block';
    el.duplicateKeyBtn.style.display = isNew ? 'none' : 'block';

    el.editModal.classList.add('open');
  }

  function closeEditModal() {
    el.editModal.classList.remove('open');
    currentEditingButton = null;
  }

  function updateLivePreview() {
    if (!currentEditingButton) return;

    el.previewTitle.textContent = currentEditingButton.title || 'Başlık';
    el.previewSub.textContent = currentEditingButton.sub || '';

    // Icon
    if (window.getIconSvg) {
      el.previewIcon.innerHTML = window.getIconSvg(currentEditingButton.icon || 'grid');
    }

    // Color
    const c = currentEditingButton.color || '#1e293b';
    el.modalPreviewKey.style.setProperty('--key-color', c);
    el.modalPreviewKey.style.setProperty('--key-glow', c);
  }

  function updateActionFieldVisibility() {
    const val = el.editActionTypeSelect.value;
    document.querySelectorAll('.action-field').forEach(div => {
      div.style.display = 'none';
    });

    const activeField = document.getElementById(`field_${val}`);
    if (activeField) {
      activeField.style.display = 'block';
    }

    if (val === 'audio_switch') {
      fetchAudioDevices();
      updateAudioModeFieldVisibility();
    }
  }

  function updateAudioModeFieldVisibility() {
    const mode = el.editAudioModeSelect ? el.editAudioModeSelect.value : 'set';
    if (currentEditingButton) {
      currentEditingButton.audioMode = mode;
    }

    // Update active pill button state
    document.querySelectorAll('.audio-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    if (el.audioToggleGroup) {
      if (mode === 'toggle') {
        el.audioToggleGroup.style.display = 'block';
        el.audioToggleGroup.removeAttribute('hidden');
        el.audioToggleGroup.classList.remove('is-hidden');
      } else {
        el.audioToggleGroup.style.display = 'none';
        el.audioToggleGroup.setAttribute('hidden', 'true');
        el.audioToggleGroup.classList.add('is-hidden');
      }
    }

    if (el.audioSetGroup) {
      if (mode === 'set') {
        el.audioSetGroup.style.display = 'block';
        el.audioSetGroup.removeAttribute('hidden');
        el.audioSetGroup.classList.remove('is-hidden');
      } else {
        el.audioSetGroup.style.display = 'none';
        el.audioSetGroup.setAttribute('hidden', 'true');
        el.audioSetGroup.classList.add('is-hidden');
      }
    }
  }

  async function fetchAudioDevices(force = false) {
    // 0. Render immediately from cache if available so UI is instant (0ms delay)
    if (cachedAudioDevices && cachedAudioDevices.length > 0) {
      populateAudioSelects();
      if (!force) {
        sendWsMessage({ type: 'get_audio_devices' });
        return;
      }
    }

    // 1. WebSocket request (fastest and most reliable for LAN devices)
    sendWsMessage({ type: 'get_audio_devices' });

    if (el.audioDeviceStatusText && (!cachedAudioDevices || cachedAudioDevices.length === 0)) {
      el.audioDeviceStatusText.textContent = '⏳ Ses aygıtları listesi alınıyor...';
    }

    // 2. HTTP fetch fallback with cache-busting
    try {
      const res = await fetch(`/api/audio?_t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const devs = data.devices || data.audioDevices || [];
        if (devs.length > 0) {
          cachedAudioDevices = devs;
          currentDefaultAudio = data.current || currentDefaultAudio;
          populateAudioSelects();
          if (el.audioDeviceStatusText) {
            el.audioDeviceStatusText.textContent = `✅ ${cachedAudioDevices.length} ses aygıtı hazır.`;
          }
        }
      }
    } catch (e) {
      console.warn('HTTP Ses aygıtları alınamadı (WebSocket sonucu bekleniyor):', e);
    }
  }

  function getDeviceIcon(name) {
    const n = (name || '').toLowerCase();
    if (/kulakl|arctis|headphone|headset|airpod|ear/i.test(n)) return '🎧';
    if (/lg|a32|monitor|ekran|tv|display|hdmi/i.test(n)) return '🖥️';
    return '🔊';
  }

  function renderQuickBadges(container, selectEl, propertyKey) {
    if (!container) return;
    container.innerHTML = '';
    if (!cachedAudioDevices || cachedAudioDevices.length === 0) return;

    cachedAudioDevices.forEach(d => {
      const badge = document.createElement('button');
      badge.type = 'button';
      const isSelected = selectEl && selectEl.value === d.name;
      badge.className = `quick-device-badge ${isSelected ? 'active' : ''}`;
      const icon = getDeviceIcon(d.name);

      let shortName = d.name.replace(/\s*\(.*?\)\s*/g, '').trim();
      if (!shortName) shortName = d.name;
      badge.innerHTML = `${icon} ${escapeHtml(shortName)}${d.isDefault ? ' <span style="opacity:0.7;">(Aktif)</span>' : ''}`;
      badge.title = d.name;

      const pickDevice = (e) => {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (selectEl) {
          selectEl.value = d.name;
        }
        if (currentEditingButton) {
          currentEditingButton[propertyKey] = d.name;
          updateLivePreview();
        }
        container.querySelectorAll('.quick-device-badge').forEach(b => b.classList.remove('active'));
        badge.classList.add('active');
        showToast(`Aygıt seçildi: ${shortName}`);
      };

      badge.onclick = pickDevice;
      badge.addEventListener('pointerdown', pickDevice);

      container.appendChild(badge);
    });
  }

  function populateAudioSelects() {
    if (!el.editAudioDev1Select && !el.editAudioTargetSelect) return;
    const selects = [el.editAudioDev1Select, el.editAudioDev2Select, el.editAudioTargetSelect];

    selects.forEach(sel => {
      if (!sel) return;
      const prevVal = sel.value;
      sel.innerHTML = '';
      if (cachedAudioDevices.length === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = '⏳ Aygıtlar yükleniyor...';
        sel.appendChild(opt);
        return;
      }
      cachedAudioDevices.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d.name;
        const icon = getDeviceIcon(d.name);
        opt.textContent = `${icon} ${d.name}${d.isDefault ? '  ● [Varsayılan Ses]' : ''}`;
        sel.appendChild(opt);
      });
      if (prevVal) sel.value = prevVal;
    });

    if (el.audioDeviceStatusText) {
      if (cachedAudioDevices.length > 0) {
        el.audioDeviceStatusText.textContent = `✅ ${cachedAudioDevices.length} ses aygıtı hazır.`;
      } else {
        el.audioDeviceStatusText.textContent = '⏳ Ses aygıtları bekleniyor...';
      }
    }

    if (currentEditingButton) {
      if (currentEditingButton.audioDev1) {
        setSelectByFuzzyMatch(el.editAudioDev1Select, currentEditingButton.audioDev1);
      } else if (cachedAudioDevices.length > 0) {
        const hp = cachedAudioDevices.find(d => /kulakl|arctis|headphone|headset/i.test(d.name)) || cachedAudioDevices[0];
        if (hp && el.editAudioDev1Select) el.editAudioDev1Select.value = hp.name;
      }

      if (currentEditingButton.audioDev2) {
        setSelectByFuzzyMatch(el.editAudioDev2Select, currentEditingButton.audioDev2);
      } else if (cachedAudioDevices.length > 1) {
        const spk = cachedAudioDevices.find(d => /a32|lg|monitor|ekran|tv|hoparl|speaker/i.test(d.name)) || cachedAudioDevices[1];
        if (spk && el.editAudioDev2Select) el.editAudioDev2Select.value = spk.name;
      }

      if (currentEditingButton.audioTarget) {
        setSelectByFuzzyMatch(el.editAudioTargetSelect, currentEditingButton.audioTarget);
      } else if (cachedAudioDevices.length > 0) {
        const targetCandidate = cachedAudioDevices.find(d => /a32|lg|monitor|ekran/i.test(d.name)) || cachedAudioDevices[0];
        if (targetCandidate && el.editAudioTargetSelect) {
          el.editAudioTargetSelect.value = targetCandidate.name;
          currentEditingButton.audioTarget = targetCandidate.name;
        }
      }
    }

    // Render quick-select buttons for easy mobile tapping
    renderQuickBadges(el.quickAudioTargetBadges, el.editAudioTargetSelect, 'audioTarget');
    renderQuickBadges(el.quickAudioDev1Badges, el.editAudioDev1Select, 'audioDev1');
    renderQuickBadges(el.quickAudioDev2Badges, el.editAudioDev2Select, 'audioDev2');

    updateAudioModeFieldVisibility();
  }

  function setSelectByFuzzyMatch(selectEl, query) {
    if (!selectEl || !query || !selectEl.options) return;
    const q = query.toLowerCase().trim();

    // 1. Exact match
    for (let i = 0; i < selectEl.options.length; i++) {
      if (selectEl.options[i].value === query) {
        selectEl.selectedIndex = i;
        return;
      }
    }

    // 2. Contains match
    for (let i = 0; i < selectEl.options.length; i++) {
      const optVal = selectEl.options[i].value.toLowerCase();
      if (optVal.includes(q) || q.includes(optVal)) {
        selectEl.selectedIndex = i;
        return;
      }
    }

    // 3. Normalized alphanumeric match
    const normQ = q.replace(/[^a-z0-9]/g, '');
    if (normQ) {
      for (let i = 0; i < selectEl.options.length; i++) {
        const normOpt = selectEl.options[i].value.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (normOpt.includes(normQ) || normQ.includes(normOpt)) {
          selectEl.selectedIndex = i;
          return;
        }
      }
    }
  }

  // --- COLOR SWATCHES ---
  function setupColorSwatches() {
    el.colorSwatchesContainer.innerHTML = '';
    COLOR_PRESETS.forEach(preset => {
      const swatch = document.createElement('div');
      swatch.className = 'color-swatch';
      swatch.style.backgroundColor = preset.hex;
      swatch.title = preset.name;
      swatch.onclick = () => {
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
        swatch.classList.add('active');
        if (currentEditingButton) {
          currentEditingButton.color = preset.hex;
          updateLivePreview();
        }
      };
      el.colorSwatchesContainer.appendChild(swatch);
    });
    el.colorSwatchesContainer.appendChild(el.customColorPicker);
  }

  // --- ICON PICKER ---
  function renderIconPicker(category = 'all') {
    el.iconGridContainer.innerHTML = '';

    if (category === 'emojis') {
      POPULAR_EMOJIS.forEach(emoji => {
        const btn = document.createElement('div');
        btn.className = `icon-opt-btn ${currentEditingButton && currentEditingButton.icon === emoji ? 'active' : ''}`;
        btn.innerHTML = `<span style="font-size: 20px;">${emoji}</span>`;
        btn.onclick = () => {
          selectIcon(emoji);
        };
        el.iconGridContainer.appendChild(btn);
      });
      return;
    }

    const icons = window.ICON_MAP ? Object.keys(window.ICON_MAP) : [];

    icons.forEach(name => {
      const btn = document.createElement('div');
      btn.className = `icon-opt-btn ${currentEditingButton && currentEditingButton.icon === name ? 'active' : ''}`;
      btn.innerHTML = window.getIconSvg(name);
      btn.title = name;
      btn.onclick = () => selectIcon(name);
      el.iconGridContainer.appendChild(btn);
    });
  }

  function selectIcon(iconName) {
    if (currentEditingButton) {
      currentEditingButton.icon = iconName;
      updateLivePreview();
      document.querySelectorAll('.icon-opt-btn').forEach(b => b.classList.remove('active'));
      renderIconPicker(document.querySelector('.icon-cat-btn.active')?.dataset.cat || 'all');
    }
  }

  // --- SAVE / DELETE / DUPLICATE BUTTON ---
  function saveCurrentButton() {
    if (!currentEditingButton) return;

    const page = getActivePage();

    currentEditingButton.title = el.editTitleInput.value.trim();
    currentEditingButton.sub = el.editSubInput.value.trim();
    currentEditingButton.actionType = el.editActionTypeSelect.value;
    currentEditingButton.hotkey = el.editHotkeyInput.value.trim();
    currentEditingButton.ytCmd = el.editYoutubeSelect ? el.editYoutubeSelect.value : 'play_pause';
    currentEditingButton.mediaAction = el.editMediaSelect.value;
    currentEditingButton.appTarget = el.editAppInput.value.trim();
    currentEditingButton.urlTarget = el.editUrlInput.value.trim();
    currentEditingButton.textValue = el.editTextarea.value;
    currentEditingButton.systemAction = el.editSystemSelect.value || 'desktop';
    currentEditingButton.monitorType = el.editMonitorSelect.value;
    currentEditingButton.targetPageId = el.editTargetPageSelect.value;
    if (el.editAudioModeSelect) currentEditingButton.audioMode = el.editAudioModeSelect.value;
    if (el.editAudioDev1Select) currentEditingButton.audioDev1 = el.editAudioDev1Select.value;
    if (el.editAudioDev2Select) currentEditingButton.audioDev2 = el.editAudioDev2Select.value;
    if (el.editAudioTargetSelect) currentEditingButton.audioTarget = el.editAudioTargetSelect.value;

    if (currentEditingButton._isNew) {
      delete currentEditingButton._isNew;
      page.buttons.push(currentEditingButton);
    } else {
      const idx = page.buttons.findIndex(b => b.id === currentEditingButton.id);
      if (idx !== -1) {
        page.buttons[idx] = currentEditingButton;
      }
    }

    saveConfigAndSync();
    closeEditModal();
    renderButtonsGrid();
    showToast('Buton güncellendi!');
  }

  function deleteCurrentButton() {
    if (!currentEditingButton) return;
    const page = getActivePage();
    page.buttons = page.buttons.filter(b => b.id !== currentEditingButton.id);

    saveConfigAndSync();
    closeEditModal();
    renderButtonsGrid();
    showToast('Buton silindi.');
  }

  function duplicateCurrentButton() {
    if (!currentEditingButton) return;
    const page = getActivePage();
    const cloned = JSON.parse(JSON.stringify(currentEditingButton));
    cloned.id = `btn_${Date.now()}`;
    cloned.title = (cloned.title || '') + ' (Kopya)';

    page.buttons.push(cloned);
    saveConfigAndSync();
    closeEditModal();
    renderButtonsGrid();
    showToast('Buton çoğaltıldı!');
  }

  function saveConfigAndSync() {
    sendWsMessage({
      type: 'save_config',
      config: config
    });
  }

  // --- SETTINGS & QR CODE MODAL ---
  function updateServerUrlDisplay() {
    const ipUrl = `http://${serverIp}:${serverPort}`;
    const localUrl = serverLocalUrl || `http://${serverHostname}.local:${serverPort}`;

    if (el.serverUrlText) el.serverUrlText.textContent = ipUrl;
    if (el.localUrlText) el.localUrlText.textContent = localUrl;

    renderQrCode(ipUrl);
  }

  function renderQrCode(url) {
    if (typeof QRCode === 'undefined') return;
    el.qrContainer.innerHTML = '';
    try {
      qrCodeInstance = new QRCode(el.qrContainer, {
        text: url,
        width: 180,
        height: 180,
        colorDark: '#0a0d14',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
      });
    } catch (e) {
      console.warn('QR render error:', e);
    }
  }

  function openSettingsModal() {
    updateServerUrlDisplay();
    el.settingsModal.classList.add('open');
  }

  function closeSettingsModal() {
    el.settingsModal.classList.remove('open');
  }

  function saveSettings() {
    const [cols, rows] = el.settingsGridSelect.value.split('x').map(Number);
    config.settings.columns = cols;
    config.settings.rows = rows;
    config.settings.hapticFeedback = el.settingsHapticSelect.value === 'true';
    config.settings.soundFeedback = el.settingsSoundSelect.value === 'true';

    applyGridSettings();
    saveConfigAndSync();
    renderButtonsGrid();
    closeSettingsModal();
    showToast('Ayarlar kaydedildi.');
  }

  // --- SCREEN WAKELOCK (Keep screen awake on tablet) ---
  async function toggleWakeLock() {
    if ('wakeLock' in navigator) {
      if (wakeLockSentinel) {
        try {
          await wakeLockSentinel.release();
          wakeLockSentinel = null;
          el.wakeLockBtn.classList.remove('active');
          showToast('Ekran uyku kilidi kapatıldı.');
        } catch (e) {}
      } else {
        try {
          wakeLockSentinel = await navigator.wakeLock.request('screen');
          el.wakeLockBtn.classList.add('active');
          showToast('Ekran sürekli açık kalacak şekilde ayarlandı!');
          wakeLockSentinel.addEventListener('release', () => {
            el.wakeLockBtn.classList.remove('active');
            wakeLockSentinel = null;
          });
        } catch (err) {
          showToast('Ekran kilidi desteklenmiyor.');
        }
      }
    } else {
      showToast('Tarayıcınız WakeLock özelliğini desteklemiyor.');
    }
  }

  // --- FULLSCREEN TOGGLE ---
  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }

  // --- ADD PAGE MODAL ---
  function openAddPageModal() {
    el.newPageNameInput.value = '';
    el.addPageModal.classList.add('open');
    setTimeout(() => el.newPageNameInput.focus(), 100);
  }

  function closeAddPageModal() {
    el.addPageModal.classList.remove('open');
  }

  function confirmAddPage() {
    const name = el.newPageNameInput.value.trim();
    if (!name) return;

    const newPage = {
      id: `page_${Date.now()}`,
      name: name,
      columns: config.settings.columns || 4,
      buttons: []
    };

    config.pages.push(newPage);
    config.activePageId = newPage.id;
    saveConfigAndSync();
    renderPageTabs();
    renderButtonsGrid();
    closeAddPageModal();
    showToast(`"${name}" sayfası oluşturuldu!`);
  }

  // --- EXPORT & IMPORT CONFIG ---
  function exportConfig() {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(config, null, 2));
    const a = document.createElement('a');
    a.setAttribute('href', dataStr);
    a.setAttribute('download', `streamdeck_yedek_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function importConfig(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        if (imported.pages) {
          config = imported;
          saveConfigAndSync();
          renderApp();
          showToast('Ayarlar başarıyla geri yüklendi!');
        }
      } catch (err) {
        alert('Geçersiz JSON dosyası!');
      }
    };
    reader.readAsText(file);
  }

  // --- EVENT LISTENERS INITIALIZATION ---
  function initListeners() {
    // Header Buttons
    el.editModeBtn.onclick = toggleEditMode;
    el.addKeyBtn.onclick = () => {
      if (!isEditMode) toggleEditMode();
      openCreateButtonModal();
    };
    el.wakeLockBtn.onclick = toggleWakeLock;
    el.fullscreenBtn.onclick = toggleFullscreen;
    el.settingsBtn.onclick = openSettingsModal;
    el.addPageBtn.onclick = openAddPageModal;

    // Edit Modal Buttons
    el.closeEditModalBtn.onclick = closeEditModal;
    el.cancelEditBtn.onclick = closeEditModal;
    el.saveKeyBtn.onclick = saveCurrentButton;
    el.deleteKeyBtn.onclick = deleteCurrentButton;
    el.duplicateKeyBtn.onclick = duplicateCurrentButton;

    // Live form inputs
    el.editTitleInput.oninput = () => {
      if (currentEditingButton) {
        currentEditingButton.title = el.editTitleInput.value;
        updateLivePreview();
      }
    };
    el.editSubInput.oninput = () => {
      if (currentEditingButton) {
        currentEditingButton.sub = el.editSubInput.value;
        updateLivePreview();
      }
    };
    el.editEmojiInput.oninput = () => {
      const val = el.editEmojiInput.value.trim();
      if (val && currentEditingButton) {
        selectIcon(val);
      }
    };
    el.customColorPicker.oninput = () => {
      if (currentEditingButton) {
        currentEditingButton.color = el.customColorPicker.value;
        updateLivePreview();
      }
    };
    el.editActionTypeSelect.onchange = updateActionFieldVisibility;
    if (el.editAudioModeSelect) {
      el.editAudioModeSelect.addEventListener('change', updateAudioModeFieldVisibility);
      el.editAudioModeSelect.addEventListener('input', updateAudioModeFieldVisibility);
    }

    // Touch-friendly segmented pill buttons for audio mode (switch to specific vs toggle)
    document.querySelectorAll('.audio-mode-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const mode = btn.dataset.mode;
        if (el.editAudioModeSelect) {
          el.editAudioModeSelect.value = mode;
        }
        if (currentEditingButton) {
          currentEditingButton.audioMode = mode;
        }
        updateAudioModeFieldVisibility();
      });
    });

    // Sync select changes with current button and quick-badges
    ['editAudioTargetSelect', 'editAudioDev1Select', 'editAudioDev2Select'].forEach(selKey => {
      const selectEl = el[selKey];
      if (selectEl) {
        const onSelectChange = () => {
          if (currentEditingButton) {
            if (selKey === 'editAudioTargetSelect') currentEditingButton.audioTarget = selectEl.value;
            if (selKey === 'editAudioDev1Select') currentEditingButton.audioDev1 = selectEl.value;
            if (selKey === 'editAudioDev2Select') currentEditingButton.audioDev2 = selectEl.value;
            updateLivePreview();
          }
          renderQuickBadges(el.quickAudioTargetBadges, el.editAudioTargetSelect, 'audioTarget');
          renderQuickBadges(el.quickAudioDev1Badges, el.editAudioDev1Select, 'audioDev1');
          renderQuickBadges(el.quickAudioDev2Badges, el.editAudioDev2Select, 'audioDev2');
        };
        selectEl.addEventListener('change', onSelectChange);
        selectEl.addEventListener('input', onSelectChange);
      }
    });

    if (el.refreshAudioDevicesBtn) {
      el.refreshAudioDevicesBtn.onclick = () => {
        fetchAudioDevices(true);
        showToast('Ses aygıtları yenilendi');
      };
    }

    // Quick Hotkey Helper Buttons
    document.querySelectorAll('.quick-key-btn').forEach(b => {
      b.onclick = () => {
        el.editHotkeyInput.value = b.dataset.key;
      };
    });

    // Quick App Helper Buttons
    document.querySelectorAll('.quick-app-btn').forEach(b => {
      b.onclick = () => {
        el.editAppInput.value = b.dataset.app;
      };
    });

    // Keyboard Hotkey Auto-Detection
    el.editHotkeyInput.addEventListener('keydown', (e) => {
      e.preventDefault();
      const keys = [];
      if (e.ctrlKey) keys.push('ctrl');
      if (e.altKey) keys.push('alt');
      if (e.shiftKey) keys.push('shift');
      if (e.metaKey) keys.push('win');

      const k = e.key.toLowerCase();
      if (!['control', 'alt', 'shift', 'meta'].includes(k)) {
        keys.push(k);
      }
      if (keys.length > 0) {
        el.editHotkeyInput.value = keys.join('+');
      }
    });

    // Icon Category Tabs
    el.iconCategoryTabs.addEventListener('click', (e) => {
      if (e.target.classList.contains('icon-cat-btn')) {
        document.querySelectorAll('.icon-cat-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        renderIconPicker(e.target.dataset.cat);
      }
    });

    // Settings Modal Buttons
    el.closeSettingsModalBtn.onclick = closeSettingsModal;
    el.closeSettingsBtn2.onclick = closeSettingsModal;
    el.saveSettingsBtn.onclick = saveSettings;

    if (el.qrConnectBtn) {
      el.qrConnectBtn.onclick = openSettingsModal;
    }

    if (el.copyLocalUrlBtn) {
      el.copyLocalUrlBtn.onclick = () => {
        const text = el.localUrlText ? el.localUrlText.textContent : '';
        if (text && navigator.clipboard) {
          navigator.clipboard.writeText(text).then(() => {
            showToast('Kolay adres (mDNS) panoya kopyalandı!');
          });
        }
      };
    }

    el.copyUrlBtn.onclick = () => {
      navigator.clipboard.writeText(el.serverUrlText.textContent).then(() => {
        showToast('IP adresi panoya kopyalandı!');
      });
    };

    el.exportConfigBtn.onclick = exportConfig;
    el.importConfigBtn.onclick = () => el.importFileInput.click();
    el.importFileInput.onchange = (e) => {
      if (e.target.files.length > 0) {
        importConfig(e.target.files[0]);
      }
    };

    // Add Page Modal Buttons
    el.closeAddPageModalBtn.onclick = closeAddPageModal;
    el.cancelAddPageBtn.onclick = closeAddPageModal;
    el.confirmAddPageBtn.onclick = confirmAddPage;

    // Auto-enable WakeLock if configured on mobile touch
    window.addEventListener('touchstart', function onFirstTouch() {
      getAudioContext();
      if (config.settings.wakeLock && !wakeLockSentinel) {
        toggleWakeLock();
      }
      window.removeEventListener('touchstart', onFirstTouch);
    }, { passive: true });
  }

  // --- BOOTSTRAP ---
  window.addEventListener('DOMContentLoaded', () => {
    initListeners();
    fetchAudioDevices();
    connectWebSocket();
  });

})();
