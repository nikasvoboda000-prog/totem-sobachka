(() => {
  'use strict';

  const CARDS = Array.isArray(window.CARDS) ? window.CARDS : [];
  const TOTAL = CARDS.length;
  const SIGN = 'Вот, такие-дела, Собачка...';
  const HISTORY_LIMIT = 6;

  // Ссылка на донат («на косточку»): СБП-ссылка (оплата по QR-коду), Boosty, DonationAlerts, ЮMoney…
  // Вставьте адрес с https:// — кнопка и ссылка на странице сразу станут рабочими.
  // QR-код sbp-qr.png кодирует этот же адрес: при замене ссылки обновите и картинку.
  // Пока строка пустая, кнопка показывает дружелюбную заглушку.
  const DONATE_URL = 'https://c2c.cbrpay.ru/AS1I0059Q4Q5EPVD93L8BOM1UGKPOM1G';

  const $ = (id) => document.getElementById(id);

  const els = {
    card: $('card'),
    cardWrap: $('cardWrap'),
    cardTitle: $('cardTitle'),
    cardText: $('cardText'),
    cardSign: $('cardSign'),
    drawRandom: $('drawRandom'),
    drawNumber: $('drawNumber'),
    numberForm: $('numberForm'),
    numberRow: $('numberRow'),
    numberInput: $('numberInput'),
    formError: $('formError'),
    resultLabel: $('resultLabel'),
    resultText: $('resultText'),
    stageCaption: $('stageCaption'),
    historyWrap: $('historyWrap'),
    historyList: $('historyList'),
    donateBtn: $('donateBtn'),
    donateLink: $('donateLink'),
    donateLinkRow: $('donateLinkRow'),
    donateNote: $('donateNote'),
    installBtn: $('installBtn'),
    installDone: $('installDone'),
  };

  /* ---------- Состояние колоды ---------- */

  const state = {
    // deck[i] — id карты, которая лежит под номером (i + 1) в текущей перемешанной колоде
    deck: Array.from({ length: TOTAL }, (_, i) => i),
    lastCardId: null,
    draws: 0,
    busy: false,
    faceUp: false,
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? Math.min(ms, 50) : ms));

  function shuffle(array) {
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // Колода перемешивается сразу при загрузке и после каждого вытягивания.
  shuffle(state.deck);

  /* ---------- Интерфейс ---------- */

  const history = [];

  function setBusy(busy) {
    state.busy = busy;
    els.drawRandom.disabled = busy;
    els.drawNumber.disabled = busy;
    els.numberInput.disabled = busy;
    document.body.classList.toggle('is-busy', busy);
  }

  function showError(message) {
    els.formError.textContent = message;
    els.formError.hidden = false;
    els.numberInput.setAttribute('aria-invalid', 'true');
    els.numberRow.classList.remove('shake');
    // перезапуск анимации
    void els.numberRow.offsetWidth;
    els.numberRow.classList.add('shake');
  }

  function hideError() {
    els.formError.textContent = '';
    els.formError.hidden = true;
    els.numberInput.removeAttribute('aria-invalid');
    els.numberRow.classList.remove('shake');
  }

  function renderCard(card) {
    els.cardTitle.textContent = card.title;
    els.cardText.textContent = card.text;
    els.cardSign.textContent = SIGN;
    // Длинные послания набираем чуть меньшим кеглем, чтобы всё поместилось на карте.
    els.cardText.classList.toggle('is-long', card.text.length > 72);
  }

  function updateStageCaption() {
    if (state.draws === 0) {
      els.stageCaption.textContent = `Колода перемешана · ${TOTAL} карты в игре`;
    } else {
      els.stageCaption.textContent = `Колода перемешана · ${TOTAL} карты · вытянуто: ${state.draws}`;
    }
  }

  function addHistoryItem(title, meta) {
    history.unshift({ title, meta });
    if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT;

    els.historyList.textContent = '';
    history.forEach((item) => {
      const li = document.createElement('li');
      const titleEl = document.createElement('span');
      titleEl.textContent = item.title;
      const metaEl = document.createElement('em');
      metaEl.textContent = item.meta;
      li.append(titleEl, metaEl);
      els.historyList.append(li);
    });
    els.historyWrap.hidden = history.length === 0;
  }

  /* ---------- Главная механика ---------- */

  /**
   * @param {'random' | 'number'} mode
   * @param {number} [number]
   */
  async function draw(mode, number) {
    if (state.busy) return;
    if (mode === 'number' && !(Number.isInteger(number) && number >= 1 && number <= TOTAL)) return;

    setBusy(true);
    hideError();

    els.resultLabel.textContent = 'Колода тасуется…';
    els.resultText.textContent = 'Собачка перебирает карты — одну секунду.';

    // Если карта лежит лицом вверх — сначала прячем её рубашкой.
    if (state.faceUp) {
      els.card.classList.remove('is-front');
      state.faceUp = false;
      await wait(300);
    }

    els.cardWrap.classList.add('is-shuffling');
    await wait(470);

    // 1. Определяем карту по ТЕКУЩЕЙ колоде — до перемешивания.
    let position;
    let cardId;
    let note;

    if (mode === 'number') {
      position = number;
      cardId = state.deck[position - 1];
      note = `Под номером ${position} лежала карта «${CARDS[cardId].title}».`;
    } else {
      // Случайная: берём верхнюю карту колоды. Если она совпала с прошлой,
      // меняем её местами с нижней — чтобы одна и та же карта не выпадала дважды подряд.
      if (TOTAL > 1 && state.lastCardId !== null && state.deck[0] === state.lastCardId) {
        const last = TOTAL - 1;
        [state.deck[0], state.deck[last]] = [state.deck[last], state.deck[0]];
      }
      position = 1;
      cardId = state.deck[0];
      note = `Случайная карта — «${CARDS[cardId].title}».`;
    }

    // 2. После каждого вытягивания колода перемешивается заново.
    shuffle(state.deck);
    state.lastCardId = cardId;
    state.draws += 1;

    // 3. Показываем карту.
    const card = CARDS[cardId];
    renderCard(card);
    els.cardWrap.classList.remove('is-shuffling');
    els.card.classList.add('is-front');
    state.faceUp = true;

    els.resultLabel.textContent = mode === 'number' ? `Выпал номер ${position}` : 'Выпала случайная карта';
    els.resultText.textContent = `${note} Колода уже перемешана заново.`;
    addHistoryItem(card.title, mode === 'number' ? `№ ${position}` : 'случайно');
    updateStageCaption();

    await wait(660);
    setBusy(false);
  }

  /* ---------- Обработчики ---------- */

  els.numberForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state.busy) return;

    const raw = els.numberInput.value.trim();
    const number = Number(raw);
    const isValid = raw !== '' && Number.isInteger(number) && number >= 1 && number <= TOTAL;

    if (!isValid) {
      showError(`Назови целое число от 1 до ${TOTAL} — например, 7 или 42.`);
      els.numberInput.focus();
      return;
    }

    els.numberInput.value = '';
    draw('number', number);
  });

  els.numberInput.addEventListener('input', () => {
    if (!els.formError.hidden) hideError();
  });

  els.drawRandom.addEventListener('click', () => {
    draw('random');
  });

  // Тап или клик по самой колоде тоже вытягивает случайную карту.
  els.cardWrap.addEventListener('click', () => {
    draw('random');
  });

  els.cardWrap.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      draw('random');
    }
  });

  /* ---------- Косточка для Собачки ---------- */

  function setupDonate() {
    if (!els.donateBtn) return;

    const url = DONATE_URL.trim();
    if (/^https?:\/\//i.test(url)) {
      els.donateBtn.href = url;
      els.donateBtn.target = '_blank';
      els.donateBtn.rel = 'noopener noreferrer';
      els.donateBtn.removeAttribute('aria-disabled');
      if (els.donateLink) {
        els.donateLink.href = url;
        els.donateLink.textContent = url.replace(/^https?:\/\//i, '');
        els.donateLink.target = '_blank';
        els.donateLink.rel = 'noopener noreferrer';
      }
      if (els.donateLinkRow) els.donateLinkRow.hidden = false;
      return;
    }

    // Ссылка ещё не задана — прячем строку со ссылкой и мягко сообщаем об этом вместо перехода.
    if (els.donateLinkRow) els.donateLinkRow.hidden = true;
    els.donateBtn.setAttribute('role', 'button');
    els.donateBtn.setAttribute('aria-disabled', 'true');
    els.donateBtn.setAttribute('aria-describedby', 'donateNote');
    els.donateBtn.addEventListener('click', (event) => {
      event.preventDefault();
      if (!els.donateNote) return;
      els.donateNote.hidden = false;
      els.donateNote.classList.remove('is-popping');
      void els.donateNote.offsetWidth;
      els.donateNote.classList.add('is-popping');
    });
  }

  /* ---------- Установка на телефон (PWA) ---------- */

  let installPrompt = null;

  function setupInstall() {
    // Chrome/Android (и некоторые другие браузеры) сообщают, когда приложение можно установить.
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      installPrompt = event;
      if (els.installBtn) els.installBtn.hidden = false;
    });

    if (els.installBtn) {
      els.installBtn.addEventListener('click', async () => {
        if (!installPrompt) return;
        installPrompt.prompt();
        try {
          const choice = await installPrompt.userChoice;
          if (choice && choice.outcome === 'accepted' && els.installDone) {
            els.installDone.hidden = false;
          }
        } catch (_) {
          // пользователь закрыл окно установки — ничего страшного
        }
        installPrompt = null;
        els.installBtn.hidden = true;
      });
    }

    window.addEventListener('appinstalled', () => {
      installPrompt = null;
      if (els.installBtn) els.installBtn.hidden = true;
      if (els.installDone) els.installDone.hidden = false;
    });
  }

  function setupServiceWorker() {
    // Service worker работает только по http(s) (на сайте или localhost), не из file://
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  /* ---------- Старт ---------- */

  setupDonate();
  setupInstall();
  setupServiceWorker();

  if (TOTAL === 0) {
    els.resultLabel.textContent = 'Нет колоды';
    els.resultText.textContent = 'Файл cards.js не загрузился или пуст.';
    setBusy(true);
    return;
  }

  renderCard({
    title: 'Тотем Собачки',
    text: 'Колода уже перемешана. Вытяни карту — и Собачка скажет, что к чему.',
  });
  updateStageCaption();
})();
