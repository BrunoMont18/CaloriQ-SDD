const state = {
  selectedDate: getTodayDateString(),
  mealFilter: 'Todas',
  profile: null,
  goals: null,
  meals: [],
  water: null,
  aiStatus: { configured: false, mode: 'demonstracao' },
  selectedPhotoBase64: null,
  selectedPhotoFileName: null,
  pendingReviewItems: [],
};

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function getCurrentTimeString() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro na requisição (${res.status})`);
  }
  return data;
}

function showToast(message, isError = false) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${isError ? 'toast-error' : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3400);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text ?? '');
  return div.innerHTML;
}

async function loadAllData() {
  try {
    const [profile, goals, meals, water, aiStatus] = await Promise.all([
      apiRequest('/api/profile'),
      apiRequest('/api/goals'),
      apiRequest(`/api/meals?date=${encodeURIComponent(state.selectedDate)}`),
      apiRequest(`/api/water?date=${encodeURIComponent(state.selectedDate)}`),
      apiRequest('/api/ai/status'),
    ]);

    state.profile = profile;
    state.goals = goals;
    state.meals = meals;
    state.water = water;
    state.aiStatus = aiStatus;

    renderAll();
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderAll() {
  renderHeaderAndAiBadge();
  renderGoalsSummary();
  renderWaterCard();
  renderMealsList();
}

function renderHeaderAndAiBadge() {
  if (state.profile) {
    document.getElementById('headerUserName').textContent = state.profile.nome;
    document.getElementById('headerUserWeight').textContent = `${state.profile.pesoKg} kg`;

    const avatarEl = document.getElementById('headerAvatar');
    const avatarVal = state.profile.avatar || '🥗';
    if (avatarVal.startsWith('http://') || avatarVal.startsWith('https://') || avatarVal.startsWith('data:image/')) {
      avatarEl.innerHTML = `<img src="${escapeHtml(avatarVal)}" alt="Avatar" />`;
    } else {
      avatarEl.textContent = avatarVal;
    }
  }

  const isDemo = !state.aiStatus?.configured;
  const topBadge = document.getElementById('aiModeBadge');
  const photoTag = document.getElementById('photoCardDemoTag');
  const chatTag = document.getElementById('chatDemoTag');

  if (isDemo) {
    topBadge.textContent = 'Modo Demonstração (IA offline)';
    topBadge.className = 'status-pill status-demo';
    photoTag.textContent = 'Modo Demo';
    photoTag.className = 'mini-badge mini-badge-demo';
    chatTag.textContent = 'Modo Demo';
    chatTag.className = 'mini-badge mini-badge-demo';
  } else {
    topBadge.textContent = `IA Ativa (${state.aiStatus.provider})`;
    topBadge.className = 'status-pill status-ai';
    photoTag.textContent = 'IA Ativa';
    photoTag.className = 'mini-badge mini-badge-ai';
    chatTag.textContent = 'IA Ativa';
    chatTag.className = 'mini-badge mini-badge-ai';
  }
}

function renderGoalsSummary() {
  if (!state.goals) return;

  const isToday = state.selectedDate === getTodayDateString();
  document.getElementById('goalsDateCaption').textContent = isToday
    ? 'Consumo de hoje'
    : `Consumo em ${state.selectedDate.split('-').reverse().join('/')}`;

  const totals = state.meals.reduce(
    (acc, meal) => ({
      calorias: acc.calorias + Number(meal.calorias || 0),
      proteinasG: acc.proteinasG + Number(meal.proteinasG || 0),
      carboidratosG: acc.carboidratosG + Number(meal.carboidratosG || 0),
      gordurasG: acc.gordurasG + Number(meal.gordurasG || 0),
    }),
    { calorias: 0, proteinasG: 0, carboidratosG: 0, gordurasG: 0 }
  );

  const kcalGoal = Math.max(0, Number(state.goals.calorias || 0));
  const consumedKcal = Math.round(totals.calorias);
  const diff = kcalGoal - consumedKcal;

  document.getElementById('caloriesConsumedValue').textContent = consumedKcal;
  document.getElementById('caloriesGoalValue').textContent = `${kcalGoal} kcal`;
  document.getElementById('mealsCountValue').textContent = String(state.meals.length);

  const remLabel = document.getElementById('caloriesRemainingLabel');
  const remValue = document.getElementById('caloriesRemainingValue');
  if (diff >= 0) {
    remLabel.textContent = 'Restante';
    remValue.textContent = `${diff} kcal`;
    remValue.className = 'text-emerald';
  } else {
    remLabel.textContent = 'Acima da meta';
    remValue.textContent = `+${Math.abs(diff)} kcal`;
    remValue.className = 'text-danger';
  }

  const circumference = 2 * Math.PI * 50;
  const ratio = kcalGoal > 0 ? Math.min(1, consumedKcal / kcalGoal) : 0;
  const ring = document.getElementById('caloriesRingProgress');
  ring.style.strokeDashoffset = String(circumference * (1 - ratio));
  ring.classList.toggle('over-goal', consumedKcal > kcalGoal && kcalGoal > 0);

  updateMacroBar('protein', totals.proteinasG, state.goals.proteinasG);
  updateMacroBar('carbs', totals.carboidratosG, state.goals.carboidratosG);
  updateMacroBar('fat', totals.gordurasG, state.goals.gordurasG);
}

function updateMacroBar(prefix, value, goal) {
  const roundedVal = Math.round(value * 10) / 10;
  const pct = goal > 0 ? Math.min(100, Math.round((roundedVal / goal) * 100)) : 0;
  document.getElementById(`${prefix}Text`).textContent = `${roundedVal} / ${goal} g`;
  document.getElementById(`${prefix}Bar`).style.width = `${pct}%`;
}

function renderWaterCard() {
  if (!state.water) return;
  const { totalMl, metaMl, percentual } = state.water;
  document.getElementById('waterTotalValue').textContent = String(totalMl);
  document.getElementById('waterGoalValue').textContent = String(metaMl);
  document.getElementById('waterPercentBadge').textContent = `${percentual}%`;
  document.getElementById('waterBar').style.width = `${percentual}%`;
}

function renderMealsList() {
  const container = document.getElementById('mealsList');
  const filtered =
    state.mealFilter === 'Todas'
      ? state.meals
      : state.meals.filter((m) => m.tipo === state.mealFilter);

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state">Nenhuma refeição registrada ${
      state.mealFilter === 'Todas' ? 'nesta data' : `em "${escapeHtml(state.mealFilter)}"`
    }. Use <strong>+ Nova Refeição</strong> ou <strong>📷 Analisar Foto</strong> para começar.</div>`;
    return;
  }

  container.innerHTML = filtered
    .map((meal) => {
      const originLabel =
        meal.origem === 'demo'
          ? 'Modo Demo'
          : meal.origem === 'ia'
            ? 'Estimativa IA'
            : 'Manual';
      const originClass =
        meal.origem === 'demo'
          ? 'origin-demo'
          : meal.origem === 'ia'
            ? 'origin-ia'
            : 'origin-manual';

      return `
        <div class="meal-item" data-meal-id="${escapeHtml(meal.id)}">
          <div class="meal-main">
            <div class="meal-top-line">
              <span class="meal-name">${escapeHtml(meal.nome)}</span>
              <span class="meal-type-tag">${escapeHtml(meal.tipo)}</span>
              <span class="origin-tag ${originClass}">${originLabel}</span>
            </div>
            <div class="meal-meta">
              ${escapeHtml(meal.horario)} • ${meal.porcoes} porção(ões)
            </div>
            <div class="meal-macros tabular">
              <span><strong>${Math.round(meal.calorias)}</strong> kcal</span>
              <span>P: <strong>${meal.proteinasG}g</strong></span>
              <span>C: <strong>${meal.carboidratosG}g</strong></span>
              <span>G: <strong>${meal.gordurasG}g</strong></span>
            </div>
            ${
              meal.observacoes
                ? `<div class="meal-notes">${escapeHtml(meal.observacoes)}</div>`
                : ''
            }
          </div>
          <div class="meal-actions">
            <button type="button" class="btn btn-secondary btn-sm btn-edit-meal" data-id="${escapeHtml(meal.id)}">Editar</button>
            <button type="button" class="btn btn-ghost-danger btn-sm btn-delete-meal" data-id="${escapeHtml(meal.id)}">Excluir</button>
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.btn-edit-meal').forEach((btn) => {
    btn.addEventListener('click', () => {
      const meal = state.meals.find((m) => m.id === btn.dataset.id);
      if (meal) openMealModalForEdit(meal);
    });
  });

  container.querySelectorAll('.btn-delete-meal').forEach((btn) => {
    btn.addEventListener('click', () => deleteMeal(btn.dataset.id));
  });
}

/* Modal helpers */
function openModal(id) {
  const dlg = document.getElementById(id);
  if (!dlg.open) dlg.showModal();
}

function closeModal(id) {
  const dlg = document.getElementById(id);
  if (dlg.open) dlg.close();
}

/* Meal Create / Edit / Photo Review Modal */
function openMealModalForCreate() {
  state.pendingReviewItems = [];
  document.getElementById('mealModalTitle').textContent = 'Registrar Refeição';
  document.getElementById('mealModalSubtitle').textContent = 'Preencha os valores nutricionais da refeição';
  document.getElementById('mealSaveBtn').textContent = 'Salvar no Diário';
  document.getElementById('mealIdInput').value = '';
  document.getElementById('mealOriginInput').value = 'manual';
  document.getElementById('mealNameInput').value = '';
  document.getElementById('mealTypeInput').value = 'Almoço';
  document.getElementById('mealTimeInput').value = getCurrentTimeString();
  document.getElementById('mealPortionsInput').value = '1';
  document.getElementById('mealCaloriesInput').value = '0';
  document.getElementById('mealProteinInput').value = '0';
  document.getElementById('mealCarbsInput').value = '0';
  document.getElementById('mealFatInput').value = '0';
  document.getElementById('mealNotesInput').value = '';
  document.getElementById('mealReviewBanner').classList.add('hidden');
  document.getElementById('mealReviewItemsBox').classList.add('hidden');
  openModal('mealModal');
}

function openMealModalForEdit(meal) {
  state.pendingReviewItems = Array.isArray(meal.itens) ? meal.itens : [];
  document.getElementById('mealModalTitle').textContent = 'Editar Refeição';
  document.getElementById('mealModalSubtitle').textContent = 'Atualize os dados registrados no diário';
  document.getElementById('mealSaveBtn').textContent = 'Atualizar Refeição';
  document.getElementById('mealIdInput').value = meal.id;
  document.getElementById('mealOriginInput').value = meal.origem || 'manual';
  document.getElementById('mealNameInput').value = meal.nome;
  document.getElementById('mealTypeInput').value = meal.tipo;
  document.getElementById('mealTimeInput').value = meal.horario || '12:00';
  document.getElementById('mealPortionsInput').value = String(meal.porcoes);
  document.getElementById('mealCaloriesInput').value = String(meal.calorias);
  document.getElementById('mealProteinInput').value = String(meal.proteinasG);
  document.getElementById('mealCarbsInput').value = String(meal.carboidratosG);
  document.getElementById('mealFatInput').value = String(meal.gordurasG);
  document.getElementById('mealNotesInput').value = meal.observacoes || '';
  document.getElementById('mealReviewBanner').classList.add('hidden');
  document.getElementById('mealReviewItemsBox').classList.add('hidden');
  openModal('mealModal');
}

function openMealModalForPhotoReview(estimate) {
  state.pendingReviewItems = Array.isArray(estimate.itens) ? estimate.itens : [];
  document.getElementById('mealModalTitle').textContent = 'Revisão Manual da Foto';
  document.getElementById('mealModalSubtitle').textContent =
    'Confira e ajuste os valores estimados antes de confirmar no diário';
  document.getElementById('mealSaveBtn').textContent = 'Confirmar e Salvar no Diário';
  document.getElementById('mealIdInput').value = '';
  document.getElementById('mealOriginInput').value = estimate.isDemo ? 'demo' : 'ia';
  document.getElementById('mealNameInput').value = estimate.nomeSugerido;
  document.getElementById('mealTypeInput').value = estimate.tipoSugerido;
  document.getElementById('mealTimeInput').value = getCurrentTimeString();
  document.getElementById('mealPortionsInput').value = String(estimate.porcoes);
  document.getElementById('mealCaloriesInput').value = String(estimate.calorias);
  document.getElementById('mealProteinInput').value = String(estimate.proteinasG);
  document.getElementById('mealCarbsInput').value = String(estimate.carboidratosG);
  document.getElementById('mealFatInput').value = String(estimate.gordurasG);
  document.getElementById('mealNotesInput').value = estimate.isDemo
    ? 'Estimado em Modo Demonstração e revisado manualmente.'
    : 'Estimado por IA e revisado manualmente.';

  const banner = document.getElementById('mealReviewBanner');
  banner.classList.remove('hidden');
  banner.classList.toggle('is-ai', !estimate.isDemo);
  document.getElementById('mealReviewBannerTitle').textContent = estimate.isDemo
    ? '⚠️ Modo Demonstração Identificável'
    : '✨ Estimativa gerada por IA';
  document.getElementById('mealReviewBannerText').textContent = estimate.aviso;

  const itemsBox = document.getElementById('mealReviewItemsBox');
  const itemsList = document.getElementById('mealReviewItemsList');
  if (state.pendingReviewItems.length > 0) {
    itemsBox.classList.remove('hidden');
    itemsList.innerHTML = state.pendingReviewItems
      .map(
        (item) =>
          `<li><strong>${escapeHtml(item.nome)}</strong> (${escapeHtml(item.porcao)}) — ${item.calorias} kcal | P: ${item.proteinasG}g, C: ${item.carboidratosG}g, G: ${item.gordurasG}g</li>`
      )
      .join('');
  } else {
    itemsBox.classList.add('hidden');
  }

  openModal('mealModal');
}

async function handleMealFormSubmit(event) {
  event.preventDefault();
  const id = document.getElementById('mealIdInput').value.trim();

  const payload = {
    nome: document.getElementById('mealNameInput').value.trim(),
    tipo: document.getElementById('mealTypeInput').value,
    data: state.selectedDate,
    horario: document.getElementById('mealTimeInput').value || getCurrentTimeString(),
    porcoes: Number(document.getElementById('mealPortionsInput').value),
    calorias: Number(document.getElementById('mealCaloriesInput').value),
    proteinasG: Number(document.getElementById('mealProteinInput').value),
    carboidratosG: Number(document.getElementById('mealCarbsInput').value),
    gordurasG: Number(document.getElementById('mealFatInput').value),
    observacoes: document.getElementById('mealNotesInput').value.trim() || undefined,
    origem: document.getElementById('mealOriginInput').value || 'manual',
    itens: state.pendingReviewItems,
  };

  try {
    if (id) {
      await apiRequest(`/api/meals/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Refeição atualizada!');
    } else {
      await apiRequest('/api/meals', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Refeição adicionada ao diário!');
    }
    closeModal('mealModal');
    await loadAllData();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function deleteMeal(id) {
  try {
    await apiRequest(`/api/meals/${encodeURIComponent(id)}`, { method: 'DELETE' });
    showToast('Refeição removida do diário.');
    await loadAllData();
  } catch (err) {
    showToast(err.message, true);
  }
}

/* Water handlers */
async function updateWater(quantidadeMl, modo = 'adicionar') {
  try {
    state.water = await apiRequest('/api/water', {
      method: 'POST',
      body: JSON.stringify({
        quantidadeMl: Number(quantidadeMl),
        data: state.selectedDate,
        modo,
      }),
    });
    renderWaterCard();
    showToast(
      modo === 'definir'
        ? `Total de água ajustado para ${state.water.totalMl} ml.`
        : `Hidratação atualizada (${state.water.totalMl} ml).`
    );
  } catch (err) {
    showToast(err.message, true);
  }
}

/* Photo Analysis handlers */
function setSelectedPhotoFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).', true);
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    state.selectedPhotoBase64 = String(reader.result || '');
    state.selectedPhotoFileName = file.name;
    document.getElementById('photoPreviewImg').src = state.selectedPhotoBase64;
    document.getElementById('photoPlaceholder').classList.add('hidden');
    document.getElementById('photoPreviewWrap').classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

function clearSelectedPhoto() {
  state.selectedPhotoBase64 = null;
  state.selectedPhotoFileName = null;
  document.getElementById('photoFileInput').value = '';
  document.getElementById('photoPreviewImg').src = '';
  document.getElementById('photoPlaceholder').classList.remove('hidden');
  document.getElementById('photoPreviewWrap').classList.add('hidden');
}

async function requestPhotoAnalysis() {
  const btn = document.getElementById('analyzePhotoBtn');
  const description = document.getElementById('photoDescriptionInput').value.trim();

  if (!state.selectedPhotoBase64 && !description) {
    showToast('Importe uma foto ou escolha um exemplo para solicitar a análise.', true);
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Analisando refeição...';
  try {
    const estimate = await apiRequest('/api/analyze-photo', {
      method: 'POST',
      body: JSON.stringify({
        imageBase64: state.selectedPhotoBase64 || undefined,
        fileName: state.selectedPhotoFileName || undefined,
        description: description || undefined,
      }),
    });
    openMealModalForPhotoReview(estimate);
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = '✨ Estimar Nutrientes da Foto';
  }
}

/* Goals & Profile modals */
function openGoalsModal() {
  if (!state.goals) return;
  document.getElementById('goalCaloriesInput').value = String(state.goals.calorias);
  document.getElementById('goalProteinInput').value = String(state.goals.proteinasG);
  document.getElementById('goalCarbsInput').value = String(state.goals.carboidratosG);
  document.getElementById('goalFatInput').value = String(state.goals.gordurasG);
  document.getElementById('goalWaterInput').value = String(state.goals.aguaMl);
  openModal('goalsModal');
}

async function handleGoalsSubmit(event) {
  event.preventDefault();
  try {
    await apiRequest('/api/goals', {
      method: 'PUT',
      body: JSON.stringify({
        calorias: Number(document.getElementById('goalCaloriesInput').value),
        proteinasG: Number(document.getElementById('goalProteinInput').value),
        carboidratosG: Number(document.getElementById('goalCarbsInput').value),
        gordurasG: Number(document.getElementById('goalFatInput').value),
        aguaMl: Number(document.getElementById('goalWaterInput').value),
      }),
    });
    closeModal('goalsModal');
    showToast('Metas nutricionais atualizadas!');
    await loadAllData();
  } catch (err) {
    showToast(err.message, true);
  }
}

function openProfileModal() {
  if (!state.profile) return;
  document.getElementById('profileNameInput').value = state.profile.nome;
  document.getElementById('profileWeightInput').value = String(state.profile.pesoKg);
  document.getElementById('profileAvatarInput').value = state.profile.avatar;
  openModal('profileModal');
}

async function handleProfileSubmit(event) {
  event.preventDefault();
  try {
    await apiRequest('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({
        nome: document.getElementById('profileNameInput').value.trim(),
        pesoKg: Number(document.getElementById('profileWeightInput').value),
        avatar: document.getElementById('profileAvatarInput').value.trim(),
      }),
    });
    closeModal('profileModal');
    showToast('Perfil atualizado!');
    await loadAllData();
  } catch (err) {
    showToast(err.message, true);
  }
}

/* Food Chat */
function appendChatBubble(text, role) {
  const list = document.getElementById('chatMessages');
  const bubble = document.createElement('div');
  bubble.className = `chat-bubble ${role === 'user' ? 'chat-user' : 'chat-bot'}`;
  bubble.textContent = text;
  list.appendChild(bubble);
  list.scrollTop = list.scrollHeight;
}

async function sendChatMessage(question) {
  const trimmed = question.trim();
  if (!trimmed) return;

  appendChatBubble(trimmed, 'user');
  const input = document.getElementById('chatInput');
  const btn = document.getElementById('chatSendBtn');
  input.value = '';
  btn.disabled = true;

  try {
    const res = await apiRequest('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message: trimmed }),
    });
    appendChatBubble(res.resposta, 'bot');
  } catch (err) {
    appendChatBubble(`Não foi possível responder agora: ${err.message}`, 'bot');
  } finally {
    btn.disabled = false;
  }
}

/* Event wiring */
function init() {
  const dateInput = document.getElementById('selectedDateInput');
  dateInput.value = state.selectedDate;

  dateInput.addEventListener('change', () => {
    if (dateInput.value) {
      state.selectedDate = dateInput.value;
      loadAllData();
    }
  });

  document.getElementById('prevDayBtn').addEventListener('click', () => {
    state.selectedDate = shiftDate(state.selectedDate, -1);
    dateInput.value = state.selectedDate;
    loadAllData();
  });

  document.getElementById('nextDayBtn').addEventListener('click', () => {
    state.selectedDate = shiftDate(state.selectedDate, 1);
    dateInput.value = state.selectedDate;
    loadAllData();
  });

  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.filter-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      state.mealFilter = tab.dataset.filter;
      renderMealsList();
    });
  });

  document.getElementById('openManualMealBtn').addEventListener('click', openMealModalForCreate);
  document.getElementById('openPhotoModalBtn').addEventListener('click', () => {
    document.getElementById('photoDropZone').scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('photoFileInput').click();
  });

  document.getElementById('openGoalsBtn').addEventListener('click', openGoalsModal);
  document.getElementById('openProfileBtn').addEventListener('click', openProfileModal);

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.getElementById('mealForm').addEventListener('submit', handleMealFormSubmit);
  document.getElementById('goalsForm').addEventListener('submit', handleGoalsSubmit);
  document.getElementById('profileForm').addEventListener('submit', handleProfileSubmit);

  document.querySelectorAll('[data-water-add]').forEach((btn) => {
    btn.addEventListener('click', () => updateWater(Number(btn.dataset.waterAdd), 'adicionar'));
  });

  document.getElementById('waterCustomForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = Number(document.getElementById('waterCustomInput').value);
    const mode = document.getElementById('waterModeSelect').value;
    if (!Number.isFinite(amount) || amount < 0) {
      showToast('Informe um valor de água válido e não negativo.', true);
      return;
    }
    updateWater(amount, mode);
    document.getElementById('waterCustomInput').value = '';
  });

  // Photo dropzone
  const dropZone = document.getElementById('photoDropZone');
  const fileInput = document.getElementById('photoFileInput');
  dropZone.addEventListener('click', (e) => {
    if (e.target.id !== 'clearPhotoBtn') {
      fileInput.click();
    }
  });
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', () => {
    if (fileInput.files?.[0]) {
      setSelectedPhotoFile(fileInput.files[0]);
    }
  });
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer?.files?.[0]) {
      setSelectedPhotoFile(e.dataTransfer.files[0]);
    }
  });

  document.getElementById('clearPhotoBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    clearSelectedPhoto();
  });

  document.querySelectorAll('[data-sample-desc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('photoDescriptionInput').value = btn.dataset.sampleDesc;
      requestPhotoAnalysis();
    });
  });

  document.getElementById('analyzePhotoBtn').addEventListener('click', requestPhotoAnalysis);

  // Avatar choices
  document.querySelectorAll('.avatar-choice').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('profileAvatarInput').value = btn.dataset.avatar;
    });
  });

  // Chat
  document.getElementById('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatMessage(document.getElementById('chatInput').value);
  });

  document.querySelectorAll('[data-chat-q]').forEach((btn) => {
    btn.addEventListener('click', () => sendChatMessage(btn.dataset.chatQ));
  });

  loadAllData();
}

init();
