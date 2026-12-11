const STORAGE_KEY = "happyhelpers-schedule-v1";

const defaultState = {
  calendars: [
    { id: "personal", name: "Personal", color: "#7357e8", visible: true },
    { id: "work", name: "Work", color: "#3984e7", visible: true },
    { id: "school", name: "School", color: "#27a98b", visible: true },
    { id: "groceries", name: "Groceries", color: "#e79b39", visible: true },
  ],
  events: [],
  hiddenCalendars: [],
  people: [
    { id: "sam", name: "Sam Rivera", initials: "SR", color: "#e89bb1" },
    { id: "maya", name: "Maya Chen", initials: "MC", color: "#7eb7e8" },
    { id: "alex", name: "Alex Morgan", initials: "AM", color: "#79c9ad" },
  ],
  messages: [
    { id: "msg-1", personId: "sam", from: "them", text: "Want to study for the project review together?", time: "9:32 AM" },
  ],
  shares: [],
  settings: {
    brightness: 100,
    compact: false,
    emailNotifications: false,
    notificationEmail: "",
    reminder: "daily",
    weekStart: 0,
  },
};

let state = loadState();
let currentDate = new Date();
let currentView = "assignments";
let searchQuery = "";
let assignmentFilter = "all";
const ACCOUNTS_KEY = "happyhelpers-accounts-v1";
const SESSION_KEY = "happyhelpers-session-v1";
let currentAccount = getCurrentAccount();

const calendarView = document.querySelector("#calendarView");
const taskView = document.querySelector("#taskView");
const viewTitle = document.querySelector("#viewTitle");

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(getStateStorageKey()));
    if (stored && Array.isArray(stored.calendars) && Array.isArray(stored.events)) {
      return {
        ...structuredClone(defaultState),
        ...stored,
        people: Array.isArray(stored.people) ? stored.people : structuredClone(defaultState.people),
        messages: Array.isArray(stored.messages) ? stored.messages : [],
        shares: Array.isArray(stored.shares) ? stored.shares : [],
        hiddenCalendars: Array.isArray(stored.hiddenCalendars) ? stored.hiddenCalendars : [],
        settings: { ...structuredClone(defaultState.settings), ...(stored.settings || {}) },
      };
    }
  } catch (error) {
    console.warn("Could not load saved schedule", error);
  }
  return structuredClone(defaultState);
}

function saveState() {
  localStorage.setItem(getStateStorageKey(), JSON.stringify(state));
}

function getStateStorageKey() {
  return currentAccount ? `${STORAGE_KEY}:${currentAccount.id}` : STORAGE_KEY;
}

function getAccounts() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY)) || [];
  } catch (error) {
    console.warn("Could not load accounts", error);
    return [];
  }
}

function getCurrentAccount() {
  try {
    const accountId = sessionStorage.getItem(SESSION_KEY);
    return getAccounts().find((account) => account.id === accountId) || null;
  } catch (error) {
    return null;
  }
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function toLocalInputValue(date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

function sameDay(a, b) {
  return dateKey(a) === dateKey(b);
}

function calendarName(calendarId) {
  return state.calendars.find((item) => item.id === calendarId)?.name || "Personal";
}

function calendarColor(calendarId) {
  return state.calendars.find((item) => item.id === calendarId)?.color || "#7357e8";
}

function isVisible(calendarId) {
  return !state.hiddenCalendars.includes(calendarId);
}

function seedDemoEvents() {
  if (state.events.length) return;
  const base = startOfDay(new Date());
  const add = (title, calendarId, dayOffset, hour, duration = 60, notes = "", task = false) => {
    const start = new Date(base);
    start.setDate(start.getDate() + dayOffset);
    start.setHours(hour, 0, 0, 0);
    const end = new Date(start.getTime() + duration * 60000);
    state.events.push({
      id: uid("event"),
      title,
      calendarId,
      start: start.toISOString(),
      end: end.toISOString(),
      notes,
      reminder: 30,
      task,
      completed: false,
    });
  };

  add("Team stand-up", "work", 0, 9, 30, "Weekly design team check-in");
  add("Project review", "work", 2, 14, 90, "Review sprint deliverables", true);
  add("Math class", "school", 1, 10, 60, "Room 204");
  add("Library study", "school", 4, 15, 120, "Bring research notes", true);
  add("Grocery shopping", "groceries", 5, 17, 60, "Fruit, milk, eggs, rice", true);
  add("Dinner with Sam", "personal", 6, 19, 120, "Meet at the neighborhood cafe");
  saveState();
}

function renderCalendarFilters() {
  const container = document.querySelector("#calendarFilters");
  container.innerHTML = state.calendars.map((calendar) => `
    <button class="calendar-filter ${isVisible(calendar.id) ? "" : "hidden-calendar"}" type="button" data-calendar-id="${calendar.id}" style="--dot:${calendar.color}">
      <span class="calendar-dot"></span>
      <span>${escapeHtml(calendar.name)}</span>
    </button>
  `).join("");
  container.querySelectorAll("[data-calendar-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.calendarId;
      state.hiddenCalendars = isVisible(id)
        ? [...state.hiddenCalendars, id]
        : state.hiddenCalendars.filter((item) => item !== id);
      saveState();
      render();
    });
  });
  document.querySelector("#eventCalendar").innerHTML = state.calendars.map((calendar) =>
    `<option value="${calendar.id}">${escapeHtml(calendar.name)}</option>`
  ).join("");
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function visibleEvents() {
  return state.events.filter((event) => {
    if (!isVisible(event.calendarId)) return false;
    if (!searchQuery) return true;
    return `${event.title} ${event.notes || ""} ${calendarName(event.calendarId)}`
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
  });
}

function render() {
  renderCalendarFilters();
  document.querySelectorAll("[data-nav]").forEach((button) => {
    const navView = currentView === "assignments" || currentView === "calendar" || currentView === "month" || currentView === "week" || currentView === "day"
      ? (currentView === "assignments" ? "assignments" : "calendar")
      : currentView;
    button.classList.toggle("active", button.dataset.nav === navView);
  });
  if (currentView === "assignments") {
    calendarView.classList.add("hidden");
    taskView.classList.remove("hidden");
    viewTitle.textContent = "Assignments";
    document.querySelector("#todayButton").classList.add("hidden");
    document.querySelector("#previousButton").classList.add("hidden");
    document.querySelector("#nextButton").classList.add("hidden");
    document.querySelector("#viewSelect").classList.add("hidden");
    document.querySelector("#shareButton").classList.remove("hidden");
    renderTasks();
  } else if (currentView === "messages") {
    calendarView.classList.add("hidden");
    taskView.classList.remove("hidden");
    viewTitle.textContent = "Messages";
    document.querySelector("#todayButton").classList.add("hidden");
    document.querySelector("#previousButton").classList.add("hidden");
    document.querySelector("#nextButton").classList.add("hidden");
    document.querySelector("#viewSelect").classList.add("hidden");
    document.querySelector("#shareButton").classList.add("hidden");
    renderMessages();
  } else {
    calendarView.classList.remove("hidden");
    taskView.classList.add("hidden");
    document.querySelector("#shareButton").classList.remove("hidden");
    document.querySelector("#todayButton").classList.remove("hidden");
    document.querySelector("#previousButton").classList.remove("hidden");
    document.querySelector("#nextButton").classList.remove("hidden");
    document.querySelector("#viewSelect").classList.remove("hidden");
    if (currentView === "month") renderMonth();
    if (currentView === "week") renderWeek();
    if (currentView === "day") renderDay();
  }
  document.querySelector("#taskCount").textContent = state.events.filter((event) => event.task && !event.completed).length;
  document.querySelector("#messageCount").textContent = state.messages.length ? String(state.messages.length) : "";
}

function monthTitle() {
  return currentDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function renderMonth() {
  viewTitle.textContent = monthTitle();
  const first = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const weekStart = state.settings?.weekStart || 0;
  const start = addDays(first, -((first.getDay() - weekStart + 7) % 7));
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const orderedWeekdays = [...weekdayNames.slice(weekStart), ...weekdayNames.slice(0, weekStart)];
  const events = visibleEvents();
  let html = `<div class="weekday-row">${orderedWeekdays.map((name) => `<span>${name}</span>`).join("")}</div>`;
  html += `<div class="month-grid-wrap"><div class="month-grid">`;
  for (let index = 0; index < 42; index++) {
    const day = addDays(start, index);
    const dayEvents = events.filter((event) => sameDay(new Date(event.start), day));
    const outside = day.getMonth() !== currentDate.getMonth();
    html += `
      <div class="month-cell ${outside ? "outside" : ""} ${sameDay(day, new Date()) ? "today" : ""}" data-date="${dateKey(day)}">
        <span class="day-number">${day.getDate()}</span>
        ${dayEvents.slice(0, 4).map((event) => `
          <button class="month-event" type="button" data-event-id="${event.id}" style="--event-color:${calendarColor(event.calendarId)}" title="${escapeHtml(event.title)}">
            ${escapeHtml(event.title)}
          </button>
        `).join("")}
      </div>
    `;
  }
  html += "</div></div>";
  calendarView.innerHTML = html;
  addGridListeners();
}

function renderWeek() {
  viewTitle.textContent = `Week of ${currentDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
  const weekStart = state.settings?.weekStart || 0;
  const start = addDays(currentDate, -((currentDate.getDay() - weekStart + 7) % 7));
  calendarView.innerHTML = renderTimedGrid(start, 7);
  addGridListeners();
}

function renderDay() {
  viewTitle.textContent = currentDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  calendarView.innerHTML = renderTimedGrid(currentDate, 1);
  addGridListeners();
}

function renderTimedGrid(start, dayCount) {
  const days = Array.from({ length: dayCount }, (_, index) => addDays(start, index));
  const events = visibleEvents();
  const headerClass = dayCount === 1 ? "week-header day-header" : "week-header";
  const bodyClass = dayCount === 1 ? "week-body day-body" : "week-body";
  let html = `<div class="${headerClass}"><div class="time-gutter"></div>`;
  days.forEach((day) => {
    html += `<div class="week-day ${sameDay(day, new Date()) ? "today" : ""}">
      ${day.toLocaleDateString(undefined, { weekday: "short" })}
      <strong>${day.getDate()}</strong>
    </div>`;
  });
  html += `</div><div class="${bodyClass}"><div class="time-column">`;
  for (let hour = 0; hour < 24; hour++) {
    const label = hour === 0 ? "12 AM" : hour < 12 ? `${hour} AM` : hour === 12 ? "12 PM" : `${hour - 12} PM`;
    html += `<div class="time-label">${label}</div>`;
  }
  html += "</div>";
  days.forEach((day) => {
    html += `<div class="day-column" data-date="${dateKey(day)}">`;
    events.filter((event) => sameDay(new Date(event.start), day)).forEach((event) => {
      const startDate = new Date(event.start);
      const endDate = new Date(event.end);
      const top = (startDate.getHours() * 60 + startDate.getMinutes()) * (48 / 60);
      const duration = Math.max(30, (endDate - startDate) / 60000 * (48 / 60));
      html += `<button class="week-event" type="button" data-event-id="${event.id}" style="--event-color:${calendarColor(event.calendarId)};top:${top}px;height:${duration}px">
        <strong>${escapeHtml(event.title)}</strong>
        <small>${formatTime(startDate)}${endDate ? ` - ${formatTime(endDate)}` : ""}</small>
      </button>`;
    });
    html += "</div>";
  });
  html += "</div>";
  return `<div class="${dayCount === 1 ? "day-grid" : "week-grid"}">${html}</div>`;
}

function formatTime(date) {
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function addGridListeners() {
  calendarView.querySelectorAll("[data-event-id]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      openEventModal(state.events.find((item) => item.id === button.dataset.eventId));
    });
  });
  calendarView.querySelectorAll(".month-cell").forEach((cell) => {
    cell.addEventListener("dblclick", () => openEventModal(null, `${cell.dataset.date}T09:00`));
    cell.addEventListener("click", (event) => {
      if (event.target === cell || event.target.classList.contains("day-number")) openEventModal(null, `${cell.dataset.date}T09:00`);
    });
  });
  calendarView.querySelectorAll(".day-column").forEach((column) => {
    column.addEventListener("dblclick", (event) => {
      const rect = column.getBoundingClientRect();
      const minutes = Math.round(((event.clientY - rect.top) / 48) * 60 / 30) * 30;
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;
      openEventModal(null, `${column.dataset.date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    });
  });
}

let selectedMessagePersonId = "sam";

function renderMessages() {
  const activePerson = state.people.find((person) => person.id === selectedMessagePersonId) || state.people[0];
  const personMessages = state.messages.filter((message) => message.personId === activePerson.id);

  taskView.innerHTML = `
    <div class="messages-layout">
      <aside class="conversation-list">
        <div class="conversation-heading">
          <div>
            <h2>Messages</h2>
            <p>${state.people.length} people</p>
          </div>
          <button class="icon-button" id="newMessageButton" type="button" aria-label="New message">+</button>
        </div>
        <div class="conversation-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
          <input id="conversationSearch" type="search" placeholder="Search people" aria-label="Search people" />
        </div>
        <div class="people-list">
          ${state.people.map((person) => {
            const latest = state.messages.filter((message) => message.personId === person.id).at(-1);
            return `
              <button class="person-row ${person.id === activePerson.id ? "active" : ""}" type="button" data-person-id="${person.id}">
                <span class="person-avatar" style="--avatar-color:${person.color}">${escapeHtml(person.initials)}</span>
                <span class="person-copy">
                  <strong>${escapeHtml(person.name)}</strong>
                  <small>${latest ? escapeHtml(latest.text) : "Start a conversation"}</small>
                </span>
              </button>
            `;
          }).join("")}
        </div>
      </aside>
      <section class="conversation-panel">
        <header class="conversation-header">
          <span class="person-avatar" style="--avatar-color:${activePerson.color}">${escapeHtml(activePerson.initials)}</span>
          <div>
            <strong>${escapeHtml(activePerson.name)}</strong>
            <small>Available</small>
          </div>
        </header>
        <div class="message-thread" id="messageThread">
          ${personMessages.length ? personMessages.map((message) => `
            <div class="message-bubble ${message.from === "me" ? "mine" : "theirs"}">
              <p>${escapeHtml(message.text)}</p>
              <small>${escapeHtml(message.time)}</small>
            </div>
          `).join("") : `<div class="empty-thread"><strong>Say hello to ${escapeHtml(activePerson.name)}</strong><span>Plan together, share updates, and keep your calendar organized.</span></div>`}
        </div>
        <form class="message-composer" id="messageForm">
          <input id="messageInput" type="text" placeholder="Write a message..." autocomplete="off" required />
          <button class="primary-button" type="submit">Send</button>
        </form>
      </section>
    </div>
  `;

  taskView.querySelectorAll("[data-person-id]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedMessagePersonId = button.dataset.personId;
      renderMessages();
    });
  });
  document.querySelector("#newMessageButton").addEventListener("click", () => {
    document.querySelector("#conversationSearch").focus();
  });
  document.querySelector("#conversationSearch").addEventListener("input", (event) => {
    const query = event.target.value.toLowerCase();
    taskView.querySelectorAll(".person-row").forEach((row) => {
      const person = state.people.find((item) => item.id === row.dataset.personId);
      row.classList.toggle("hidden", !person.name.toLowerCase().includes(query));
    });
  });
  document.querySelector("#messageForm").onsubmit = (event) => {
    event.preventDefault();
    const input = document.querySelector("#messageInput");
    const text = input.value.trim();
    if (!text) return;
    state.messages.push({
      id: uid("message"),
      personId: activePerson.id,
      from: "me",
      text,
      time: new Date().toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
    });
    saveState();
    render();
  };
  const thread = document.querySelector("#messageThread");
  thread.scrollTop = thread.scrollHeight;
}

function renderTasks() {
  const tasks = state.events.filter((event) => event.task).sort((a, b) => new Date(a.start) - new Date(b.start));
  const filtered = tasks.filter((task) => {
    if (assignmentFilter === "school") return task.calendarId === "school";
    if (assignmentFilter === "work") return task.calendarId === "work";
    return true;
  });
  const openTasks = filtered.filter((task) => !task.completed);
  const completedTasks = filtered.filter((task) => task.completed);
  const totalOpen = tasks.filter((task) => !task.completed).length;
  const dueToday = tasks.filter((task) => !task.completed && sameDay(new Date(task.end), new Date())).length;
  const overdue = tasks.filter((task) => !task.completed && new Date(task.end) < new Date()).length;

  const renderCard = (task) => {
    const due = new Date(task.end);
    const overdueClass = !task.completed && due < new Date() ? "overdue" : "";
    return `
      <div class="assignment-card ${task.completed ? "completed" : ""}" data-card-id="${task.id}">
        <input class="assignment-checkbox" type="checkbox" data-task-id="${task.id}" ${task.completed ? "checked" : ""} aria-label="Complete ${escapeHtml(task.title)}" />
        <div class="assignment-copy">
          <strong class="assignment-title">${escapeHtml(task.title)}</strong>
          <div class="assignment-meta">
            <span class="assignment-category" style="--category-color:${calendarColor(task.calendarId)}">${escapeHtml(calendarName(task.calendarId))}</span>
            ${task.notes ? `<span>${escapeHtml(task.notes)}</span>` : ""}
          </div>
        </div>
        <span class="assignment-date ${overdueClass}">${due.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
      </div>
    `;
  };

  taskView.innerHTML = `
    <div class="assignment-header">
      <div>
        <h2>Assignments</h2>
        <p>Stay ahead of homework and work deadlines.</p>
      </div>
      <button class="primary-button" id="addAssignmentButton" type="button"><span>+</span> New assignment</button>
    </div>
    <div class="assignment-stats">
      <div class="assignment-stat"><strong>${totalOpen}</strong><span>Open assignments</span></div>
      <div class="assignment-stat"><strong>${dueToday}</strong><span>Due today</span></div>
      <div class="assignment-stat"><strong>${overdue}</strong><span>Past due</span></div>
    </div>
    <div class="assignment-filters" role="tablist" aria-label="Assignment filter">
      <button class="assignment-filter ${assignmentFilter === "all" ? "active" : ""}" type="button" data-assignment-filter="all">All</button>
      <button class="assignment-filter ${assignmentFilter === "school" ? "active" : ""}" type="button" data-assignment-filter="school">Homework</button>
      <button class="assignment-filter ${assignmentFilter === "work" ? "active" : ""}" type="button" data-assignment-filter="work">Work</button>
    </div>
    <div class="assignment-columns">
      <div class="assignment-column">
        <div class="assignment-column-heading">In progress <span>${openTasks.length}</span></div>
        ${openTasks.length ? openTasks.map(renderCard).join("") : `<div class="assignment-card"><div class="assignment-copy"><strong class="assignment-title">Nothing due</strong><div class="assignment-meta"><span>You are all caught up.</span></div></div></div>`}
      </div>
      <div class="assignment-column">
        <div class="assignment-column-heading">Completed <span>${completedTasks.length}</span></div>
        ${completedTasks.length ? completedTasks.map(renderCard).join("") : `<div class="assignment-card"><div class="assignment-copy"><strong class="assignment-title">No completed assignments</strong><div class="assignment-meta"><span>Finished work will appear here.</span></div></div></div>`}
      </div>
    </div>
  `;

  document.querySelector("#addAssignmentButton").addEventListener("click", () => openEventModal());
  taskView.querySelectorAll("[data-assignment-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      assignmentFilter = button.dataset.assignmentFilter;
      renderTasks();
    });
  });
  taskView.querySelectorAll("[data-task-id]").forEach((checkbox) => {
    checkbox.addEventListener("click", (event) => event.stopPropagation());
    checkbox.addEventListener("change", () => {
      const eventItem = state.events.find((item) => item.id === checkbox.dataset.taskId);
      eventItem.completed = checkbox.checked;
      saveState();
      render();
    });
  });
  taskView.querySelectorAll("[data-card-id]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.matches("[data-task-id]")) return;
      openEventModal(state.events.find((item) => item.id === card.dataset.cardId));
    });
  });
}

function openEventModal(event = null, startValue = null) {
  const modal = document.querySelector("#eventModal");
  document.querySelector("#eventModalTitle").textContent = event ? "Edit assignment" : "Create assignment";
  document.querySelector("#deleteEventButton").classList.toggle("hidden", !event);
  document.querySelector("#eventId").value = event?.id || "";
  document.querySelector("#eventTitle").value = event?.title || "";
  document.querySelector("#eventNotes").value = event?.notes || "";
  document.querySelector("#eventCalendar").value = event?.calendarId || state.calendars[0].id;
  document.querySelector("#eventReminder").value = String(event?.reminder ?? 30);
  document.querySelector("#eventTask").checked = event?.task || false;

  let start;
  let end;
  if (event) {
    start = new Date(event.start);
    end = new Date(event.end);
  } else {
    start = startValue ? new Date(startValue) : new Date(currentDate);
    if (!startValue) start.setHours(9, 0, 0, 0);
    end = new Date(start.getTime() + 60 * 60000);
  }
  document.querySelector("#eventStart").value = toLocalInputValue(start);
  document.querySelector("#eventEnd").value = toLocalInputValue(end);
  modal.classList.remove("hidden");
  document.querySelector("#eventTitle").focus();
}

function closeEventModal() {
  document.querySelector("#eventModal").classList.add("hidden");
  document.querySelector("#eventForm").reset();
}

document.querySelector("#eventForm").addEventListener("submit", async (formEvent) => {
  formEvent.preventDefault();
  const id = document.querySelector("#eventId").value;
  const start = new Date(document.querySelector("#eventStart").value);
  const end = new Date(document.querySelector("#eventEnd").value);
  if (end <= start) {
    document.querySelector("#eventEnd").setCustomValidity("End time must be after start time.");
    document.querySelector("#eventEnd").reportValidity();
    return;
  }
  document.querySelector("#eventEnd").setCustomValidity("");
  const data = {
    id: id || uid("event"),
    title: document.querySelector("#eventTitle").value.trim(),
    start: start.toISOString(),
    end: end.toISOString(),
    calendarId: document.querySelector("#eventCalendar").value,
    reminder: Number(document.querySelector("#eventReminder").value),
    notes: document.querySelector("#eventNotes").value.trim(),
    task: document.querySelector("#eventTask").checked,
    completed: id ? state.events.find((item) => item.id === id)?.completed || false : false,
  };
  if (id) state.events = state.events.map((item) => item.id === id ? data : item);
  else state.events.push(data);
  saveState();
  if (state.settings?.emailNotifications && state.settings.notificationEmail) {
    try {
      await sendEmail({
        to: state.settings.notificationEmail,
        subject: `${id ? "Updated" : "New"} assignment: ${data.title}`,
        text: `${data.title}\nDue: ${end.toLocaleString()}\nCalendar: ${calendarName(data.calendarId)}${data.notes ? `\n\n${data.notes}` : ""}`,
      });
    } catch (error) {
      console.error("Assignment email notification failed:", error);
    }
  }
  closeEventModal();
  render();
});

document.querySelector("#deleteEventButton").addEventListener("click", () => {
  const id = document.querySelector("#eventId").value;
  state.events = state.events.filter((event) => event.id !== id);
  saveState();
  closeEventModal();
  render();
});

document.querySelector("#createEventButton").addEventListener("click", () => openEventModal());
document.querySelector("#closeModalButton").addEventListener("click", closeEventModal);
document.querySelector("#cancelModalButton").addEventListener("click", closeEventModal);
document.querySelector("#eventModal").addEventListener("click", (event) => {
  if (event.target.id === "eventModal") closeEventModal();
});

document.querySelector("#todayButton").addEventListener("click", () => {
  currentDate = new Date();
  render();
});
document.querySelector("#previousButton").addEventListener("click", () => {
  if (currentView === "month") currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  else if (currentView === "week") currentDate = addDays(currentDate, -7);
  else currentDate = addDays(currentDate, -1);
  render();
});
document.querySelector("#nextButton").addEventListener("click", () => {
  if (currentView === "month") currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
  else if (currentView === "week") currentDate = addDays(currentDate, 7);
  else currentDate = addDays(currentDate, 1);
  render();
});

document.querySelector("#viewSelect").addEventListener("click", () => {
  document.querySelector("#viewMenu").classList.toggle("open");
});
document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    currentView = button.dataset.view;
    document.querySelector("#viewSelectLabel").textContent = button.textContent;
    document.querySelector("#viewMenu").classList.remove("open");
    render();
  });
});

document.querySelector("#searchButton").addEventListener("click", () => {
  document.querySelector("#searchWrap").classList.toggle("open");
  if (document.querySelector("#searchWrap").classList.contains("open")) document.querySelector("#searchInput").focus();
});
document.querySelector("#searchInput").addEventListener("input", (event) => {
  searchQuery = event.target.value;
  render();
});

document.querySelectorAll("[data-nav]").forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.nav === "assignments") currentView = "assignments";
    else if (button.dataset.nav === "messages") currentView = "messages";
    else {
      currentView = "month";
      document.querySelector("#viewSelectLabel").textContent = "Month";
    }
    render();
  });
});

let selectedCalendarColor = "#7357e8";
document.querySelector("#addCalendarButton").addEventListener("click", () => {
  document.querySelector("#calendarModal").classList.remove("hidden");
  document.querySelector("#calendarName").focus();
});
function closeCalendarModal() {
  document.querySelector("#calendarModal").classList.add("hidden");
  document.querySelector("#calendarForm").reset();
}
document.querySelector("#closeCalendarModal").addEventListener("click", closeCalendarModal);
document.querySelector("#cancelCalendarModal").addEventListener("click", closeCalendarModal);
document.querySelector("#calendarModal").addEventListener("click", (event) => {
  if (event.target.id === "calendarModal") closeCalendarModal();
});
document.querySelectorAll(".color-option").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".color-option").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    selectedCalendarColor = button.dataset.color;
  });
});
document.querySelector("#calendarForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.querySelector("#calendarName").value.trim();
  if (!name) return;
  state.calendars.push({ id: uid("calendar"), name, color: selectedCalendarColor, visible: true });
  saveState();
  closeCalendarModal();
  render();
});

function openShareModal() {
  const select = document.querySelector("#shareCalendar");
  select.innerHTML = `
    <option value="all">All calendars</option>
    ${state.calendars.map((calendar) =>
      `<option value="${calendar.id}">${escapeHtml(calendar.name)}</option>`
    ).join("")}
  `;
  document.querySelector("#shareSubmitButton").textContent = "Share calendar";
  document.querySelector("#shareModal").classList.remove("hidden");
  document.querySelector("#sharePeople").focus();
  updateSharePreview();
}

function closeShareModal() {
  document.querySelector("#shareModal").classList.add("hidden");
  document.querySelector("#shareForm").reset();
}

function updateSharePreview() {
  const calendarId = document.querySelector("#shareCalendar").value;
  const calendar = state.calendars.find((item) => item.id === calendarId);
  document.querySelector("#sharePreviewTitle").textContent = calendar?.name || "All calendars";
}

document.querySelector("#shareButton").addEventListener("click", openShareModal);
document.querySelector("#closeShareModal").addEventListener("click", closeShareModal);
document.querySelector("#cancelShareModal").addEventListener("click", closeShareModal);
document.querySelector("#shareModal").addEventListener("click", (event) => {
  if (event.target.id === "shareModal") closeShareModal();
});
document.querySelector("#shareCalendar").addEventListener("change", updateSharePreview);
async function sendEmail({ to, subject, text }) {
  const response = await fetch("/api/send-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject, text }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Could not send email.");
  return result;
}

document.querySelector("#shareForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const people = document.querySelector("#sharePeople").value.trim();
  if (!people) return;
  const calendarId = document.querySelector("#shareCalendar").value;
  const calendar = state.calendars.find((item) => item.id === calendarId);
  const share = {
    id: uid("share"),
    people,
    calendarId,
    access: document.querySelector("#shareAccess").value,
  };
  state.shares.push(share);
  saveState();

  const baseUrl = `${location.origin}${location.pathname}`;
  const shareUrl = `${baseUrl}?calendar=${encodeURIComponent(calendarId)}`;
  const method = document.querySelector("#shareMethod").value;
  if (method === "email") {
    try {
      await sendEmail({
        to: people,
        subject: `HappyHelpers calendar: ${calendar?.name || "All calendars"}`,
        text: `${currentAccount?.displayName || "Someone"} shared the ${calendar?.name || "all calendars"} calendar with you (${share.access}).\n\nOpen it here:\n${shareUrl}`,
      });
      document.querySelector("#shareSubmitButton").textContent = "Email sent";
    } catch (error) {
      console.error("Email send failed:", error);
      document.querySelector("#shareSubmitButton").textContent = "Send failed";
      document.querySelector("#shareSubmitButton").title = error.message;
      return;
    }
  } else {
    try {
      await navigator.clipboard.writeText(shareUrl);
      document.querySelector("#shareSubmitButton").textContent = "Link copied";
    } catch (error) {
      console.warn("Could not copy share link", error);
      window.prompt("Copy this calendar link:", shareUrl);
    }
  }
  setTimeout(closeShareModal, method === "email" ? 300 : 700);
});

let authMode = "login";

function initialsFor(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "GH";
}

async function hashPassword(password, salt) {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function openAuthModal(mode = "login") {
  authMode = mode;
  document.querySelector("#authError").textContent = "";
  document.querySelector("#authForm").reset();
  document.querySelectorAll("[data-auth-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.authTab === mode);
  });
  document.querySelector("#authModalTitle").textContent = mode === "signup" ? "Create account" : "Log in";
  document.querySelector("#authSubmitButton").textContent = mode === "signup" ? "Create account" : "Log in";
  document.querySelector("#displayNameField").classList.toggle("hidden", mode !== "signup");
  document.querySelector("#authPassword").autocomplete = mode === "signup" ? "new-password" : "current-password";
  document.querySelector("#profileMenu").classList.remove("open");
  document.querySelector("#authModal").classList.remove("hidden");
  document.querySelector("#authIdentity").focus();
}

function closeAuthModal() {
  document.querySelector("#authModal").classList.add("hidden");
  document.querySelector("#authError").textContent = "";
}

function renderProfile() {
  const name = currentAccount?.displayName || "Guest";
  document.querySelector("#profileName").textContent = name;
  document.querySelector("#profileSubtext").textContent = currentAccount ? currentAccount.identity : "Local account";
  document.querySelector("#profileAvatar").textContent = currentAccount ? initialsFor(name) : "GH";
  document.querySelector("#profileLoginButton").classList.toggle("hidden", Boolean(currentAccount));
  document.querySelector("#profileSignOutButton").classList.toggle("hidden", !currentAccount);
}

document.querySelector("#profileButton").addEventListener("click", (event) => {
  event.stopPropagation();
  document.querySelector("#profileMenu").classList.toggle("open");
});
document.querySelector("#profileLoginButton").addEventListener("click", () => openAuthModal("login"));
document.querySelector("#profileSettingsButton").addEventListener("click", () => {
  document.querySelector("#profileMenu").classList.remove("open");
  openSettingsModal();
});
document.querySelector("#profileSignOutButton").addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  currentAccount = null;
  state = loadState();
  document.querySelector("#profileMenu").classList.remove("open");
  applySettings();
  renderProfile();
  render();
});
document.querySelectorAll("[data-auth-tab]").forEach((button) => {
  button.addEventListener("click", () => openAuthModal(button.dataset.authTab));
});
document.querySelector("#closeAuthModal").addEventListener("click", closeAuthModal);
document.querySelector("#cancelAuthModal").addEventListener("click", closeAuthModal);
document.querySelector("#authModal").addEventListener("click", (event) => {
  if (event.target.id === "authModal") closeAuthModal();
});
document.querySelector("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const identity = document.querySelector("#authIdentity").value.trim().toLowerCase();
  const password = document.querySelector("#authPassword").value;
  const error = document.querySelector("#authError");
  if (!identity || password.length < 6) {
    error.textContent = "Enter a valid identity and a password of at least 6 characters.";
    return;
  }
  const accounts = getAccounts();
  if (authMode === "signup") {
    const displayName = document.querySelector("#authDisplayName").value.trim();
    if (!displayName) {
      error.textContent = "Enter a display name.";
      return;
    }
    if (accounts.some((account) => account.identity === identity)) {
      error.textContent = "That email or username is already in use.";
      return;
    }
    const id = uid("account");
    const salt = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const passwordHash = await hashPassword(password, salt);
    accounts.push({ id, identity, displayName, salt, passwordHash });
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    const account = accounts.at(-1);
    localStorage.setItem(`${STORAGE_KEY}:${id}`, JSON.stringify(structuredClone(defaultState)));
    currentAccount = account;
    sessionStorage.setItem(SESSION_KEY, id);
  } else {
    const account = accounts.find((item) => item.identity === identity);
    if (!account || await hashPassword(password, account.salt) !== account.passwordHash) {
      error.textContent = "Email or password is incorrect.";
      return;
    }
    currentAccount = account;
    sessionStorage.setItem(SESSION_KEY, account.id);
  }
  state = loadState();
  closeAuthModal();
  applySettings();
  renderProfile();
  render();
});

function openSettingsModal() {
  const settings = state.settings || structuredClone(defaultState.settings);
  document.querySelector("#brightnessSetting").value = settings.brightness;
  document.querySelector("#compactSetting").checked = settings.compact;
  document.querySelector("#emailNotificationsSetting").checked = settings.emailNotifications;
  document.querySelector("#notificationEmailSetting").value = settings.notificationEmail || currentAccount?.identity || "h28653832@gmail.com";
  document.querySelector("#reminderSetting").value = settings.reminder;
  document.querySelector("#weekStartSetting").value = String(settings.weekStart);
  document.querySelector("#settingsModal").classList.remove("hidden");
}

function closeSettingsModal() {
  document.querySelector("#settingsModal").classList.add("hidden");
}

function applySettings() {
  const settings = state.settings || defaultState.settings;
  document.documentElement.style.filter = `brightness(${settings.brightness}%)`;
  document.body.classList.toggle("compact-view", Boolean(settings.compact));
}

document.querySelector("#closeSettingsModal").addEventListener("click", closeSettingsModal);
document.querySelector("#cancelSettingsModal").addEventListener("click", closeSettingsModal);
document.querySelector("#settingsModal").addEventListener("click", (event) => {
  if (event.target.id === "settingsModal") closeSettingsModal();
});
document.querySelector("#settingsForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.settings = {
    brightness: Number(document.querySelector("#brightnessSetting").value),
    compact: document.querySelector("#compactSetting").checked,
    emailNotifications: document.querySelector("#emailNotificationsSetting").checked,
    notificationEmail: document.querySelector("#notificationEmailSetting").value.trim(),
    reminder: document.querySelector("#reminderSetting").value,
    weekStart: Number(document.querySelector("#weekStartSetting").value),
  };
  saveState();
  applySettings();
  closeSettingsModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeEventModal();
    closeCalendarModal();
    closeShareModal();
    closeAuthModal();
    closeSettingsModal();
    document.querySelector("#viewMenu").classList.remove("open");
    document.querySelector("#profileMenu").classList.remove("open");
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".sidebar-footer")) {
    document.querySelector("#profileMenu").classList.remove("open");
  }
});

seedDemoEvents();
if (!state.events.some((event) => event.task)) {
  state.events.forEach((event) => {
    if (event.calendarId === "school" || event.calendarId === "work") event.task = true;
  });
  saveState();
}
applySettings();
renderProfile();
render();
