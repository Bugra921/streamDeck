/**
 * Web Stream Deck - Legacy Client Application Logic (ES5 Standard)
 * Ultra-fast, zero-overhead engine for E-Tab 4 and Android 4.2 WebKit
 */

(function (window, document) {
  'use strict';

  // --- STATE ---
  var config = {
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

  var isEditMode = false;
  var currentEditingButton = null;
  var cachedAudioDevices = [];
  var currentDefaultAudio = null;
  var ws = null;
  var wsReconnectTimer = null;
  var audioContext = null;
  var currentMetrics = { cpu: 0, ram: 0, gpu_temp: null, cpu_temp: null };
  var serverIp = window.location.hostname;

  // --- DOM ELEMENTS ---
  var el = {
    statusPill: document.getElementById('statusPill'),
    statusText: document.getElementById('statusText'),
    gpuTempBadge: document.getElementById('gpuTempBadge'),
    gpuTempText: document.getElementById('gpuTempText'),
    cpuTempBadge: document.getElementById('cpuTempBadge'),
    cpuTempText: document.getElementById('cpuTempText'),
    pageTabsContainer: document.getElementById('pageTabsContainer'),
    addPageBtn: document.getElementById('addPageBtn'),
    deckGrid: document.getElementById('deckGrid'),
    cpuText: document.getElementById('cpuText'),
    cpuBarFill: document.getElementById('cpuBarFill'),
    ramText: document.getElementById('ramText'),
    ramBarFill: document.getElementById('ramBarFill'),
    editModeBtn: document.getElementById('editModeBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    toast: document.getElementById('toast'),

    // Modals
    editModal: document.getElementById('editModal'),
    closeEditModalBtn: document.getElementById('closeEditModalBtn'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    saveKeyBtn: document.getElementById('saveKeyBtn'),
    editTitleInput: document.getElementById('editTitleInput'),
    editSubInput: document.getElementById('editSubInput'),
    editActionTypeSelect: document.getElementById('editActionTypeSelect'),
    editHotkeyInput: document.getElementById('editHotkeyInput')
  };

  // --- AUDIO SYNTHESIZER FEEDBACK (WebKit 534 AudioContext Fallback) ---
  function getAudioContext() {
    if (!audioContext) {
      try {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioContext = new AudioCtx();
        }
      } catch (e) {}
    }
    if (audioContext && audioContext.state === 'suspended' && audioContext.resume) {
      try { audioContext.resume(); } catch (e) {}
    }
    return audioContext;
  }

  function playClickSound() {
    if (!config.settings.soundFeedback) return;
    try {
      var ctx = getAudioContext();
      if (!ctx) return;

      var osc = ctx.createOscillator();
      var gain = ctx.createGain ? ctx.createGain() : ctx.createGainNode();

      if (osc.type) osc.type = 'sine';
      var now = ctx.currentTime;
      if (osc.frequency && osc.frequency.setValueAtTime) {
        osc.frequency.setValueAtTime(500, now);
        if (osc.frequency.exponentialRampToValueAtTime) {
          osc.frequency.exponentialRampToValueAtTime(120, now + 0.04);
        }
      }

      if (gain.gain && gain.gain.setValueAtTime) {
        gain.gain.setValueAtTime(0.18, now);
        if (gain.gain.exponentialRampToValueAtTime) {
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        }
      }

      osc.connect(gain);
      gain.connect(ctx.destination);

      if (osc.start) {
        osc.start(now);
        osc.stop(now + 0.045);
      } else if (osc.noteOn) {
        osc.noteOn(now);
        osc.noteOff(now + 0.045);
      }
    } catch (e) {}
  }

  function vibrateDevice(duration) {
    duration = duration || 20;
    if (config.settings.hapticFeedback && window.navigator && window.navigator.vibrate) {
      try {
        window.navigator.vibrate(duration);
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

  function showToast(msg, duration) {
    duration = duration || 2200;
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.className = 'toast-msg show';
    setTimeout(function () {
      el.toast.className = 'toast-msg';
    }, duration);
  }

  // --- WEBSOCKET CONNECTION ---
  function sendWsMessage(obj) {
    if (ws && ws.readyState === 1) { // 1 = OPEN
      ws.send(JSON.stringify(obj));
    }
  }

  function connectWebSocket() {
    var proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    var wsUrl = proto + '//' + window.location.host + '/ws';

    if (ws) {
      try { ws.close(); } catch (e) {}
    }

    try {
      ws = new WebSocket(wsUrl);
    } catch (e) {
      wsReconnectTimer = setTimeout(connectWebSocket, 2000);
      return;
    }

    ws.onopen = function () {
      if (el.statusPill) el.statusPill.className = 'status-pill';
      if (el.statusText) el.statusText.textContent = 'Bağlı (' + serverIp + ')';
      clearTimeout(wsReconnectTimer);
    };

    ws.onmessage = function (event) {
      try {
        var msg = JSON.parse(event.data);
        handleServerMessage(msg);
      } catch (e) {}
    };

    ws.onclose = function () {
      if (el.statusPill) el.statusPill.className = 'status-pill disconnected';
      if (el.statusText) el.statusText.textContent = 'Yeniden Bağlanıyor...';
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = setTimeout(connectWebSocket, 1500);
    };

    ws.onerror = function () {
      try { ws.close(); } catch (e) {}
    };
  }

  // Tap status pill to manually reconnect
  if (el.statusPill) {
    el.statusPill.addEventListener('click', function () {
      showToast('Sunucuya yeniden bağlanılıyor...');
      connectWebSocket();
    }, false);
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
        }
        if (msg.stats) {
          updateSystemMetrics(msg.stats);
        }
        renderApp();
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
          var devObj = msg.device || msg.current;
          currentDefaultAudio = devObj;
          showToast('🎧 Ses Çıkışı: ' + (devObj.name || 'Varsayılan'));
          renderButtonsGrid();
        }
        break;
    }
  }

  // --- HARDWARE & SYSTEM METRICS ---
  function updateSystemMetrics(stats) {
    if (!stats) return;
    var cpuVal = Math.round(stats.cpu || 0);
    var ramVal = Math.round(stats.ram || 0);
    currentMetrics.cpu = cpuVal;
    currentMetrics.ram = ramVal;

    if (el.cpuText) el.cpuText.textContent = cpuVal + '%';
    if (el.cpuBarFill) el.cpuBarFill.style.width = cpuVal + '%';

    if (el.ramText) el.ramText.textContent = ramVal + '%';
    if (el.ramBarFill) el.ramBarFill.style.width = ramVal + '%';

    // GPU Temp
    if (stats.gpu_temp !== undefined && stats.gpu_temp !== null) {
      currentMetrics.gpu_temp = stats.gpu_temp;
      if (el.gpuTempText) el.gpuTempText.textContent = stats.gpu_temp + '°C';
      if (el.gpuTempBadge) el.gpuTempBadge.style.display = 'inline-block';
    }

    // CPU Temp
    if (stats.cpu_temp !== undefined && stats.cpu_temp !== null) {
      currentMetrics.cpu_temp = stats.cpu_temp;
      if (el.cpuTempText) el.cpuTempText.textContent = stats.cpu_temp + '°C';
      if (el.cpuTempBadge) el.cpuTempBadge.style.display = 'inline-block';
    }

    // Update hardware monitor buttons
    updateMonitorButtons();
  }

  function updateMonitorButtons() {
    var monitorKeys = el.deckGrid.querySelectorAll('.deck-key[data-action="system_monitor"]');
    for (var i = 0; i < monitorKeys.length; i++) {
      var k = monitorKeys[i];
      var monType = k.getAttribute('data-monitor-type');
      var valEl = k.querySelector('.key-gauge-value');
      var fillEl = k.querySelector('.key-gauge-fill');
      if (!valEl || !fillEl) continue;

      if (monType === 'gpu_temp') {
        var gVal = currentMetrics.gpu_temp !== null ? currentMetrics.gpu_temp : '--';
        valEl.textContent = gVal + '°C';
        var gPct = currentMetrics.gpu_temp !== null ? Math.min(100, Math.max(0, (currentMetrics.gpu_temp / 95) * 100)) : 0;
        fillEl.style.width = gPct + '%';
        fillEl.style.backgroundColor = gVal > 80 ? '#ef4444' : '#00d2ff';
      } else if (monType === 'cpu_temp') {
        var cVal = currentMetrics.cpu_temp !== null ? currentMetrics.cpu_temp : '--';
        valEl.textContent = cVal + '°C';
        var cPct = currentMetrics.cpu_temp !== null ? Math.min(100, Math.max(0, (currentMetrics.cpu_temp / 95) * 100)) : 0;
        fillEl.style.width = cPct + '%';
        fillEl.style.backgroundColor = cVal > 75 ? '#ef4444' : '#fb923c';
      } else if (monType === 'cpu') {
        valEl.textContent = currentMetrics.cpu + '%';
        fillEl.style.width = currentMetrics.cpu + '%';
        fillEl.style.backgroundColor = '#00d2ff';
      } else if (monType === 'ram') {
        valEl.textContent = currentMetrics.ram + '%';
        fillEl.style.width = currentMetrics.ram + '%';
        fillEl.style.backgroundColor = '#9d4edd';
      }
    }
  }

  // --- RENDER APPLICATION ---
  function renderApp() {
    renderPageTabs();
    renderButtonsGrid();
  }

  function getActivePage() {
    if (!config.pages || config.pages.length === 0) {
      config.pages = [{ id: 'page_default', name: 'Ana Sayfa', buttons: [] }];
      config.activePageId = 'page_default';
    }
    var page = null;
    for (var i = 0; i < config.pages.length; i++) {
      if (config.pages[i].id === config.activePageId) {
        page = config.pages[i];
        break;
      }
    }
    if (!page) {
      page = config.pages[0];
      config.activePageId = page.id;
    }
    return page;
  }

  // --- PAGE TABS ---
  function renderPageTabs() {
    if (!el.pageTabsContainer) return;
    el.pageTabsContainer.innerHTML = '';
    for (var i = 0; i < config.pages.length; i++) {
      (function (page) {
        var btn = document.createElement('button');
        btn.className = 'page-tab-btn' + (page.id === config.activePageId ? ' active' : '');
        btn.textContent = page.name || 'Sayfa';
        btn.onclick = function () {
          switchPage(page.id);
        };
        el.pageTabsContainer.appendChild(btn);
      })(config.pages[i]);
    }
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

  // --- BUTTONS GRID RENDERING WITH DYNAMIC CLASSIC LAYOUT ---
  function renderButtonsGrid() {
    var page = getActivePage();
    if (!el.deckGrid) return;
    el.deckGrid.innerHTML = '';

    var cols = (config.settings && config.settings.columns) ? config.settings.columns : 4;
    var rows = (config.settings && config.settings.rows) ? config.settings.rows : 3;

    // Viewport dimensions for pixel-perfect button sizing on E-Tab 4 (1280x800)
    var gridW = el.deckGrid.clientWidth || (window.innerWidth - 20);
    var gridH = el.deckGrid.clientHeight || (window.innerHeight - 72);

    var gap = 12;
    var btnWidth = Math.floor((gridW - (cols * gap)) / cols);
    var btnHeight = Math.floor((gridH - (rows * gap)) / rows);

    var buttons = page.buttons || [];
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var keyEl = createKeyElement(btn, i, btnWidth, btnHeight, gap);
      el.deckGrid.appendChild(keyEl);
    }
  }

  function createKeyElement(btn, index, width, height, gap) {
    var key = document.createElement('div');
    key.className = 'deck-key';
    key.id = 'key_' + btn.id;
    key.setAttribute('data-id', btn.id);
    key.setAttribute('data-action', btn.actionType || '');
    if (btn.monitorType) key.setAttribute('data-monitor-type', btn.monitorType);

    // Apply calculated dimensions and margins (float layout)
    key.style.width = width + 'px';
    key.style.height = height + 'px';
    key.style.margin = (gap / 2) + 'px';

    var btnColor = btn.color || '#1e293b';
    var textColor = btn.textColor || '#ffffff';
    key.style.backgroundColor = btnColor;
    key.style.color = textColor;

    // Sub label
    var subText = btn.sub || '';
    if (btn.actionType === 'audio_switch' && currentDefaultAudio && currentDefaultAudio.name) {
      var defNameLower = currentDefaultAudio.name.toLowerCase();
      if (btn.audioMode === 'toggle' && btn.audioDev1 && btn.audioDev2) {
        if (defNameLower.indexOf(btn.audioDev1.toLowerCase()) !== -1) subText = '● ' + btn.audioDev1;
        else if (defNameLower.indexOf(btn.audioDev2.toLowerCase()) !== -1) subText = '● ' + btn.audioDev2;
      } else if (btn.audioMode === 'set' && btn.audioTarget) {
        if (defNameLower.indexOf(btn.audioTarget.toLowerCase()) !== -1) subText = '● Aktif';
      }
    }
    var subLabel = subText ? '<span class="key-sub-label">' + escapeHtml(subText) + '</span>' : '<span class="key-sub-label"></span>';

    // Center icon or hardware gauge
    var centerHtml = '';
    if (btn.actionType === 'system_monitor') {
      var initialVal = '0%';
      var initialPct = 0;
      if (btn.monitorType === 'gpu_temp') {
        var gVal = currentMetrics.gpu_temp || 45;
        initialVal = gVal + '°C';
        initialPct = Math.min(100, Math.max(0, (gVal / 95) * 100));
      } else if (btn.monitorType === 'cpu_temp') {
        var cVal = currentMetrics.cpu_temp || 40;
        initialVal = cVal + '°C';
        initialPct = Math.min(100, Math.max(0, (cVal / 95) * 100));
      } else if (btn.monitorType === 'cpu') {
        initialVal = currentMetrics.cpu + '%';
        initialPct = currentMetrics.cpu;
      } else if (btn.monitorType === 'ram') {
        initialVal = currentMetrics.ram + '%';
        initialPct = currentMetrics.ram;
      }
      centerHtml = '<div class="key-icon-wrapper" style="flex-direction: column;">' +
        '<div class="key-gauge-value">' + initialVal + '</div>' +
        '<div class="key-gauge-progress"><div class="key-gauge-fill" style="width: ' + initialPct + '%;"></div></div>' +
        '</div>';
    } else {
      var iconSvg = window.getIconSvg ? window.getIconSvg(btn.icon) : '';
      centerHtml = '<div class="key-icon-wrapper">' + iconSvg + '</div>';
    }

    // Title
    var titleLabel = '<span class="key-title">' + escapeHtml(btn.title || '') + '</span>';

    // Edit badge
    var editBadge = '<div class="key-edit-badge">✎</div>';

    key.innerHTML = editBadge + subLabel + centerHtml + titleLabel;

    // Attach Fast Touch Handler (0ms delay)
    bindKeyEvents(key, btn);

    return key;
  }

  function bindKeyEvents(keyEl, btn) {
    var isPressed = false;

    function press() {
      if (isPressed) return;
      isPressed = true;
      keyEl.className += ' is-pressed';
      playClickSound();
      vibrateDevice(25);

      if (isEditMode) {
        openEditButtonModal(btn);
        return;
      }

      // Goto page
      if (btn.actionType === 'goto_page' && btn.targetPageId) {
        switchPage(btn.targetPageId);
        setTimeout(release, 100);
        return;
      }

      // Safety confirmation for shutdown/restart
      var isShutdown = (btn.actionType === 'system' && (btn.systemAction === 'shutdown' || btn.id === 'btn_shutdown' || (btn.title && btn.title.toLowerCase().indexOf('kapat') !== -1)));
      var isRestart = (btn.actionType === 'system' && (btn.systemAction === 'restart' || (btn.title && btn.title.toLowerCase().indexOf('yeniden') !== -1)));

      if (isShutdown) {
        if (!confirm('Bilgisayarı kapatmak istediğinize emin misiniz?')) {
          release();
          return;
        }
      }
      if (isRestart) {
        if (!confirm('Bilgisayarı yeniden başlatmak istediğinize emin misiniz?')) {
          release();
          return;
        }
      }

      var sysAction = btn.systemAction;
      if (btn.actionType === 'system' && (!sysAction || sysAction === 'desktop')) {
        if (isShutdown) sysAction = 'shutdown';
        else if (isRestart) sysAction = 'restart';
      }

      // Dispatch action via WebSocket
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
    }

    function release() {
      if (!isPressed) return;
      isPressed = false;
      keyEl.className = keyEl.className.replace(' is-pressed', '');
    }

    // Touch events for tablet (0ms response)
    keyEl.addEventListener('touchstart', function (e) {
      e.preventDefault();
      press();
    }, false);

    keyEl.addEventListener('touchend', function (e) {
      e.preventDefault();
      release();
    }, false);

    keyEl.addEventListener('touchcancel', function (e) {
      e.preventDefault();
      release();
    }, false);

    // Mouse fallback for PC browser preview
    keyEl.addEventListener('mousedown', function (e) {
      press();
    }, false);

    keyEl.addEventListener('mouseup', function (e) {
      release();
    }, false);
  }

  // --- FULLSCREEN TOGGLE ---
  if (el.fullscreenBtn) {
    el.fullscreenBtn.addEventListener('click', function () {
      var doc = window.document;
      var docEl = doc.documentElement;
      var requestFs = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen || docEl.msRequestFullscreen;
      var cancelFs = doc.exitFullscreen || doc.webkitExitFullscreen || doc.mozCancelFullScreen || doc.msExitFullscreen;

      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        if (requestFs) requestFs.call(docEl);
      } else {
        if (cancelFs) cancelFs.call(doc);
      }
    }, false);
  }

  // --- EDIT MODE TOGGLE ---
  if (el.editModeBtn) {
    el.editModeBtn.addEventListener('click', function () {
      isEditMode = !isEditMode;
      if (isEditMode) {
        el.editModeBtn.className += ' active';
        document.body.className += ' edit-mode';
        showToast('✎ Düzenleme Modu Açık. Butona dokunup düzenleyin.');
      } else {
        el.editModeBtn.className = el.editModeBtn.className.replace(' active', '');
        document.body.className = document.body.className.replace(' edit-mode', '');
      }
    }, false);
  }

  // --- EDIT BUTTON MODAL ---
  function openEditButtonModal(btn) {
    currentEditingButton = btn;
    if (el.editTitleInput) el.editTitleInput.value = btn.title || '';
    if (el.editSubInput) el.editSubInput.value = btn.sub || '';
    if (el.editActionTypeSelect) el.editActionTypeSelect.value = btn.actionType || 'hotkey';
    if (el.editHotkeyInput) el.editHotkeyInput.value = btn.hotkey || '';
    if (el.editModal) el.editModal.className = 'modal-overlay open';
  }

  function closeEditModal() {
    currentEditingButton = null;
    if (el.editModal) el.editModal.className = 'modal-overlay';
  }

  if (el.closeEditModalBtn) el.closeEditModalBtn.addEventListener('click', closeEditModal, false);
  if (el.cancelEditBtn) el.cancelEditBtn.addEventListener('click', closeEditModal, false);

  if (el.saveKeyBtn) {
    el.saveKeyBtn.addEventListener('click', function () {
      if (!currentEditingButton) return;
      currentEditingButton.title = el.editTitleInput ? el.editTitleInput.value.trim() : currentEditingButton.title;
      currentEditingButton.sub = el.editSubInput ? el.editSubInput.value.trim() : currentEditingButton.sub;
      currentEditingButton.actionType = el.editActionTypeSelect ? el.editActionTypeSelect.value : currentEditingButton.actionType;
      if (el.editHotkeyInput && el.editHotkeyInput.value) {
        currentEditingButton.hotkey = el.editHotkeyInput.value.trim();
      }

      // Save to server
      var xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/config', true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.send(JSON.stringify(config));

      renderButtonsGrid();
      closeEditModal();
      showToast('Buton güncellendi!');
    }, false);
  }

  // Re-calculate button sizes on window resize / orientation change
  window.addEventListener('resize', function () {
    renderButtonsGrid();
  }, false);

  window.addEventListener('orientationchange', function () {
    setTimeout(renderButtonsGrid, 200);
  }, false);

  // --- INITIALIZE ---
  function init() {
    // 1. Fetch config via standard XHR (compatible with Android 4.2)
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/api/config', true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4 && xhr.status === 200) {
        try {
          var data = JSON.parse(xhr.responseText);
          config = data;
          renderApp();
        } catch (e) {}
      }
    };
    xhr.send();

    // 2. Connect WebSocket
    connectWebSocket();
  }

  // Run on DOMContentLoaded or immediate
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, false);
  } else {
    init();
  }

})(window, document);
