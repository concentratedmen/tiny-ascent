import { SUIT_PALETTES, UPGRADES, getUpgradeCost } from '../core/constants.js';
import { persistSaveState, purchaseUpgrade, resetSaveState } from '../core/state.js';
import {
  fetchRemoteLeaderboard,
  formatTime,
  getLeaderboard,
  isFirebaseConfigured,
  recordLeaderboardEntry,
} from '../services/leaderboard.js';

export function setupHUD(save, engine, sound) {
  const $ = (id) => document.getElementById(id);

  const titleOverlay = $('title-overlay');
  const hudLayer = $('hud-layer');
  const toastEl = $('hud-toast');
  const announcer = $('sr-announcer');

  const dialogs = {
    shop: $('dialog-shop'),
    settings: $('dialog-settings'),
    lb: $('dialog-lb'),
    pause: $('dialog-pause'),
    victory: $('dialog-victory'),
  };

  // Fallback light-dismiss for browsers without <dialog closedby> support (Safari)
  Object.values(dialogs).forEach((dlg) => {
    if (!dlg) return;
    if (!('closedBy' in HTMLDialogElement.prototype) && dlg.getAttribute('closedby') === 'any') {
      dlg.addEventListener('click', (event) => {
        if (event.target !== dlg) return;
        const rect = dlg.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dlg.close();
      });
    }
    dlg.addEventListener('close', () => {
      const anyOpen = Object.values(dialogs).some((d) => d?.open);
      engine.setModalOpen(anyOpen);
    });
  });

  // Wire close buttons
  document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = $(btn.getAttribute('data-close-dialog'));
      target?.close();
    });
  });

  function openDialog(name) {
    const dlg = dialogs[name];
    if (!dlg || dlg.open) return;
    if (name === 'shop') renderShop();
    if (name === 'settings') syncSettingsUI();
    if (name === 'lb') renderLeaderboard();
    engine.setModalOpen(true);
    dlg.showModal();
  }

  let toastTimer = null;
  function showToast(text) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    announcer.textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3400);
  }

  function syncTitleStats() {
    $('title-cp').textContent = String(save.points);
    $('title-best-alt').textContent = `${Math.round(save.bestHeight)}m`;
    $('title-best-time').textContent = save.bestTimeSec ? formatTime(save.bestTimeSec) : '--:--';
  }

  function renderShop() {
    $('shop-cp').textContent = String(save.points);
    const list = $('shop-list');
    list.innerHTML = '';

    for (const def of UPGRADES) {
      const lvl = save.upgrades[def.id] ?? 1;
      const cost = getUpgradeCost(def.id, lvl);
      const isMax = cost === null;
      const canAfford = !isMax && save.points >= cost;

      const card = document.createElement('div');
      card.className = 'shop-item';

      const info = document.createElement('div');
      const h3 = document.createElement('h3');
      h3.textContent = `${def.name} · Lv ${lvl}/${def.maxLevel}`;
      const p = document.createElement('p');
      p.textContent = def.description;
      const meta = document.createElement('div');
      meta.className = 'shop-meta';
      meta.textContent = def.effect(lvl);
      info.append(h3, p, meta);

      const buy = document.createElement('button');
      buy.type = 'button';
      buy.className = `btn shop-buy-btn ${canAfford ? 'btn-primary' : 'btn-surface'}`;
      buy.disabled = isMax || !canAfford;
      buy.textContent = isMax ? 'MAXED' : `Buy · ${cost} CP`;
      buy.addEventListener('click', () => {
        const res = purchaseUpgrade(save, def.id);
        if (res.ok) {
          sound.playUpgrade();
          engine.stamina = Math.min(engine.getMaxStamina(), engine.stamina + 20);
          renderShop();
          syncTitleStats();
          showToast(`${def.name} upgraded to Lv ${res.level}!`);
        }
      });

      card.append(info, buy);
      list.appendChild(card);
    }
  }

  async function renderLeaderboard() {
    const note = $('lb-source-note');
    note.textContent = isFirebaseConfigured()
      ? 'Synced with Firebase Cloud Firestore + local backup.'
      : 'Saved locally in your browser (add Firebase env keys to sync globally).';
    const list = $('lb-list');
    const drawRows = (entries) => {
      list.innerHTML = '';
      entries.forEach((e, idx) => {
        const li = document.createElement('li');
        li.className = 'lb-row';
        const rank = document.createElement('span');
        rank.className = 'lb-rank';
        rank.textContent = `#${idx + 1}`;
        const name = document.createElement('span');
        name.textContent = e.name;
        const meta = document.createElement('span');
        meta.className = 'lb-meta';
        meta.textContent = `${e.falls} fall${e.falls === 1 ? '' : 's'} · ${e.points} CP`;
        const time = document.createElement('span');
        time.className = 'lb-time';
        time.textContent = formatTime(e.timeSec);
        li.append(rank, name, meta, time);
        list.appendChild(li);
      });
    };
    drawRows(getLeaderboard());
    if (isFirebaseConfigured()) {
      const remote = await fetchRemoteLeaderboard();
      drawRows(remote);
    }
  }

  function syncSliderCSS(slider, outputEl, suffix = '%') {
    slider.style.setProperty('--attr-min', slider.min || 0);
    slider.style.setProperty('--attr-max', slider.max || 100);
    slider.style.setProperty('--control-value', slider.value);
    if (outputEl) outputEl.textContent = `${slider.value}${suffix}`;
  }

  function syncSettingsUI() {
    const s = save.settings;
    $('set-name').value = s.playerName;
    $('set-control-mode').value = s.controlMode;
    $('set-fall-penalty').value = s.fallPenalty;
    $('set-difficulty').value = s.difficulty;
    $('set-camera').value = s.cameraMode;
    $('set-quality').value = s.graphicsQuality;
    $('set-muted').checked = Boolean(s.muted);
    $('set-reduced-motion').checked = Boolean(s.reducedMotion);

    const mv = $('set-master-vol');
    mv.value = String(Math.round(s.masterVolume * 100));
    syncSliderCSS(mv, $('out-master-vol'));

    const sv = $('set-sfx-vol');
    sv.value = String(Math.round(s.sfxVolume * 100));
    syncSliderCSS(sv, $('out-sfx-vol'));

    const wi = $('set-weather');
    wi.value = String(Math.round(s.weatherIntensity * 100));
    syncSliderCSS(wi, $('out-weather'));

    // Build suit swatches
    const picker = $('suit-picker');
    picker.innerHTML = '';
    for (const [key, pal] of Object.entries(SUIT_PALETTES)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'suit-swatch';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(s.suitColor === key));
      const dot = document.createElement('span');
      dot.className = 'suit-dot';
      dot.style.background = pal.swatch;
      btn.append(dot, document.createTextNode(pal.label));
      btn.addEventListener('click', () => {
        s.suitColor = key;
        persistSaveState(save);
        engine.applySettings();
        syncSettingsUI();
      });
      picker.appendChild(btn);
    }
  }

  // Bind Settings controls
  $('set-name').addEventListener('input', (e) => {
    save.settings.playerName = e.target.value.slice(0, 18);
    persistSaveState(save);
  });
  $('set-control-mode').addEventListener('change', (e) => {
    save.settings.controlMode = e.target.value;
    persistSaveState(save);
  });
  $('set-fall-penalty').addEventListener('change', (e) => {
    save.settings.fallPenalty = e.target.value;
    persistSaveState(save);
  });
  $('set-difficulty').addEventListener('change', (e) => {
    save.settings.difficulty = e.target.value;
    persistSaveState(save);
  });
  $('set-camera').addEventListener('change', (e) => {
    save.settings.cameraMode = e.target.value;
    persistSaveState(save);
  });
  $('set-quality').addEventListener('change', (e) => {
    save.settings.graphicsQuality = e.target.value;
    persistSaveState(save);
    engine.applySettings();
  });
  $('set-muted').addEventListener('change', (e) => {
    save.settings.muted = e.target.checked;
    persistSaveState(save);
    engine.applySettings();
  });
  $('set-reduced-motion').addEventListener('change', (e) => {
    save.settings.reducedMotion = e.target.checked;
    persistSaveState(save);
  });
  $('set-master-vol').addEventListener('input', (e) => {
    syncSliderCSS(e.target, $('out-master-vol'));
    save.settings.masterVolume = Number(e.target.value) / 100;
    persistSaveState(save);
    engine.applySettings();
  });
  $('set-sfx-vol').addEventListener('input', (e) => {
    syncSliderCSS(e.target, $('out-sfx-vol'));
    save.settings.sfxVolume = Number(e.target.value) / 100;
    persistSaveState(save);
    engine.applySettings();
  });
  $('set-weather').addEventListener('input', (e) => {
    syncSliderCSS(e.target, $('out-weather'));
    save.settings.weatherIntensity = Number(e.target.value) / 100;
    persistSaveState(save);
  });

  $('btn-reset-save').addEventListener('click', () => {
    if (!window.confirm('Reset all Climb Points, upgrades, and settings?')) return;
    const fresh = resetSaveState();
    Object.assign(save, fresh);
    engine.applySettings();
    syncSettingsUI();
    syncTitleStats();
    showToast('Progress reset to Lv 1.');
  });

  // Main Title & HUD actions
  $('btn-play').addEventListener('click', () => engine.startNewAscent());
  $('btn-title-shop').addEventListener('click', () => openDialog('shop'));
  $('btn-title-lb').addEventListener('click', () => openDialog('lb'));
  $('btn-title-settings').addEventListener('click', () => openDialog('settings'));

  $('btn-hud-shop').addEventListener('click', () => openDialog('shop'));
  $('btn-hud-settings').addEventListener('click', () => openDialog('settings'));
  $('btn-hud-pause').addEventListener('click', () => engine.togglePause());

  $('btn-resume').addEventListener('click', () => {
    dialogs.pause.close();
    if (engine.paused) engine.togglePause();
  });
  $('btn-pause-shop').addEventListener('click', () => {
    dialogs.pause.close();
    openDialog('shop');
  });
  $('btn-pause-settings').addEventListener('click', () => {
    dialogs.pause.close();
    openDialog('settings');
  });
  $('btn-restart').addEventListener('click', () => {
    dialogs.pause.close();
    engine.startNewAscent();
  });

  $('btn-victory-replay').addEventListener('click', () => {
    dialogs.victory.close();
    engine.startNewAscent();
  });
  $('btn-victory-lb').addEventListener('click', () => {
    dialogs.victory.close();
    openDialog('lb');
  });

  // Touch / clickable hand grip buttons & action chips
  const bindHoldButton = (el, onDown, onUp) => {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      onDown();
    });
    const end = () => onUp();
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  bindHoldButton(
    $('btn-grip-left'),
    () => engine.setTouchGrip('left', true),
    () => engine.setTouchGrip('left', false)
  );
  bindHoldButton(
    $('btn-grip-right'),
    () => engine.setTouchGrip('right', true),
    () => engine.setTouchGrip('right', false)
  );
  bindHoldButton(
    $('btn-action-sneak'),
    () => engine.setTouchSneak(true),
    () => engine.setTouchSneak(false)
  );
  $('btn-action-chalk').addEventListener('click', () => engine.useChalk());
  $('btn-action-lunge').addEventListener('click', () => engine.handlePrimaryAction());

  // Engine event bridge
  function handleUIEvent(event, payload) {
    if (event === 'modeChange') {
      const m = payload.mode;
      const isTitle = m === 'title';
      titleOverlay.hidden = !isTitle;
      hudLayer.hidden = isTitle;
      $('hud-summit-panel').hidden = m !== 'summit';
      $('btn-action-sneak').hidden = m !== 'summit';
      $('btn-action-chalk').hidden = m === 'summit';
      $('btn-action-lunge').textContent = m === 'summit' ? 'Interact / Poke' : 'Lunge / Kick';
      if (m === 'climbing') {
        $('hud-controls-strip').innerHTML =
          '<span><kbd>Q</kbd>/<kbd>E</kbd> Grip Hands</span><span><kbd>WASD</kbd> Reach</span><span><kbd>SPACE</kbd> Lunge / Kick</span><span><kbd>C</kbd> Chalk</span><span><kbd>V</kbd> Camera</span>';
      }
      persistSaveState(save);
      syncTitleStats();
    } else if (event === 'pauseChange') {
      if (payload.paused && !dialogs.pause.open) {
        engine.setModalOpen(true);
        dialogs.pause.showModal();
      } else if (!payload.paused && dialogs.pause.open) {
        dialogs.pause.close();
      }
    } else if (event === 'toggleShop') {
      if (dialogs.shop.open) dialogs.shop.close();
      else openDialog('shop');
    } else if (event === 'settingsSynced') {
      persistSaveState(save);
    } else if (event === 'toast') {
      showToast(payload.text);
      persistSaveState(save);
    } else if (event === 'victory') {
      persistSaveState(save);
      syncTitleStats();
      $('vic-time').textContent = formatTime(payload.timeSec);
      $('vic-falls').textContent = String(payload.falls);
      $('vic-points').textContent = `${payload.points} CP`;
      recordLeaderboardEntry({
        name: save.settings.playerName,
        timeSec: payload.timeSec,
        falls: payload.falls,
        points: payload.points,
        difficulty: payload.difficulty,
      });
      setTimeout(() => {
        engine.setModalOpen(true);
        dialogs.victory.showModal();
      }, 650);
    } else if (event === 'hud') {
      updateHUD(payload);
    }
  }

  function updateHUD(s) {
    $('hud-height').textContent = `${Math.round(s.height)}m`;
    $('hud-biome').textContent = s.onLedge && s.ledgeName ? s.ledgeName : s.biomeName;
    $('hud-alt-progress').value = s.height;
    $('hud-points').textContent = String(s.points);
    $('hud-timer').textContent = formatTime(s.runTime);

    // Wind indicator
    const windPill = $('hud-wind-pill');
    const windMag = Math.abs(s.windX);
    if (s.mode === 'climbing' && windMag > 0.25) {
      windPill.hidden = false;
      windPill.dataset.state = s.gustState;
      $('hud-wind-arrow').textContent = s.windX >= 0 ? '→' : '←';
      $('hud-wind-label').textContent =
        s.gustState === 'gust' ? 'GALE! Grip Both' : s.gustState === 'warning' ? 'Gust Rising' : 'Breeze';
    } else {
      windPill.hidden = true;
    }

    // Grip & Stamina
    $('btn-grip-left').dataset.active = String(s.leftGrip);
    $('btn-grip-right').dataset.active = String(s.rightGrip);
    const stamBar = $('hud-stamina-progress');
    stamBar.max = s.maxStamina;
    stamBar.value = s.stamina;
    const pct = s.stamina / Math.max(1, s.maxStamina);
    stamBar.dataset.level = pct < 0.26 ? 'danger' : pct < 0.5 ? 'warn' : 'ok';
    $('hud-stamina-status').textContent =
      s.onLedge ? 'Resting' : pct < 0.26 ? 'Slipping!' : s.slipWarning > 0.5 ? 'Slick' : 'Firm';

    const chalkEl = $('hud-chalk-state');
    if (s.chalkTime > 0) chalkEl.textContent = `Chalked (${Math.ceil(s.chalkTime)}s)`;
    else if (s.chalkCooldown > 0) chalkEl.textContent = `Chalk ${Math.ceil(s.chalkCooldown)}s`;
    else chalkEl.textContent = 'Chalk Ready [C]';

    const comboEl = $('hud-combo-state');
    comboEl.hidden = s.rhythmCombo < 2;
    comboEl.textContent = `Rhythm ×${s.rhythmCombo}`;
    $('hud-critter-warn').hidden = !s.critterAttached;

    // Summit stealth UI
    if (s.mode === 'summit') {
      const wakePct = Math.round(s.wakefulness * 100);
      $('hud-wake-pct').textContent = `${wakePct}%`;
      const wb = $('hud-wake-progress');
      wb.value = wakePct;
      wb.dataset.level = wakePct > 68 ? 'danger' : 'ok';
      $('hud-summit-prompt').textContent = s.summitPrompt;
      $('step-sword').dataset.done = String(s.hasSword);
      $('step-place').dataset.done = String(s.swordPlaced);
      $('step-poke').dataset.done = 'false';
      $('hud-controls-strip').innerHTML =
        '<span><kbd>WASD</kbd> Walk</span><span><kbd>SHIFT</kbd> Tiptoe Quietly</span><span><kbd>F</kbd> Place Sword / Poke</span><span><kbd>SPACE</kbd> Poke</span>';
    }
  }

  syncTitleStats();
  syncSettingsUI();

  return { handleUIEvent };
}
