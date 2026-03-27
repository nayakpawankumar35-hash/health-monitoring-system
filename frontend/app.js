const API_BASE_URL = window.location.origin || "";

const authView = document.getElementById("auth-view");
const dashboardView = document.getElementById("dashboard-view");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const showRegisterLink = document.getElementById("show-register");
const showLoginLink = document.getElementById("show-login");
const authError = document.getElementById("auth-error");
const logoutBtn = document.getElementById("logout-btn");
const userRoleBadge = document.getElementById("user-role-badge");
const liveIndicator = document.getElementById("live-indicator");
const dashboardSubtitle = document.getElementById("dashboard-subtitle");
const pageTitle = document.getElementById("page-title");
const pageDescription = document.getElementById("page-description");
const dashboardNav = document.getElementById("dashboard-nav");
const navButtons = Array.from(document.querySelectorAll(".nav-link"));
const dashboardPages = Array.from(document.querySelectorAll(".dashboard-page"));
const navAnalysis = document.getElementById("nav-analysis");
const navManagement = document.getElementById("nav-management");
const navProfile = document.getElementById("nav-profile");

const careManagerDashboard = document.getElementById("caremanager-dashboard");
const parentDashboard = document.getElementById("parent-dashboard");
const childDashboard = document.getElementById("child-dashboard");

const createParentForm = document.getElementById("create-parent-form");
const createChildForm = document.getElementById("create-child-form");
const assignForm = document.getElementById("assign-form");
const addDataForm = document.getElementById("add-data-form");
const refreshParentsBtn = document.getElementById("refresh-parents-btn");
const refreshChildrenBtn = document.getElementById("refresh-children-btn");
const refreshDataBtn = document.getElementById("refresh-data-btn");
const emergencyBtn = document.getElementById("emergency-btn");

const parentCreateStatus = document.getElementById("parent-create-status");
const childCreateStatus = document.getElementById("child-create-status");
const assignStatus = document.getElementById("assign-status");
const addDataStatus = document.getElementById("add-data-status");
const parentEmergencyStatus = document.getElementById("parent-emergency-status");
const refreshDataStatus = document.getElementById("refresh-data-status");
const refreshParentsStatus = document.getElementById("refresh-parents-status");
const refreshChildrenStatus = document.getElementById("refresh-children-status");
const profileEditStatus = document.getElementById("profile-edit-status");

const dataChildSelect = document.getElementById("data-child");
const assignParentSelect = document.getElementById("assign-parent");
const assignChildSelect = document.getElementById("assign-child");

const childrenTableBody = document.getElementById("children-table-body");
const overviewChildrenTableBody = document.getElementById("overview-children-table-body");
const overviewParentsTableBody = document.getElementById("overview-parents-table-body");
const parentChildProfile = document.getElementById("parent-child-profile");
const childProfile = document.getElementById("child-profile");
const profilePageContent = document.getElementById("profile-page-content");
const profileEditToggleBtn = document.getElementById("profile-edit-toggle-btn");
const profileEditForm = document.getElementById("profile-edit-form");
const profileCancelBtn = document.getElementById("profile-cancel-btn");
const profileNameInput = document.getElementById("profile-name");
const profileEmailInput = document.getElementById("profile-email");
const profilePasswordInput = document.getElementById("profile-password");
const historySearchInput = document.getElementById("history-search-input");
const healthDataBody = document.getElementById("health-data-body");
const alertsList = document.getElementById("alerts-list");

const summaryTotalRecords = document.getElementById("summary-total-records");
const summaryActiveAlerts = document.getElementById("summary-active-alerts");
const summaryOpenEmergencies = document.getElementById("summary-open-emergencies");
const summaryLatestPatient = document.getElementById("summary-latest-patient");
const summaryLabelTotal = document.getElementById("summary-label-total");
const summaryLabelAlerts = document.getElementById("summary-label-alerts");
const summaryLabelEmergencies = document.getElementById("summary-label-emergencies");
const summaryLabelLatest = document.getElementById("summary-label-latest");
const healthHistoryTitle = document.getElementById("health-history-title");
const alertsTitle = document.getElementById("alerts-title");
const analysisSection = document.getElementById("analysis-section");
const analysisRiskBadge = document.getElementById("analysis-risk-badge");
const analysisAvgHeartRate = document.getElementById("analysis-avg-heart-rate");
const analysisAvgOxygen = document.getElementById("analysis-avg-oxygen");
const analysisAvgBp = document.getElementById("analysis-avg-bp");
const analysisTotalSamples = document.getElementById("analysis-total-samples");
const analysisHeartTrend = document.getElementById("analysis-heart-trend");
const analysisOxygenTrend = document.getElementById("analysis-oxygen-trend");
const analysisBpTrend = document.getElementById("analysis-bp-trend");
const analysisRecommendation = document.getElementById("analysis-recommendation");

let jwtToken = localStorage.getItem("elder_token");
let currentUser = JSON.parse(localStorage.getItem("elder_user") || "null");
let dashboardProfile = null;
let parents = [];
let children = [];
let selectedChildId = "";
let healthRecords = [];
let socket = null;
let currentPage = "overview-page";
let isProfileEditing = false;

const pageCopy = {
  "overview-page": {
    title: "Overview",
    description: "A quick snapshot of current health monitoring activity.",
  },
  "analysis-page": {
    title: "Analysis",
    description: "Trend insights and risk signals based on recent health data.",
  },
  "management-page": {
    title: "Management",
    description: "Create accounts, assign parents and children, and submit health updates.",
  },
  "profile-page": {
    title: "Profile",
    description: "Role-specific identity and assigned relationship details.",
  },
  "history-page": {
    title: "Health History",
    description: "Review the latest vitals and historical health records.",
  },
  "alerts-page": {
    title: "Alerts",
    description: "See recent warnings, critical alerts, and emergency activity.",
  },
};

function init() {
  if (jwtToken) {
    bootstrapSession();
  } else {
    showAuth();
  }
}

async function bootstrapSession() {
  try {
    await refreshCurrentUser();
    showDashboard();
    await loadDashboardData();
  } catch (error) {
    localStorage.removeItem("elder_token");
    localStorage.removeItem("elder_user");
    jwtToken = null;
    currentUser = null;
    showAuth();
  }
}

function showAuth() {
  authView.classList.remove("hidden");
  dashboardView.classList.add("hidden");
  disconnectSocket();
}

function showDashboard() {
  authView.classList.add("hidden");
  dashboardView.classList.remove("hidden");
  setupRoleUI();
  showPage(currentPage);
  connectSocket();
}

function setupRoleUI() {
  careManagerDashboard.classList.add("hidden");
  parentDashboard.classList.add("hidden");
  childDashboard.classList.add("hidden");
  navAnalysis.classList.add("hidden");
  navManagement.classList.add("hidden");
  navProfile.classList.add("hidden");
  if (historySearchInput) {
    historySearchInput.value = "";
  }

  if (!currentUser) {
    return;
  }

  userRoleBadge.textContent = currentUser.role;

  if (currentUser.role === "CareManager") {
    careManagerDashboard.classList.remove("hidden");
    dashboardSubtitle.textContent = "Manage parents, children, assignments, and live vitals.";
    healthHistoryTitle.textContent = "Selected Child Health History";
    alertsTitle.textContent = "System Alerts";
    summaryLabelTotal.textContent = "Child Records";
    summaryLabelAlerts.textContent = "Active Alerts";
    summaryLabelEmergencies.textContent = "Open Emergencies";
    summaryLabelLatest.textContent = "Selected Child";
    navManagement.classList.remove("hidden");
    currentPage = "overview-page";
  } else if (currentUser.role === "Parent") {
    parentDashboard.classList.remove("hidden");
    dashboardSubtitle.textContent = "Monitor your assigned child and respond to alerts.";
    healthHistoryTitle.textContent = "Assigned Child Health History";
    alertsTitle.textContent = "Assigned Child Alerts";
    summaryLabelTotal.textContent = "Child Records";
    summaryLabelAlerts.textContent = "Child Alerts";
    summaryLabelEmergencies.textContent = "Child Emergencies";
    summaryLabelLatest.textContent = "Assigned Child";
    navAnalysis.classList.remove("hidden");
    navProfile.classList.remove("hidden");
    if (currentPage === "management-page") {
      currentPage = "overview-page";
    }
  } else {
    childDashboard.classList.remove("hidden");
    dashboardSubtitle.textContent = "View your health history and current alerts.";
    healthHistoryTitle.textContent = "Your Health History";
    alertsTitle.textContent = "Your Alerts";
    summaryLabelTotal.textContent = "Your Records";
    summaryLabelAlerts.textContent = "Your Alerts";
    summaryLabelEmergencies.textContent = "Open Emergencies";
    summaryLabelLatest.textContent = "Your Child ID";
    navAnalysis.classList.remove("hidden");
    navProfile.classList.remove("hidden");
    if (currentPage === "management-page") {
      currentPage = "overview-page";
    }
  }

  const activeButton = navButtons.find((button) => !button.classList.contains("hidden") && button.dataset.page === currentPage);
  if (!activeButton) {
    currentPage = "overview-page";
  }
}

function showPage(pageId) {
  const allowedButton = navButtons.find(
    (button) => button.dataset.page === pageId && !button.classList.contains("hidden")
  );
  const nextPage = allowedButton ? pageId : "overview-page";
  currentPage = nextPage;

  navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.page === nextPage);
  });

  dashboardPages.forEach((page) => {
    const isActive = page.id === nextPage;
    page.classList.toggle("active", isActive);
    page.classList.toggle("hidden", !isActive);
  });

  const copy = pageCopy[nextPage] || pageCopy["overview-page"];
  pageTitle.textContent = copy.title;
  pageDescription.textContent = copy.description;
}

async function apiRequest(path, options = {}) {
  const headers = options.headers || {};
  if (jwtToken) {
    headers.Authorization = `Bearer ${jwtToken}`;
  }
  if (!headers["Content-Type"] && options.method && options.method !== "GET") {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });

  if (response.status === 401) {
    localStorage.removeItem("elder_token");
    localStorage.removeItem("elder_user");
    jwtToken = null;
    currentUser = null;
    showAuth();
    throw new Error("Session expired. Please login again.");
  }

  return response;
}

async function refreshCurrentUser() {
  const response = await apiRequest("/auth/me");
  const data = await response.json();

  if (!response.ok || !data.user) {
    throw new Error(data.message || "Failed to load user");
  }

  currentUser = data.user;
  localStorage.setItem("elder_user", JSON.stringify(currentUser));
}

async function loadDashboardData() {
  await Promise.all([fetchAlerts(), fetchProfile()]);

  if (currentUser.role === "CareManager") {
    await Promise.all([fetchParents(), fetchChildren()]);

    if (!selectedChildId && children.length) {
      selectedChildId = children[0].childId;
    }

    if (selectedChildId) {
      await Promise.all([
        fetchSummary(selectedChildId),
        fetchHealthData(selectedChildId),
        fetchAnalysis(selectedChildId),
      ]);
    } else {
      renderSummary({});
      renderHealthTable([]);
      renderAnalysis({});
    }
  } else {
    await Promise.all([fetchSummary(), fetchHealthData(), fetchAnalysis()]);
  }
}

function setStatus(element, message, type) {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.style.color =
    type === "success"
      ? "var(--color-success)"
      : type === "danger"
      ? "var(--color-danger)"
      : type === "warning"
      ? "var(--color-warning)"
      : "var(--text-muted)";
}

showRegisterLink.addEventListener("click", (e) => {
  e.preventDefault();
  loginForm.classList.add("hidden");
  registerForm.classList.remove("hidden");
  authError.classList.add("hidden");
});

showLoginLink.addEventListener("click", (e) => {
  e.preventDefault();
  registerForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
  authError.classList.add("hidden");
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;
  authError.classList.add("hidden");

  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Login failed");
    }

    jwtToken = data.token;
    currentUser = data.user;
    localStorage.setItem("elder_token", jwtToken);
    localStorage.setItem("elder_user", JSON.stringify(currentUser));
    loginForm.reset();

    await refreshCurrentUser();
    showDashboard();
    await loadDashboardData();
  } catch (error) {
    authError.textContent = error.message;
    authError.classList.remove("hidden");
  }
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    name: document.getElementById("register-name").value.trim(),
    email: document.getElementById("register-email").value.trim(),
    password: document.getElementById("register-password").value,
  };
  authError.classList.add("hidden");

  try {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Registration failed");
    }

    jwtToken = data.token;
    currentUser = data.user;
    localStorage.setItem("elder_token", jwtToken);
    localStorage.setItem("elder_user", JSON.stringify(currentUser));
    registerForm.reset();

    await refreshCurrentUser();
    showDashboard();
    await loadDashboardData();
  } catch (error) {
    authError.textContent = error.message;
    authError.classList.remove("hidden");
  }
});

logoutBtn.addEventListener("click", () => {
  localStorage.removeItem("elder_token");
  localStorage.removeItem("elder_user");
  jwtToken = null;
  currentUser = null;
  selectedChildId = "";
  parents = [];
  children = [];
  dashboardProfile = null;
  healthRecords = [];
  showAuth();
});

dashboardNav.addEventListener("click", (event) => {
  const button = event.target.closest(".nav-link");
  if (!button || button.classList.contains("hidden")) {
    return;
  }

  showPage(button.dataset.page);
});

createParentForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    name: document.getElementById("parent-name").value.trim(),
    email: document.getElementById("parent-email").value.trim(),
    password: document.getElementById("parent-password").value,
  };

  setStatus(parentCreateStatus, "Creating parent account...", "info");

  try {
    const response = await apiRequest("/api/users/parent", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to create parent");
    }

    createParentForm.reset();
    setStatus(
      parentCreateStatus,
      `Parent created with ID ${data.user.parentId}.`,
      "success"
    );
    await fetchParents();
  } catch (error) {
    setStatus(parentCreateStatus, error.message, "danger");
  }
});

createChildForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    name: document.getElementById("child-name").value.trim(),
    email: document.getElementById("child-email").value.trim(),
    password: document.getElementById("child-password").value,
  };

  setStatus(childCreateStatus, "Creating child account...", "info");

  try {
    const response = await apiRequest("/api/users/child", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to create child");
    }

    createChildForm.reset();
    setStatus(childCreateStatus, `Child created with ID ${data.user.childId}.`, "success");
    await fetchChildren();
  } catch (error) {
    setStatus(childCreateStatus, error.message, "danger");
  }
});

assignForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  setStatus(assignStatus, "Saving assignment...", "info");

  try {
    const response = await apiRequest("/api/assignments", {
      method: "POST",
      body: JSON.stringify({
        parentUserId: assignParentSelect.value,
        childUserId: assignChildSelect.value,
      }),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to save assignment");
    }

    setStatus(
      assignStatus,
      `${data.parent.name} is now assigned to ${data.child.name}.`,
      "success"
    );
    await Promise.all([fetchParents(), fetchChildren()]);
  } catch (error) {
    setStatus(assignStatus, error.message, "danger");
  }
});

addDataForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const childId = dataChildSelect.value;
  const heartRate = Number(document.getElementById("data-hr").value);
  const oxygen = Number(document.getElementById("data-ox").value);
  const bp = document.getElementById("data-bp").value.trim();

  setStatus(addDataStatus, "Submitting health data...", "info");

  try {
    const response = await apiRequest("/api/health", {
      method: "POST",
      body: JSON.stringify({ childId, heartRate, oxygen, bp }),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to add health data");
    }

    addDataForm.reset();
    selectedChildId = data.childId;
    setStatus(addDataStatus, "Health data saved successfully.", "success");
    await Promise.all([
      fetchChildren(),
      fetchSummary(selectedChildId),
      fetchHealthData(selectedChildId),
      fetchAnalysis(selectedChildId),
      fetchAlerts(),
    ]);
  } catch (error) {
    setStatus(addDataStatus, error.message, "danger");
  }
});

if (refreshParentsBtn) {
  refreshParentsBtn.addEventListener("click", async () => {
    setStatus(refreshParentsStatus, "Refreshing parent accounts...", "info");

    try {
      await fetchParents();
      setStatus(
        refreshParentsStatus,
        `Parents refreshed at ${new Date().toLocaleTimeString()}.`,
        "success"
      );
    } catch (error) {
      setStatus(refreshParentsStatus, error.message, "danger");
    }
  });
}

if (refreshChildrenBtn) {
  refreshChildrenBtn.addEventListener("click", async () => {
    setStatus(refreshChildrenStatus, "Refreshing child accounts...", "info");

    try {
      await fetchChildren();
      setStatus(
        refreshChildrenStatus,
        `Children refreshed at ${new Date().toLocaleTimeString()}.`,
        "success"
      );
    } catch (error) {
      setStatus(refreshChildrenStatus, error.message, "danger");
    }
  });
}

refreshDataBtn.addEventListener("click", async () => {
  setStatus(refreshDataStatus, "Refreshing latest history...", "info");
  await fetchAlerts();
  if (currentUser && currentUser.role === "CareManager" && selectedChildId) {
    await Promise.all([
      fetchSummary(selectedChildId),
      fetchHealthData(selectedChildId),
      fetchAnalysis(selectedChildId),
    ]);
  } else {
    await Promise.all([fetchSummary(), fetchHealthData(), fetchAnalysis()]);
  }
  setStatus(
    refreshDataStatus,
    `History refreshed at ${new Date().toLocaleTimeString()}. Most recent records appear first.`,
    "success"
  );
});

if (emergencyBtn) {
  emergencyBtn.addEventListener("click", async () => {
    setStatus(parentEmergencyStatus, "Sending emergency request...", "info");

    try {
      const response = await apiRequest("/api/emergency", {
        method: "POST",
        body: JSON.stringify({ message: "Immediate caregiver assistance requested." }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to trigger emergency");
      }

      setStatus(
        parentEmergencyStatus,
        `Emergency sent for child ${data.childId}.`,
        "danger"
      );
      await Promise.all([fetchAlerts(), fetchSummary(), fetchAnalysis()]);
    } catch (error) {
      setStatus(parentEmergencyStatus, error.message, "danger");
    }
  });
}

if (historySearchInput) {
  historySearchInput.addEventListener("input", async () => {
    await handleHistorySearchInput();
  });
}

if (profileEditToggleBtn) {
  profileEditToggleBtn.addEventListener("click", () => {
    isProfileEditing = true;
    renderProfiles();
  });
}

if (profileCancelBtn) {
  profileCancelBtn.addEventListener("click", () => {
    isProfileEditing = false;
    setStatus(profileEditStatus, "", "info");
    renderProfiles();
  });
}

if (profileEditForm) {
  profileEditForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    setStatus(profileEditStatus, "Saving profile details...", "info");

    try {
      const response = await apiRequest("/api/profile/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: profileNameInput.value.trim(),
          email: profileEmailInput.value.trim(),
          password: profilePasswordInput.value.trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update profile details");
      }

      dashboardProfile = data.profile;
      currentUser = data.user;
      localStorage.setItem("elder_user", JSON.stringify(currentUser));
      renderProfiles();
      setStatus(profileEditStatus, data.message || "Profile updated successfully.", "success");
    } catch (error) {
      setStatus(profileEditStatus, error.message, "danger");
    }
  });
}

async function fetchParents() {
  const response = await apiRequest("/api/users/parents");
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch parents");
  }

  parents = Array.isArray(data) ? data : [];
  renderParentOptions();
  renderParentsTable();
}

async function fetchChildren() {
  const response = await apiRequest("/api/users/children");
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch children");
  }

  children = Array.isArray(data) ? data : [];
  if (selectedChildId && !children.some((child) => child.childId === selectedChildId)) {
    selectedChildId = "";
  }

  renderChildrenTable();
  renderChildOptions();
}

async function fetchProfile() {
  const response = await apiRequest("/api/dashboard/profile");
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch profile");
  }

  dashboardProfile = data;
  renderProfiles();
}

async function fetchHealthData(childId = "") {
  const path = childId ? `/api/patient/${childId}` : "/api/health";

  try {
    const response = await apiRequest(path);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to fetch health data");
    }

    healthRecords = Array.isArray(data) ? data : [];
    renderHealthTable(healthRecords);
  } catch (error) {
    console.error("Error fetching health data:", error);
    healthRecords = [];
    renderHealthTable([]);
  }
}

async function fetchAlerts() {
  try {
    const response = await apiRequest("/api/alerts");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to fetch alerts");
    }

    renderAlerts(Array.isArray(data) ? data : []);
  } catch (error) {
    console.error("Error fetching alerts:", error);
    renderAlerts([]);
  }
}

async function fetchSummary(childId = "") {
  try {
    const path =
      currentUser && currentUser.role === "CareManager" && childId
        ? `/api/dashboard/summary?childId=${encodeURIComponent(childId)}`
        : "/api/dashboard/summary";
    const response = await apiRequest(path);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to fetch summary");
    }

    renderSummary(data);
  } catch (error) {
    console.error("Error fetching summary:", error);
    renderSummary({});
  }
}

async function fetchAnalysis(childId = "") {
  try {
    const path =
      currentUser && currentUser.role === "CareManager" && childId
        ? `/api/dashboard/analysis?childId=${encodeURIComponent(childId)}`
        : "/api/dashboard/analysis";

    const response = await apiRequest(path);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to fetch analysis");
    }

    renderAnalysis(data);
  } catch (error) {
    console.error("Error fetching analysis:", error);
    renderAnalysis({});
  }
}

function calculateStatus(heartRate, oxygen, bp) {
  if (oxygen < 92) {
    return { label: "Critical", type: "critical" };
  }
  if (heartRate < 50 || heartRate > 110) {
    return { label: "Alert", type: "critical" };
  }

  const [sys, dia] = String(bp).split("/").map(Number);
  if (sys > 140 || dia > 90) {
    return { label: "Warning", type: "warning" };
  }

  return { label: "Normal", type: "normal" };
}

function renderParentOptions() {
  populateSelect(assignParentSelect, parents, (parent) => ({
    value: parent.id,
    label: `${parent.name} (${parent.parentId || "No ID"})`,
  }), "No parents available");
}

function renderParentsTable() {
  if (!overviewParentsTableBody) {
    return;
  }

  overviewParentsTableBody.innerHTML = "";

  if (!parents.length) {
    overviewParentsTableBody.innerHTML =
      '<tr><td colspan="4" class="empty-state">No parent accounts yet.</td></tr>';
    return;
  }

  parents.forEach((parent) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${parent.parentId || "N/A"}</td>
      <td>${parent.name}</td>
      <td>${parent.email}</td>
      <td>${parent.assignedChild ? `${parent.assignedChild.name} (${parent.assignedChild.childId || "No ID"})` : "Unassigned"}</td>
    `;
    overviewParentsTableBody.appendChild(row);
  });
}

function renderChildOptions() {
  populateSelect(
    assignChildSelect,
    children,
    (child) => ({
      value: child.id,
      label: `${child.name} (${child.childId || "No ID"})`,
    }),
    "No children available"
  );

  populateSelect(
    dataChildSelect,
    children,
    (child) => ({
      value: child.childId,
      label: `${child.name} (${child.childId})`,
    }),
    "No children available"
  );

  if (selectedChildId) {
    dataChildSelect.value = selectedChildId;
  }

  dataChildSelect.onchange = async (event) => {
    selectedChildId = event.target.value;
    await Promise.all([
      fetchSummary(selectedChildId),
      fetchHealthData(selectedChildId),
      fetchAnalysis(selectedChildId),
    ]);
  };
}

function populateSelect(select, items, mapItem, emptyLabel) {
  if (!select) {
    return;
  }

  select.innerHTML = "";

  if (!items.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = emptyLabel;
    select.appendChild(option);
    return;
  }

  items.forEach((item, index) => {
    const option = document.createElement("option");
    const mapped = mapItem(item);
    option.value = mapped.value;
    option.textContent = mapped.label;
    if (select === dataChildSelect && index === 0 && !selectedChildId) {
      selectedChildId = mapped.value;
    }
    select.appendChild(option);
  });
}

function getRecordPatientName(record) {
  const recordChildId = record.childId || record.patientId;

  if (recordChildId) {
    const knownChild = children.find((child) => child.childId === recordChildId);
    if (knownChild && knownChild.name) {
      return knownChild.name;
    }
  }

  if (dashboardProfile && dashboardProfile.childProfile) {
    if (
      dashboardProfile.childProfile.childId === recordChildId ||
      (currentUser && currentUser.role !== "CareManager")
    ) {
      return dashboardProfile.childProfile.name;
    }
  }

  if (currentUser && currentUser.role === "Child") {
    return currentUser.name;
  }

  return "Unknown";
}

function getFilteredHealthRecords(records) {
  const query = historySearchInput ? historySearchInput.value.trim().toLowerCase() : "";

  if (!query) {
    return records;
  }

  return records.filter((record) => {
    const childId = String(record.childId || record.patientId || "").toLowerCase();
    const patientName = getRecordPatientName(record).toLowerCase();
    return childId.includes(query) || patientName.includes(query);
  });
}

function applyHistorySearchFilter() {
  renderHealthTable(healthRecords);
}

async function handleHistorySearchInput() {
  const query = historySearchInput ? historySearchInput.value.trim().toLowerCase() : "";

  if (
    query &&
    currentUser &&
    currentUser.role === "CareManager" &&
    Array.isArray(children) &&
    children.length
  ) {
    const matchedChild = children.find((child) => {
      const childName = String(child.name || "").toLowerCase();
      const childId = String(child.childId || "").toLowerCase();
      return childName.includes(query) || childId.includes(query);
    });

    if (matchedChild && matchedChild.childId !== selectedChildId) {
      selectedChildId = matchedChild.childId;
      if (dataChildSelect) {
        dataChildSelect.value = matchedChild.childId;
      }
      await Promise.all([
        fetchSummary(matchedChild.childId),
        fetchHealthData(matchedChild.childId),
        fetchAnalysis(matchedChild.childId),
      ]);
      return;
    }
  }

  applyHistorySearchFilter();
}

function renderChildrenTable() {
  const tableBodies = [childrenTableBody, overviewChildrenTableBody].filter(Boolean);

  if (!tableBodies.length) {
    return;
  }

  tableBodies.forEach((body) => {
    body.innerHTML = "";
  });

  if (!children.length) {
    tableBodies.forEach((body) => {
      body.innerHTML =
        '<tr><td colspan="5" class="empty-state">No child accounts yet.</td></tr>';
    });
    return;
  }

  children.forEach((child) => {
    const status = child.latestHealth
      ? calculateStatus(child.latestHealth.heartRate, child.latestHealth.oxygen, child.latestHealth.bp)
      : { label: "No Data", type: "warning" };

    const markup = `
      <td>${child.childId || "N/A"}</td>
      <td>${child.name}</td>
      <td>${child.assignedParent ? `${child.assignedParent.name} (${child.assignedParent.parentId || "No ID"})` : "Unassigned"}</td>
      <td>${child.latestHealth ? `${child.latestHealth.heartRate} bpm / ${child.latestHealth.oxygen}%` : "No vitals yet"}</td>
      <td><span class="status-badge status-${status.type}">${status.label}</span></td>
    `;

    tableBodies.forEach((body) => {
      const row = document.createElement("tr");
      row.innerHTML = markup;
      row.addEventListener("click", async () => {
        selectedChildId = child.childId;
        if (dataChildSelect) {
          dataChildSelect.value = child.childId;
        }
        await Promise.all([
          fetchSummary(child.childId),
          fetchHealthData(child.childId),
          fetchAnalysis(child.childId),
        ]);
      });
      body.appendChild(row);
    });
  });
}

function renderProfiles() {
  if (currentUser.role === "Parent") {
    const assignedChildMarkup =
      dashboardProfile && dashboardProfile.childProfile
        ? `
      <div class="profile-row"><span>Child Name</span><strong>${dashboardProfile.childProfile.name}</strong></div>
      <div class="profile-row"><span>Child ID</span><strong>${dashboardProfile.childProfile.childId}</strong></div>
      <div class="profile-row"><span>Child Email</span><strong>${dashboardProfile.childProfile.email}</strong></div>
    `
        : '<p class="empty-state">No child assigned yet.</p>';
    parentChildProfile.innerHTML = assignedChildMarkup;

    profilePageContent.innerHTML = `
      <div class="profile-row"><span>Name</span><strong>${currentUser.name}</strong></div>
      <div class="profile-row"><span>Parent ID</span><strong>${currentUser.parentId || "Not assigned"}</strong></div>
      <div class="profile-row"><span>Email</span><strong>${currentUser.email}</strong></div>
      <div class="profile-row"><span>Assigned Child</span><strong>${dashboardProfile && dashboardProfile.childProfile ? dashboardProfile.childProfile.name : "Not assigned"}</strong></div>
    `;
  }

  if (currentUser.role === "Child") {
    const childMarkup = `
      <div class="profile-row"><span>Name</span><strong>${currentUser.name}</strong></div>
      <div class="profile-row"><span>Child ID</span><strong>${currentUser.childId || "Not assigned"}</strong></div>
      <div class="profile-row"><span>Email</span><strong>${currentUser.email}</strong></div>
      <div class="profile-row"><span>Assigned Parent</span><strong>${currentUser.assignedParent ? currentUser.assignedParent.name : "Not assigned"}</strong></div>
    `;
    childProfile.innerHTML = childMarkup;
    profilePageContent.innerHTML = childMarkup;
  }

  if (currentUser.role === "CareManager") {
    profilePageContent.innerHTML = `
      <div class="profile-row"><span>Name</span><strong>${currentUser.name}</strong></div>
      <div class="profile-row"><span>Role</span><strong>${currentUser.role}</strong></div>
      <div class="profile-row"><span>Email</span><strong>${currentUser.email}</strong></div>
    `;
  }

  if (profileEditToggleBtn) {
    const canEditSelf = currentUser.role === "Parent" || currentUser.role === "Child";
    profileEditToggleBtn.classList.toggle("hidden", !canEditSelf || isProfileEditing);
  }

  if (profileEditForm) {
    const canEditSelf = currentUser.role === "Parent" || currentUser.role === "Child";
    profileEditForm.classList.toggle("hidden", !canEditSelf || !isProfileEditing);

    if (canEditSelf) {
      profileNameInput.value = currentUser.name || "";
      profileEmailInput.value = currentUser.email || "";
      profilePasswordInput.value = "";
    }
  }
}

function getHistoryEntryLabel(index) {
  if (index === 0) {
    return { label: "Current", type: "normal" };
  }

  if (index === 1) {
    return { label: "Previous", type: "warning" };
  }

  return { label: "Past", type: "warning" };
}

function renderHealthTable(records) {
  const filteredRecords = getFilteredHealthRecords(records);
  healthDataBody.innerHTML = "";

  if (!filteredRecords.length) {
    healthDataBody.innerHTML =
      '<tr><td colspan="9" class="empty-state">No matching health history found.</td></tr>';
    return;
  }

  filteredRecords.forEach((record, index) => {
    const status = calculateStatus(record.heartRate, record.oxygen, record.bp);
    const entry = getHistoryEntryLabel(index);
    const detail = record.alert && record.alert.message ? record.alert.message : "Vitals within expected range.";
    const patientName = getRecordPatientName(record);
    const row = document.createElement("tr");

    row.innerHTML = `
      <td><span class="status-badge status-${entry.type}">${entry.label}</span></td>
      <td>${new Date(record.createdAt).toLocaleString()}</td>
      <td>${patientName}</td>
      <td>${record.childId || record.patientId}</td>
      <td>${record.heartRate} bpm</td>
      <td>${record.oxygen}%</td>
      <td>${record.bp}</td>
      <td><span class="status-badge status-${status.type}">${status.label}</span></td>
      <td>${detail}</td>
    `;

    healthDataBody.appendChild(row);
  });
}

function renderAlerts(records) {
  alertsList.innerHTML = "";

  if (!records.length) {
    alertsList.innerHTML = '<p class="empty-state">No recent alerts.</p>';
    return;
  }

  records.forEach((record) => {
    const typeClass =
      record.alert && record.alert.level === "critical" ? "critical" : "warning";
    const meta =
      record.type === "emergency"
        ? `Emergency for child ${record.childId || record.patientId}`
        : `Child ID: ${record.childId || record.patientId}`;
    const detail =
      record.type === "emergency" && record.emergency && record.emergency.triggeredBy
        ? `${record.alert ? record.alert.message : "Emergency request"} by ${
            record.emergency.triggeredBy.name || record.emergency.triggeredBy.email
          }`
        : record.alert
        ? record.alert.message
        : "Please check child vitals.";

    const item = document.createElement("div");
    item.className = `alert-item ${typeClass}`;
    item.innerHTML = `
      <div>
        <strong>${record.alert ? record.alert.title : "Alert"}</strong><br>
        <small>${meta} - ${detail}</small>
      </div>
      <span>${new Date(record.createdAt).toLocaleTimeString()}</span>
    `;

    alertsList.appendChild(item);
  });
}

function renderSummary(summary) {
  summaryTotalRecords.textContent = summary.totalRecords || 0;
  summaryActiveAlerts.textContent = summary.activeAlerts || 0;
  summaryOpenEmergencies.textContent = summary.openEmergencies || 0;
  summaryLatestPatient.textContent = summary.latestPatientId || "No data";
}

function renderAnalysis(analysis) {
  const riskLevel = analysis.riskLevel || "normal";
  analysisRiskBadge.textContent = riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1);
  analysisRiskBadge.className = "status-badge";

  if (riskLevel === "critical" || riskLevel === "alert") {
    analysisRiskBadge.classList.add("status-critical");
  } else if (riskLevel === "warning") {
    analysisRiskBadge.classList.add("status-warning");
  } else {
    analysisRiskBadge.classList.add("status-normal");
  }

  analysisAvgHeartRate.textContent =
    analysis.averages && analysis.averages.heartRate != null
      ? `${analysis.averages.heartRate} bpm`
      : "-";
  analysisAvgOxygen.textContent =
    analysis.averages && analysis.averages.oxygen != null
      ? `${analysis.averages.oxygen}%`
      : "-";
  analysisAvgBp.textContent =
    analysis.averages &&
    analysis.averages.systolic != null &&
    analysis.averages.diastolic != null
      ? `${analysis.averages.systolic}/${analysis.averages.diastolic}`
      : "-";
  analysisTotalSamples.textContent = analysis.totalSamples || 0;
  analysisHeartTrend.textContent =
    (analysis.trends && analysis.trends.heartRate) || "Heart rate trend unavailable";
  analysisOxygenTrend.textContent =
    (analysis.trends && analysis.trends.oxygen) || "Oxygen trend unavailable";
  analysisBpTrend.textContent =
    (analysis.trends && analysis.trends.systolic) || "Systolic BP trend unavailable";
  analysisRecommendation.textContent =
    analysis.recommendation || "Vitals are stable. Keep monitoring in real time.";
}

function connectSocket() {
  if (!currentUser || !jwtToken || typeof window.io !== "function") {
    setLiveStatus(false);
    return;
  }

  if (socket) {
    socket.disconnect();
  }

  socket = window.io(API_BASE_URL, {
    auth: {
      token: jwtToken,
    },
    transports: ["websocket", "polling"],
  });

  socket.on("connect", () => setLiveStatus(true));
  socket.on("disconnect", () => setLiveStatus(false));
  socket.on("connection:ready", () => setLiveStatus(true));
  socket.on("health:created", handleRealtimeRefresh);
  socket.on("alert:created", handleRealtimeRefresh);
  socket.on("emergency:created", handleRealtimeRefresh);
  socket.on("management:updated", handleRealtimeManagementRefresh);
  socket.on("analysis:updated", (payload) => {
    if (!payload) {
      return;
    }

    if (currentUser.role === "CareManager") {
      if (!selectedChildId || payload.childId === selectedChildId) {
        renderAnalysis(payload.analysis || {});
      }
      return;
    }

    renderAnalysis(payload.analysis || {});
  });
}

async function handleRealtimeRefresh(payload) {
  await fetchAlerts();

  if (currentUser.role === "CareManager") {
    if (!selectedChildId && payload && payload.childId) {
      selectedChildId = payload.childId;
      if (dataChildSelect) {
        dataChildSelect.value = payload.childId;
      }
    }

    await Promise.all([fetchParents(), fetchChildren()]);
    if (!payload || !payload.childId || payload.childId === selectedChildId) {
      await Promise.all([
        fetchSummary(selectedChildId),
        fetchHealthData(selectedChildId),
        fetchAnalysis(selectedChildId),
      ]);
    }
    return;
  }

  await Promise.all([fetchSummary(), fetchHealthData(), fetchAnalysis()]);
}

async function handleRealtimeManagementRefresh() {
  if (!currentUser || currentUser.role !== "CareManager") {
    return;
  }

  await Promise.all([fetchParents(), fetchChildren(), fetchAlerts()]);

  if (selectedChildId) {
    await Promise.all([
      fetchSummary(selectedChildId),
      fetchHealthData(selectedChildId),
      fetchAnalysis(selectedChildId),
    ]);
    return;
  }

  await Promise.all([fetchSummary(), fetchHealthData(), fetchAnalysis()]);
}

function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  setLiveStatus(false);
}

function setLiveStatus(isConnected) {
  liveIndicator.textContent = isConnected ? "Live" : "Offline";
  liveIndicator.classList.toggle("connected", isConnected);
  liveIndicator.classList.toggle("disconnected", !isConnected);
}

init();
