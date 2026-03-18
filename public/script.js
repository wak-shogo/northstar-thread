const state = {
  strategies: [],
  selectedStrategyId: null
};

const strategyList = document.getElementById("strategyList");
const heroSection = document.getElementById("heroSection");
const board = document.getElementById("board");
const modal = document.getElementById("modal");
const modalForm = document.getElementById("modalForm");
const modalTitle = document.getElementById("modalTitle");
const modalEyebrow = document.getElementById("modalEyebrow");
const fieldTemplate = document.getElementById("fieldTemplate");

document.getElementById("addStrategyButton").addEventListener("click", () => {
  openEntityModal("strategy", null, { mode: "create" });
});

document.getElementById("closeModalButton").addEventListener("click", closeModal);
modal.addEventListener("click", (event) => {
  if (event.target.dataset.closeModal === "true") {
    closeModal();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
  }
});

function api(path, options) {
  return fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  }).then(async (response) => {
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || "Request failed");
    }
    if (response.status === 204) {
      return null;
    }
    return response.json();
  });
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function progressBar(value) {
  const safe = Math.max(0, Math.min(100, Number(value || 0)));
  return `
    <div class="progress-wrap">
      <div class="progress-track">
        <div class="progress-fill" style="width: ${safe}%"></div>
      </div>
    </div>
  `;
}

function statusChip(text) {
  return `<span class="chip">${escapeHtml(text)}</span>`;
}

function getSelectedStrategy() {
  return state.strategies.find((strategy) => strategy.id === state.selectedStrategyId) || state.strategies[0] || null;
}

async function loadTree() {
  const payload = await api("/api/tree");
  state.strategies = payload.strategies;
  if (!state.selectedStrategyId && state.strategies.length) {
    state.selectedStrategyId = state.strategies[0].id;
  }
  if (state.selectedStrategyId && !state.strategies.some((strategy) => strategy.id === state.selectedStrategyId)) {
    state.selectedStrategyId = state.strategies[0] ? state.strategies[0].id : null;
  }
  render();
}

function render() {
  renderStrategyList();
  renderHero();
  renderBoard();
}

function renderStrategyList() {
  if (!state.strategies.length) {
    strategyList.innerHTML = `<div class="empty-state">Main Line を追加してください。</div>`;
    return;
  }

  strategyList.innerHTML = state.strategies
    .map((strategy) => {
      const activeClass = strategy.id === state.selectedStrategyId ? "active" : "";
      return `
        <button type="button" class="strategy-pill ${activeClass}" data-select-strategy="${strategy.id}">
          <h3>${escapeHtml(strategy.title)}</h3>
          <p>${escapeHtml(strategy.metric || "Metric not set")}</p>
          <div class="pill-meta">
            <span>${escapeHtml(strategy.horizon || "No horizon")}</span>
            <span>${strategy.progress}%</span>
          </div>
        </button>
      `;
    })
    .join("");

  strategyList.querySelectorAll("[data-select-strategy]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedStrategyId = Number(button.dataset.selectStrategy);
      render();
    });
  });
}

function renderHero() {
  const strategy = getSelectedStrategy();
  if (!strategy) {
    heroSection.innerHTML = `
      <div class="empty-state">
        <p>方針線、顧客ニーズ、施策、進捗をここに集約できます。</p>
      </div>
    `;
    return;
  }

  heroSection.innerHTML = `
    <div class="hero-copy">
      <p class="eyebrow">Main Line</p>
      <h2>${escapeHtml(strategy.title)}</h2>
      <p>${escapeHtml(strategy.summary)}</p>
      <div class="meta-row">
        ${statusChip(strategy.status)}
        ${statusChip(strategy.horizon || "No horizon")}
        ${statusChip(strategy.metric || "No metric")}
      </div>
      ${progressBar(strategy.progress)}
      <div class="hero-actions">
        <button class="secondary-button" type="button" data-add-need="${strategy.id}">+ Need</button>
        <button class="ghost-button" type="button" data-edit-strategy="${strategy.id}">Edit</button>
        <button class="danger-button" type="button" data-delete-strategy="${strategy.id}">Delete</button>
      </div>
    </div>
    <div class="hero-stats">
      <div class="stat-card">
        <p class="stat-label">Needs</p>
        <p class="stat-value">${strategy.needs.length}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">Initiatives</p>
        <p class="stat-value">${strategy.needs.reduce((sum, need) => sum + need.initiatives.length, 0)}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">Tasks</p>
        <p class="stat-value">${strategy.needs.reduce((sum, need) => sum + need.initiatives.reduce((count, initiative) => count + initiative.tasks.length, 0), 0)}</p>
      </div>
      <div class="stat-card">
        <p class="stat-label">Progress</p>
        <p class="stat-value">${strategy.progress}%</p>
      </div>
    </div>
  `;

  heroSection.querySelector("[data-add-need]").addEventListener("click", () => {
    openEntityModal("need", null, { mode: "create", strategyId: strategy.id });
  });
  heroSection.querySelector("[data-edit-strategy]").addEventListener("click", () => {
    openEntityModal("strategy", strategy, { mode: "edit" });
  });
  heroSection.querySelector("[data-delete-strategy]").addEventListener("click", async () => {
    if (!confirm("この Main Line を削除しますか？")) {
      return;
    }
    await api(`/api/strategies/${strategy.id}`, { method: "DELETE" });
    await loadTree();
  });
}

function renderBoard() {
  const strategy = getSelectedStrategy();
  if (!strategy) {
    board.innerHTML = "";
    return;
  }

  if (!strategy.needs.length) {
    board.innerHTML = `
      <div class="empty-state">
        <p>この Main Line に顧客ニーズを追加してください。</p>
      </div>
    `;
    return;
  }

  board.innerHTML = `
    <div class="thread-column">
      ${strategy.needs
        .map((need) => {
          return `
            <article class="thread-card">
              <p class="eyebrow">Need</p>
              <h3>${escapeHtml(need.title)}</h3>
              <p>${escapeHtml(need.evidence)}</p>
              <div class="meta-row">
                ${statusChip(`Priority: ${need.priority}`)}
                ${statusChip(need.impact || "Impact not set")}
                ${statusChip(`${need.progress}%`)}
              </div>
              ${progressBar(need.progress)}
              <div class="card-actions">
                <button class="secondary-button" type="button" data-add-initiative="${need.id}">+ Initiative</button>
                <button class="ghost-button" type="button" data-edit-need="${need.id}">Edit</button>
                <button class="danger-button" type="button" data-delete-need="${need.id}">Delete</button>
              </div>
              <div class="initiative-list">
                ${
                  need.initiatives.length
                    ? need.initiatives
                        .map((initiative) => {
                          return `
                            <section class="initiative-card">
                              <p class="eyebrow">Initiative / Spec</p>
                              <h4>${escapeHtml(initiative.title)}</h4>
                              <p>${escapeHtml(initiative.spec)}</p>
                              <div class="meta-row">
                                ${statusChip(initiative.status)}
                                ${statusChip(initiative.owner || "Owner not set")}
                                ${statusChip(initiative.target_date || "No target")}
                              </div>
                              ${progressBar(initiative.progress)}
                              <div class="card-actions">
                                <button class="secondary-button" type="button" data-add-task="${initiative.id}">+ Task</button>
                                <button class="ghost-button" type="button" data-edit-initiative="${initiative.id}">Edit</button>
                                <button class="danger-button" type="button" data-delete-initiative="${initiative.id}">Delete</button>
                              </div>
                              <div class="task-list">
                                ${
                                  initiative.tasks.length
                                    ? initiative.tasks
                                        .map((task) => {
                                          return `
                                            <div class="task-card">
                                              <p class="eyebrow">Progress Task</p>
                                              <h5>${escapeHtml(task.title)}</h5>
                                              <p>${escapeHtml(task.note)}</p>
                                              <div class="meta-row">
                                                ${statusChip(task.status)}
                                                ${statusChip(task.owner || "Owner not set")}
                                                ${statusChip(`${task.progress}%`)}
                                              </div>
                                              ${progressBar(task.progress)}
                                              <div class="card-actions">
                                                <button class="ghost-button" type="button" data-edit-task="${task.id}">Edit</button>
                                                <button class="danger-button" type="button" data-delete-task="${task.id}">Delete</button>
                                              </div>
                                            </div>
                                          `;
                                        })
                                        .join("")
                                    : `<div class="empty-state">Task を追加すると進捗が見える化されます。</div>`
                                }
                              </div>
                            </section>
                          `;
                        })
                        .join("")
                    : `<div class="empty-state">Initiative / Spec を追加してください。</div>`
                }
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;

  board.querySelectorAll("[data-add-initiative]").forEach((button) => {
    button.addEventListener("click", () => openEntityModal("initiative", null, { mode: "create", needId: Number(button.dataset.addInitiative) }));
  });
  board.querySelectorAll("[data-add-task]").forEach((button) => {
    button.addEventListener("click", () => openEntityModal("task", null, { mode: "create", initiativeId: Number(button.dataset.addTask) }));
  });
  board.querySelectorAll("[data-edit-need]").forEach((button) => {
    const need = findNeedById(Number(button.dataset.editNeed));
    button.addEventListener("click", () => openEntityModal("need", need, { mode: "edit" }));
  });
  board.querySelectorAll("[data-edit-initiative]").forEach((button) => {
    const initiative = findInitiativeById(Number(button.dataset.editInitiative));
    button.addEventListener("click", () => openEntityModal("initiative", initiative, { mode: "edit" }));
  });
  board.querySelectorAll("[data-edit-task]").forEach((button) => {
    const task = findTaskById(Number(button.dataset.editTask));
    button.addEventListener("click", () => openEntityModal("task", task, { mode: "edit" }));
  });
  board.querySelectorAll("[data-delete-need]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("この Need を削除しますか？")) {
        return;
      }
      await api(`/api/needs/${button.dataset.deleteNeed}`, { method: "DELETE" });
      await loadTree();
    });
  });
  board.querySelectorAll("[data-delete-initiative]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("この Initiative を削除しますか？")) {
        return;
      }
      await api(`/api/initiatives/${button.dataset.deleteInitiative}`, { method: "DELETE" });
      await loadTree();
    });
  });
  board.querySelectorAll("[data-delete-task]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("この Task を削除しますか？")) {
        return;
      }
      await api(`/api/tasks/${button.dataset.deleteTask}`, { method: "DELETE" });
      await loadTree();
    });
  });
}

function findNeedById(id) {
  for (const strategy of state.strategies) {
    const found = strategy.needs.find((need) => need.id === id);
    if (found) {
      return found;
    }
  }
  return null;
}

function findInitiativeById(id) {
  for (const strategy of state.strategies) {
    for (const need of strategy.needs) {
      const found = need.initiatives.find((initiative) => initiative.id === id);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

function findTaskById(id) {
  for (const strategy of state.strategies) {
    for (const need of strategy.needs) {
      for (const initiative of need.initiatives) {
        const found = initiative.tasks.find((task) => task.id === id);
        if (found) {
          return found;
        }
      }
    }
  }
  return null;
}

function createField({ name, label, type = "text", value = "", options = [] }) {
  const fragment = fieldTemplate.content.cloneNode(true);
  const wrapper = fragment.querySelector(".field");
  const labelNode = fragment.querySelector(".field-label");
  labelNode.textContent = label;

  let control;
  if (type === "textarea") {
    control = document.createElement("textarea");
    control.className = "field-input";
  } else if (type === "select") {
    control = document.createElement("select");
    control.className = "field-input";
    options.forEach((option) => {
      const optionNode = document.createElement("option");
      optionNode.value = option.value;
      optionNode.textContent = option.label;
      if (String(option.value) === String(value)) {
        optionNode.selected = true;
      }
      control.appendChild(optionNode);
    });
  } else {
    control = fragment.querySelector(".field-input");
    control.type = type;
    control.value = value || "";
  }

  if (type === "textarea") {
    control.value = value || "";
  }

  control.name = name;
  wrapper.replaceChild(control, wrapper.querySelector(".field-input"));
  return wrapper;
}

function openEntityModal(type, entity, context) {
  modal.classList.remove("hidden");
  modalForm.innerHTML = "";

  const mode = context.mode;
  const isCreate = mode === "create";
  modalEyebrow.textContent = isCreate ? "Create" : "Edit";
  modalTitle.textContent = `${isCreate ? "Add" : "Edit"} ${type}`;

  const fields = [];

  if (type === "strategy") {
    fields.push(
      createField({ name: "title", label: "Title", value: entity && entity.title }),
      createField({ name: "summary", label: "Summary", type: "textarea", value: entity && entity.summary }),
      createField({ name: "metric", label: "Metric", value: entity && entity.metric }),
      createField({ name: "horizon", label: "Horizon", value: entity && entity.horizon }),
      createField({
        name: "status",
        label: "Status",
        type: "select",
        value: entity && entity.status,
        options: [
          { value: "draft", label: "Draft" },
          { value: "active", label: "Active" },
          { value: "watch", label: "Watch" },
          { value: "done", label: "Done" }
        ]
      })
    );
  }

  if (type === "need") {
    fields.push(
      createField({ name: "title", label: "Customer Need", value: entity && entity.title }),
      createField({ name: "evidence", label: "Evidence", type: "textarea", value: entity && entity.evidence }),
      createField({ name: "impact", label: "Impact", value: entity && entity.impact }),
      createField({
        name: "priority",
        label: "Priority",
        type: "select",
        value: entity && entity.priority,
        options: [
          { value: "high", label: "High" },
          { value: "medium", label: "Medium" },
          { value: "low", label: "Low" }
        ]
      })
    );
  }

  if (type === "initiative") {
    fields.push(
      createField({ name: "title", label: "Initiative / Spec", value: entity && entity.title }),
      createField({ name: "spec", label: "Specification", type: "textarea", value: entity && entity.spec }),
      createField({ name: "owner", label: "Owner", value: entity && entity.owner }),
      createField({ name: "targetDate", label: "Target Date", type: "date", value: entity && entity.target_date }),
      createField({
        name: "status",
        label: "Status",
        type: "select",
        value: entity && entity.status,
        options: [
          { value: "planned", label: "Planned" },
          { value: "in_progress", label: "In Progress" },
          { value: "blocked", label: "Blocked" },
          { value: "done", label: "Done" }
        ]
      }),
      createField({ name: "progress", label: "Progress %", type: "number", value: entity && entity.progress })
    );
  }

  if (type === "task") {
    fields.push(
      createField({ name: "title", label: "Task", value: entity && entity.title }),
      createField({ name: "note", label: "Note", type: "textarea", value: entity && entity.note }),
      createField({ name: "owner", label: "Owner", value: entity && entity.owner }),
      createField({
        name: "status",
        label: "Status",
        type: "select",
        value: entity && entity.status,
        options: [
          { value: "todo", label: "Todo" },
          { value: "doing", label: "Doing" },
          { value: "blocked", label: "Blocked" },
          { value: "done", label: "Done" }
        ]
      }),
      createField({ name: "progress", label: "Progress %", type: "number", value: entity && entity.progress })
    );
  }

  fields.forEach((field) => modalForm.appendChild(field));

  const actions = document.createElement("div");
  actions.className = "modal-actions";
  actions.innerHTML = `
    <button class="primary-button" type="submit">${isCreate ? "Create" : "Save"}</button>
    <button class="ghost-button" type="button" id="cancelButton">Cancel</button>
  `;
  modalForm.appendChild(actions);

  actions.querySelector("#cancelButton").addEventListener("click", closeModal);

  modalForm.onsubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(modalForm);
    const payload = Object.fromEntries(formData.entries());

    if (type === "strategy") {
      if (isCreate) {
        await api("/api/strategies", { method: "POST", body: JSON.stringify(payload) });
      } else {
        await api(`/api/strategies/${entity.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      }
    }

    if (type === "need") {
      if (isCreate) {
        payload.strategyId = context.strategyId;
        await api("/api/needs", { method: "POST", body: JSON.stringify(payload) });
      } else {
        await api(`/api/needs/${entity.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      }
    }

    if (type === "initiative") {
      if (isCreate) {
        payload.needId = context.needId;
        await api("/api/initiatives", { method: "POST", body: JSON.stringify(payload) });
      } else {
        await api(`/api/initiatives/${entity.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      }
    }

    if (type === "task") {
      if (isCreate) {
        payload.initiativeId = context.initiativeId;
        await api("/api/tasks", { method: "POST", body: JSON.stringify(payload) });
      } else {
        await api(`/api/tasks/${entity.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      }
    }

    closeModal();
    await loadTree();
  };
}

function closeModal() {
  modal.classList.add("hidden");
  modalForm.onsubmit = null;
}

loadTree().catch((error) => {
  console.error(error);
  heroSection.innerHTML = `<div class="empty-state">Failed to load.</div>`;
});
