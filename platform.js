// ========== CONFIGURACIÓN GLOBAL ==========
// IMPORTANTE: El archivo api.js debe estar cargado antes que este archivo
// <script src="api.js"></script>
// <script src="platform.js"></script>

// ========== DECLARACIONES DE FUNCIONES EXTERNAS ==========
// Estas funciones se definen en archivos externos y pueden no estar disponibles
// api.js
let loadFromDatabase, saveToDatabase, API;
// notes.js
let renderNotesWidget, destroyNotesWidget, initNotesSystem, renderNotesDashboard, renderOwnerNotes;
// alerts.js
let renderAlertsDashboard;
// withdrawals.js
let renderPartnerWithdrawals, renderOwnerWithdrawals;
// cajaFuerte.js
let renderOwnerCajaFuerte;
// ventas.js
let registrarVenta;
// chat.js
let CommunityChat, ChatBot;

const CONFIG = {
  API_BASE_URL: "https://afulltrader.com/api", // Base URL para las APIs PHP
  OWNERS: [
    {
      email: "kevin.roldan@afulltrader.com",
      password: "owner",
      name: "Kevin Roldán",
    },
    {
      email: "alexis.bernal@afulltrader.com",
      password: "owner",
      name: "Alexis Bernal",
    },
    {
      email: "kevin.kwast@afulltrader.com",
      password: "owner",
      name: "Kevin Kwast",
    },
    {
      email: "giuseppe@afulltrader.com",
      password: "owner",
      name: "Giuseppe",
    },
  ],
  PROFESORES: ["Kevin Roldán", "Alexis Bernal", "Kevin Kwast"],
  DISCORD_WEBHOOKS: {
    usuariosRegistrados:
      "https://discord.com/api/webhooks/1443814279663980565/V8DWu5WsGED1RFWO5RZ9DwAX1LXJaoOl-VAZgnPSiQPAyK9rZTFd-9qI2WsCQcY02k4k",
    alumnoActivado:
      "https://discord.com/api/webhooks/1443814577518153728/StIRRjTdOBT4DdBGFyCedte4BTJGUYymOczvaZM2tUBowc9jSQbjsM5it6cD8tqthX7U",
    planVencido:
      "https://discord.com/api/webhooks/1443814723111092265/d68KGkMUmZXBBSsJCRqHbWFKJEtzl6hvv8-sOHpqHIOD_yJDFUzg184SCNeSuhA_VVwf",
    solicitudPartner:
      "https://discord.com/api/webhooks/1443814992049602694/b698FRP1BLHAOCKnvDVA1Iq5wfpMAy9xYPLhIzoR2i6_gd7E07WbdFau7xogus6wvHSR",
    partnerReferido:
      "https://discord.com/api/webhooks/1443817769702527036/QtUWgnSZ7ENero3PzArhYPpBM7ga1bpZaof1YLcn1jD0-oXpGyDxMgRsRuTsdHzYIREk",
  },
};

// ========== ESTADO DE LA APLICACIÓN ==========
// Los datos ahora se cargan desde la base de datos MySQL via api.js
let appState = {
  currentUser: null,
  currentView: "login",
  activeRole: null, // Rol activo que el usuario está usando actualmente
  sessionStartTime: null,
  users: [],
  students: [],
  partners: [],
  trades: [],
  resources: [],
  recordedClasses: [], // Estructura: { teacherId, teacherName, modules: [{moduleId, moduleName, thumbnail, lessons: [{lessonId, name, loomUrl, thumbnail, createdAt}]}] }
  payments: [], // Pagos pendientes y confirmados
  // Los usuarios pueden tener múltiples roles:
  // - role: "USER" | "ALUMNO" | "PARTNER" | "PROFESOR"
  // - isProfesor: true/false (permiso adicional)
  // - isPartner: true/false (permiso adicional)
  calendarEvents: [], // Eventos del calendario (se cargan desde DB)
  liveClasses: [], // Clases en vivo (se cargan desde DB)
  liveClassReactions: [], // Reacciones (se cargan desde DB)
  ventas: [], // Ventas registradas (se cargan desde DB)
  comisiones: [], // Comisiones calculadas (se cargan desde DB)
  auditLogs: [], // Logs de auditoría (se cargan desde DB)
  tradingAlerts: [], // Alertas de trading (se cargan desde DB)
  withdrawals: [], // Retiros (se cargan desde DB)
  notes: [], // Notas del usuario (se cargan desde DB)
  webhooks: {
    usuariosRegistrados: "",
    alumnoActivado: "",
    planVencido: "",
    solicitudPartner: "",
    partnerReferido: "",
    auditoriaCritica: "",
  },
};

function getDefaultAvatar(name) {
  // Placeholder simple sin avatares personalizados
  // Solo se usa cuando el usuario NO ha subido foto
  return `data:image/svg+xml,${encodeURIComponent(`
    <svg width="150" height="150" xmlns="http://www.w3.org/2000/svg">
      <rect width="150" height="150" fill="#cccccc"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
            font-family="Arial, sans-serif" font-size="14" fill="#666666">
        Sin foto
      </text>
    </svg>
  `)}`;
}

// ========== INICIALIZACIÓN ==========
document.addEventListener("DOMContentLoaded", () => {
  initApp();
});

// Migración de links antiguos para partners
function migrateReferralLinks() {
  let updated = false;
  if (appState.users) {
    // Verificar si appState.users existe
    appState.users.forEach((user) => {
      if (
        user.partnerLink &&
        user.partnerLink.includes("area-miembros.html?ref=")
      ) {
        user.partnerLink = user.partnerLink.replace(
          "area-miembros.html?ref=",
          "platform.html?ref=",
        );
        updated = true;
      }
    });
  }

  if (updated) {
    saveToLocalStorage();
  }
}

async function initApp() {
  // Cargar datos desde la base de datos MySQL
  try {
    if (typeof loadFromDatabase === 'function') {
      await loadFromDatabase();
      console.log('[Platform] Datos cargados desde la base de datos');
    } else {
      // Fallback a localStorage si api.js no está disponible
      loadFromLocalStorage();
      console.log('[Platform] Datos cargados desde localStorage (fallback)');
    }
  } catch (error) {
    console.error('[Platform] Error cargando datos, usando localStorage:', error);
    loadFromLocalStorage();
  }
  
  loadTheme(); // Cargar el tema guardado
  loadSidebarState();

  // Verificar si hay un código de partner en la URL
  captureReferralCode(); // <-- Se usa la nueva función aquí
  migrateReferralLinks();
  fixTableScrollbarStyles(); // <--- Inyectar corrección de estilos visuales
  renderCurrentView();
  injectCalendarStyles();
  // Ejecutar chequeo de planes vencidos al inicio
  checkExpiredPlans();
  initNotesSystem(); // funcion de las notas
}

// ========== GESTIÓN DEL TEMA (MODO OSCURO/CLARO) ==========
function loadTheme() {
  const savedTheme = localStorage.getItem("afullTraderTheme") || "dark";
  applyTheme(savedTheme);
}

function applyTheme(theme) {
  if (theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  localStorage.setItem("afullTraderTheme", theme);
}

function toggleTheme() {
  const currentTheme = localStorage.getItem("afullTraderTheme") || "dark";
  const newTheme = currentTheme === "dark" ? "light" : "dark";
  applyTheme(newTheme);

  // Actualizar el checkbox
  // const themeCheckbox = document.getElementById("themeToggle") // Esta línea fue eliminada en el cambio
  // if (themeCheckbox) { // Esta línea fue eliminada en el cambio
  //   themeCheckbox.checked = newTheme === "light" // Esta línea fue eliminada en el cambio
  // } // Esta línea fue eliminada en el cambio

  // Recargar la vista para asegurar que el cambio de tema se aplique globalmente
  renderCurrentView();
}

function getThemeToggleHTML() {
  const currentTheme = localStorage.getItem("afullTraderTheme") || "dark";
  const isLight = currentTheme === "light";

  return `
    <div class="theme-toggle-container">
      <button class="theme-toggle-btn" onclick="toggleTheme()" title="${
        isLight ? "Cambiar a Modo Oscuro" : "Cambiar a Modo Claro"
      }">
        <span class="theme-icon">${isLight ? "🌙" : "☀️"}</span>
      </button>
    </div>
  `;
}

// ========== PERSISTENCIA DE DATOS ==========
// Ahora se usa la base de datos MySQL en lugar de localStorage
// Las funciones saveToDatabase() y loadFromDatabase() están definidas en api.js

function saveToLocalStorage() {
  // Guardar en la base de datos (función async, no bloqueante)
  if (typeof saveToDatabase === 'function') {
    saveToDatabase().catch(err => {
      console.error('[Platform] Error al guardar en DB:', err);
      // Fallback a localStorage
      localStorage.setItem("afullTraderData", JSON.stringify(appState));
    });
  } else {
    // Fallback si api.js no está cargado
    localStorage.setItem("afullTraderData", JSON.stringify(appState));
  }
}

function loadFromLocalStorage() {
  // Esta función ahora es un fallback, los datos principales vienen de loadFromDatabase()
  const saved = localStorage.getItem("afullTraderData");
  if (saved) {
    try {
      const data = JSON.parse(saved);
      // Fusionar datos existentes con los cargados, priorizando los cargados
      appState = { ...appState, ...data };
    } catch (error) {
      console.error("Error al cargar datos:", error);
      localStorage.removeItem("afullTraderData");
    }
  }

  // INICIO: Cargar eventos por defecto si no existen
  if (!appState.calendarEvents || appState.calendarEvents.length === 0) {
    appState.calendarEvents = [
      {
        id: 1,
        day: "Lunes",
        timeAr: "11 AM",
        timePe: "9 AM",
        title: "Operamos (EN VIVO)",
        type: "vivo",
      },
      {
        id: 2,
        day: "Lunes",
        timeAr: "3 PM",
        timePe: "1 PM",
        title: "Clase Educativa",
        type: "live",
      },
      {
        id: 3,
        day: "Lunes",
        timeAr: "10 PM",
        timePe: "8 PM",
        title: "INTRODUCCIÓN A LOS MERCADOS",
        type: "trading",
      },
      {
        id: 4,
        day: "Martes",
        timeAr: "11 AM",
        timePe: "9 AM",
        title: "Operamos (EN VIVO)",
        type: "vivo",
      },
      {
        id: 5,
        day: "Martes",
        timeAr: "3 PM",
        timePe: "1 PM",
        title: "Clase Educativa",
        type: "live",
      },
      {
        id: 6,
        day: "Martes",
        timeAr: "11 PM",
        timePe: "9 PM",
        title: "MARATON FREE",
        type: "trading",
      },
      {
        id: 7,
        day: "Miércoles",
        timeAr: "11 AM",
        timePe: "9 AM",
        title: "Operamos (EN VIVO)",
        type: "vivo",
      },
      {
        id: 8,
        day: "Miércoles",
        timeAr: "10 PM",
        timePe: "8 PM",
        title: "INTRODUCCIÓN A LOS MERCADOS",
        type: "trading",
      },
      {
        id: 9,
        day: "Miércoles",
        timeAr: "11 PM",
        timePe: "9 PM",
        title: "Clase Educativa",
        type: "live",
      },
      {
        id: 10,
        day: "Jueves",
        timeAr: "11 AM",
        timePe: "9 AM",
        title: "Operamos (EN VIVO)",
        type: "vivo",
      },
      {
        id: 11,
        day: "Jueves",
        timeAr: "10 PM",
        timePe: "8 PM",
        title: "INTRODUCCIÓN A LOS MERCADOS",
        type: "trading",
      },
      {
        id: 12,
        day: "Jueves",
        timeAr: "11 PM",
        timePe: "9 PM",
        title: "Clase Educativa",
        type: "live",
      },
      {
        id: 13,
        day: "Viernes",
        timeAr: "11 AM",
        timePe: "9 AM",
        title: "Operamos (EN VIVO)",
        type: "vivo",
      },
      {
        id: 14,
        day: "Sábado",
        timeAr: "11 PM",
        timePe: "9 PM",
        title: "NOCHE DE TESTIMONIOS",
        type: "trading",
      },
      {
        id: 15,
        day: "Domingo",
        timeAr: "11 PM",
        timePe: "9 PM",
        title: "APERTURA DEL MERCADO",
        type: "trading",
      },
    ];
    saveToLocalStorage();
  }
  // FIN AGREGADO

  if (!appState.users || appState.users.length === 0) {
    appState.users = [
      {
        id: 1001,
        name: "Juan Pérez",
        email: "juan.perez@example.com",
        country: "Argentina",
        phone: "+54 11 1234-5678",
        password: "user123",
        role: "USER",
        nickname: "",
        photo: "", // Inicialmente vacío, se usará getDefaultAvatar
        createdAt: new Date().toISOString(),
        // Campos adicionales para roles
        isProfesor: false,
        isPartner: false,
        lastActivity: new Date().toISOString(), // Para alertas de inactividad
      },
      {
        id: 1002,
        name: "María González",
        email: "maria.gonzalez@example.com",
        country: "México",
        phone: "+52 55 1234-5678",
        password: "user123",
        role: "USER",
        nickname: "",
        photo: "", // Inicialmente vacío, se usará getDefaultAvatar
        createdAt: new Date().toISOString(),
        isProfesor: false,
        isPartner: false,
        lastActivity: new Date().toISOString(),
      },
      {
        id: 1003,
        name: "Carlos Rodríguez",
        email: "carlos.rodriguez@example.com",
        country: "Colombia",
        phone: "+57 1 234-5678",
        password: "user123",
        role: "USER",
        nickname: "",
        photo: "", // Inicialmente vacío, se usará getDefaultAvatar
        createdAt: new Date().toISOString(),
        isProfesor: false,
        isPartner: false,
        lastActivity: new Date().toISOString(),
      },
    ];
    // Guardar los usuarios iniciales si no existen
    saveToLocalStorage();
  }

  // Inicializar recordedClasses si no existe
  if (!appState.recordedClasses) {
    appState.recordedClasses = [];
  }

  // Cargar clases en vivo y reacciones del localStorage
  appState.liveClasses = JSON.parse(localStorage.getItem("liveClasses")) || [];
  appState.liveClassReactions =
    JSON.parse(localStorage.getItem("liveClassReactions")) || [];

  // Si el usuario ya estaba logueado, restaurar su activeRole
  if (appState.currentUser && !appState.activeRole) {
    appState.activeRole = getUserPrimaryRole(appState.currentUser);
  }
}

// ========== VERIFICAR REFERIDO DE PARTNER ==========
// <-- Se renombra esta función a captureReferralCode() y se actualiza su lógica -->
function captureReferralCode() {
  const urlParams = new URLSearchParams(window.location.search);
  const ref = urlParams.get("ref");

  if (ref) {
    sessionStorage.setItem("referralCode", ref); // Usar el mismo nombre consistentemente
  }
}

function getPlatformUrl() {
  const currentPath = window.location.href.split("?")[0].split("#")[0];
  // Si ya estamos en platform.html, usar esa ruta, sino construirla
  if (currentPath.includes("platform.html")) {
    return currentPath;
  }
  // Construir la ruta basada en la ubicación actual
  const pathParts = currentPath.split("/");
  pathParts[pathParts.length - 1] = "platform.html";
  return pathParts.join("/");
}

// ========== AUTENTICACIÓN ==========
async function login(email, password) {
  // Verificar si es Owner (los owners se validan localmente por seguridad)
  const owner = CONFIG.OWNERS.find(
    (o) => o.email === email && o.password === password,
  );
  if (owner) {
    appState.currentUser = {
      ...owner,
      role: "OWNER",
      photo: "", // Los owners no tienen foto propia en el sistema
      isProfesor: false, // Owners no son profesores por defecto
      isPartner: false, // Owners no son partners por defecto
    };
    // Inicializar activeRole con "owner" para los dueños
    appState.activeRole = "owner";
    // <--- NUEVO: Guardar hora de entrada ---
    appState.sessionStartTime = Date.now();
    localStorage.setItem("sessionStartTime", appState.sessionStartTime);
    // ---------------------------------------
    if (typeof logActivity === "function") {
      logActivity("LOGIN", "Inicio de sesión");
    }
    saveToLocalStorage();
    navigateTo("ownerDashboard");
    return true;
  }
  
  // Intentar login via API (base de datos)
  try {
    if (typeof API !== 'undefined' && API.usuarios) {
      const response = await API.usuarios.login(email, password);
      if (response && response.user) {
        const user = response.user;
        appState.currentUser = { ...user };
        appState.activeRole = getUserPrimaryRole(user);
        appState.sessionStartTime = user.session_start_time || Date.now();
        
        // Cargar todos los datos del usuario desde la DB
        await loadFromDatabase();
        
        saveToLocalStorage();
        
        if (typeof logActivity === "function") {
          logActivity("LOGIN", `Inicio de sesión exitoso desde ${user.country || "Desconocido"}`);
        }
        if (typeof renderNotesWidget === "function") renderNotesWidget();

        // Determinar a qué dashboard llevar según roles
        if (user.is_profesor || user.isProfesor) {
          navigateTo("profesorDashboard");
        } else if (user.role === "ALUMNO") {
          navigateTo("studentDashboard");
        } else if (user.role === "PARTNER" || user.is_partner) {
          navigateTo("partnerDashboard");
        } else {
          navigateTo("userDashboard");
        }
        return true;
      }
    }
  } catch (error) {
    console.log('[Platform] Error en login API, intentando fallback local:', error.message);
  }
  
  // Fallback: Verificar usuario en appState local (para compatibilidad)
  if (typeof renderNotesWidget === "function") renderNotesWidget();
  const user = appState.users.find(
    (u) => u.email === email && u.password === password,
  );
  if (user) {
    appState.currentUser = { ...user }; // Copiar usuario para evitar mutaciones directas
    appState.activeRole = getUserPrimaryRole(user);
    saveToLocalStorage();
    if (typeof logActivity === "function") {
      logActivity("LOGIN", `Inicio de sesión exitoso desde ${user.country || "Desconocido"}`);
    }

    // Determinar a qué dashboard llevar según roles
    if (user.isProfesor) {
      navigateTo("profesorDashboard");
    } else if (user.role === "ALUMNO") {
      navigateTo("studentDashboard");
    } else if (user.role === "PARTNER") {
      navigateTo("partnerDashboard");
    } else {
      navigateTo("userDashboard");
    }
    return true;
  }
  // Usamos "error" como segundo parámetro para que salga rojo
  showNotification("Credenciales incorrectas", "error");
  return false;
}

// <-- Se renombra la función register a registerUser y se actualiza su lógica -->
async function registerUser(userData) {
  // Verificar si hay un código de referido de partner
  const partnerCode = sessionStorage.getItem("referralCode");
  let referredBy = null;

  if (partnerCode) {
    // Buscar el partner por su partnerCode
    const partner = appState.users.find((u) => u.partnerCode === partnerCode);

    if (partner && (partner.role === "PARTNER" || partner.isPartner)) {
      referredBy = partner.id;
    }
    // Limpiar el sessionStorage
    sessionStorage.removeItem("referralCode");
  }

  // Intentar registrar via API (base de datos)
  try {
    if (typeof API !== 'undefined' && API.usuarios) {
      const response = await API.usuarios.register({
        name: userData.name,
        email: userData.email,
        password: userData.password,
        country: userData.country,
        phone: userData.phone,
        referrer_id: referredBy,
      });
      
      if (response && response.id) {
        // Enviar notificación a Discord
        if (typeof notifyUserRegistered === "function") {
          notifyUserRegistered({ ...userData, id: response.id });
        }
        
        showNotification("Cuenta creada exitosamente. Ahora podés iniciar sesión.", "success");
        navigateTo("login");
        return true;
      }
    }
  } catch (error) {
    console.error('[Platform] Error en registro API:', error);
    // Si el error es de email duplicado
    if (error.message && error.message.includes('ya está registrado')) {
      showNotification("Este email ya está registrado", "error");
      return false;
    }
  }
  
  // Fallback: Registro local (para compatibilidad cuando no hay API)
  if (appState.users.find((u) => u.email === userData.email)) {
    showNotification("Este email ya está registrado", "error");
    return false;
  }

  const newUser = {
    id: Date.now(),
    name: userData.name,
    email: userData.email,
    country: userData.country,
    phone: userData.phone,
    password: userData.password,
    role: "USER",
    nickname: "",
    photo: "",
    createdAt: new Date().toISOString(),
    referredBy: referredBy,
    isProfesor: false,
    isPartner: false,
    lastActivity: new Date().toISOString(),
  };

  appState.users.push(newUser);
  saveToLocalStorage();

  // Enviar notificación a Discord
  if (typeof notifyUserRegistered === "function") {
    notifyUserRegistered(newUser);
  }

  showNotification("Cuenta creada exitosamente. Ahora podés iniciar sesión.", "success");
  navigateTo("login");
  return true;
}

// <-- Se actualiza la llamada a register() a registerUser() -->
async function handleRegister(e) {
  e.preventDefault();
  
  // Mostrar indicador de carga
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const originalText = submitBtn ? submitBtn.innerHTML : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Registrando...';
  }
  
  try {
    const userData = {
      name: document.getElementById("registerName").value,
      email: document.getElementById("registerEmail").value,
      country: document.getElementById("registerCountry").value,
      phone: document.getElementById("registerPhone").value,
      password: document.getElementById("registerPassword").value,
    };
    await registerUser(userData);
  } catch (error) {
    console.error('[Platform] Error en handleRegister:', error);
    showNotification("Error al registrar. Intenta de nuevo.", "error");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;
    }
  }
}

async function logout() {
  // 1. CALCULAR TIEMPO DE SESIÓN Y AUDITAR
  if (typeof logActivity === "function" && appState.currentUser) {
    let durationText = "Tiempo desconocido";

    if (appState.sessionStartTime) {
      const now = Date.now();
      const diffMs = now - parseInt(appState.sessionStartTime);

      // Convertir a minutos y horas
      const minutes = Math.floor(diffMs / 60000);
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;

      if (hours > 0) {
        durationText = `${hours}h ${remainingMinutes}m`;
      } else {
        durationText = `${minutes} minutos`;
      }
    }

    // Registrar en el auditor con el detalle del tiempo
    logActivity(
      "LOGOUT",
      `Cierre de sesión. Tiempo en plataforma: ${durationText}`,
    );
  }
  
  // Cerrar sesión en el servidor
  try {
    if (typeof API !== 'undefined' && API.usuarios) {
      await API.usuarios.logout();
    }
  } catch (error) {
    console.log('[Platform] Error al cerrar sesión en servidor:', error);
  }
  
  // --> AGREGAR ESTA LÍNEA PARA QUE DESAPAREZCA EL BOTÓN:
  if (typeof destroyNotesWidget === "function") destroyNotesWidget();
  // 2. LIMPIEZA DE DATOS
  appState.currentUser = null;
  appState.activeRole = null;
  appState.sessionStartTime = null; // Limpiamos la hora de inicio

  // Limpiar localStorage específico de sesión
  localStorage.removeItem("sessionStartTime");
  saveToLocalStorage();

  // 3. REDIRECCIÓN Y UI
  navigateTo("login");
  const chatContainer = document.getElementById("chat-widget-container");
  if (chatContainer) chatContainer.style.display = "none";

  // Recargar para limpiar memoria completamente
  location.reload();
}

// ========== NAVEGACIÓN ==========
function navigateTo(view, data) {
  appState.currentView = view;
  // Si se pasa data, guardarla en appState temporalmente
  if (data !== undefined) {
    appState.viewData = data;
  } else {
    delete appState.viewData; // Limpiar si no hay data
  }
  // Ignorar logueos repetitivos del mismo dashboard para no llenar la base
  logActivity("NAVIGATION", `Visitó la vista: ${view}`); // <--- AGREGAR
  saveToLocalStorage();
  renderCurrentView();
}

function renderCurrentView() {
  const app = document.getElementById("app");

  switch (appState.currentView) {
    case "login":
      app.innerHTML = renderLogin();
      break;
    case "register":
      app.innerHTML = renderRegister();
      break;
    case "forgotPassword":
      app.innerHTML = renderForgotPassword(); // <-- ERROR: renderForgotPassword is undeclared
      break;
    case "ownerDashboard":
      app.innerHTML = renderOwnerDashboard();
      break;
    case "ownerUsers":
      app.innerHTML = renderOwnerUsers();
      break;
    case "ownerPartners":
      app.innerHTML = renderOwnerPartners();
      break;
    case "ownerPartnerDetail":
      app.innerHTML = renderOwnerPartnerDetail();
      break;
    case "ownerResources":
      app.innerHTML = renderOwnerResources();
      break;
    case "ownerClasses":
      app.innerHTML = renderOwnerClasses();
      break;
    case "ownerLiveClasses":
      app.innerHTML = renderOwnerLiveClasses();
      break;
    case "profesorLiveClasses":
      app.innerHTML = renderProfesorLiveClasses();
      break;
    case "studentLiveClasses":
      app.innerHTML = renderStudentLiveClasses();
      break;
    case "userDashboard":
      app.innerHTML = renderUserDashboard();
      break;
    case "studentDashboard":
      app.innerHTML = renderStudentDashboard();
      break;
    case "partnerDashboard":
      app.innerHTML = renderPartnerDashboard();
      break;
    case "profesorDashboard":
      app.innerHTML = renderProfesorDashboard();
      break;
    case "profesorClasses":
      app.innerHTML = renderProfesorClasses();
      break;
    case "profesorViewClasses":
      app.innerHTML = renderProfesorViewClasses();
      break;
    case "profesorPartner":
      // Cuando profesor accede a Panel Partner, cambiar temporalmente el rol
      const tempRole = appState.currentUser.role;
      appState.tempViewRole = "partner"; // Guardar que está viendo como partner
      app.innerHTML = renderPartnerDashboard();
      break;
    case "profesorReferrals":
      app.innerHTML = renderPartnerReferrals(); // Reutiliza la vista de referidos
      break;
    case "profesorResources":
      app.innerHTML = renderProfesorResources();
      break;
    case "studentBitacora":
      app.innerHTML = renderStudentBitacora();
      break;
    case "studentResources":
      app.innerHTML = renderStudentResources();
      break;
    case "studentClasses":
      app.innerHTML = renderStudentClasses();
      break;
    case "studentProfile":
      app.innerHTML = renderStudentProfile();
      break;
    case "userProfile":
      app.innerHTML = renderUserProfile();
      break;
    case "partnerReferrals":
      app.innerHTML = renderPartnerReferrals();
      break;
    case "ownerCajaFuerte":
      app.innerHTML = renderOwnerCajaFuerte();
      break;
    case "ownerDiagram":
      app.innerHTML = renderOwnerDiagram();
      break;
    default:
      app.innerHTML = renderLogin();
      break;
    case "ownerCalendar":
      app.innerHTML = renderCalendarView(true); // true = editable
      break;
    case "studentCalendar":
    case "profesorCalendar":
    case "partnerCalendar": // Si quieres que los partners también lo vean
      app.innerHTML = renderCalendarView(false); // false = solo lectura
      break;
    case "ownerAuditor": // <--- AGREGAR
      app.innerHTML = renderOwnerAuditor();
      break;
    case "ownerIntegrations":
      app.innerHTML = renderOwnerIntegrations();
      break;
    case "notesDashboard":
      app.innerHTML = renderNotesDashboard();
      break;
    case "ownerNotes":
      // Protección extra: solo owners ven esto
      if (appState.currentUser.role === "OWNER") {
        app.innerHTML = renderOwnerNotes();
      } else {
        navigateTo("notesDashboard");
      }
      break;
    case "alertsDashboard":
      app.innerHTML = renderAlertsDashboard(); // Función del nuevo archivo
      break;
    case "partnerWithdrawals":
      app.innerHTML = renderPartnerWithdrawals();
      break;
    case "ownerWithdrawals":
      app.innerHTML = renderOwnerWithdrawals();
      break;
  }
}

// ========== VISTAS - LOGIN ==========
function renderLogin() {
  // Verificar si hay un código de partner en la URL
  const urlParams = new URLSearchParams(window.location.search);
  const partnerCode = urlParams.get("ref");
  const partnerMessage = partnerCode
    ? '<div class="alert alert-info">Te estás registrando con un link de referido de Partner</div>'
    : "";

  return `
    <div class="auth-container">
      <div class="auth-box">
        <div class="logo-container">
          <h1>AFULL TRADER</h1>
          <p>Bienvenido a tu plataforma de trading</p>
        </div>

        ${partnerMessage}

        <form onsubmit="handleLogin(event)">
          <div class="form-group">
            <label>Email</label>
            <input type="email" class="form-control" id="loginEmail" required>
          </div>

          <div class="form-group">
            <label>Contraseña</label>
            <input type="password" class="form-control" id="loginPassword" required>
          </div>

          <button type="submit" class="btn btn-primary">Iniciar Sesión</button>
        </form>

        <div class="divider">
          <span>o</span>
        </div>

        <button class="btn btn-secondary" onclick="navigateTo('register')">
          Crear Cuenta Nueva
        </button>

        <p class="text-center" style="margin-top: 1rem;">
          <a href="#" class="link-text" onclick="navigateTo('forgotPassword'); return false;">
            ¿Olvidaste tu contraseña?
          </a>
        </p>
      </div>
    </div>
  `;
}

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;
  
  // Mostrar indicador de carga
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const originalText = submitBtn ? submitBtn.innerHTML : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Iniciando sesión...';
  }
  
  try {
    const success = await login(email, password);
    
    if (success && appState.currentUser) {
      // --- AÑADE ESTA LÍNEA AQUÍ ---
      if (typeof CommunityChat !== "undefined") {
        CommunityChat.init();
      }
      // -----------------------------
    }
  } catch (error) {
    console.error('[Platform] Error en handleLogin:', error);
    showNotification("Error al iniciar sesión. Intenta de nuevo.", "error");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;
    }
  }
}

// ========== VISTAS - REGISTRO ==========
function renderRegister() {
  const urlParams = new URLSearchParams(window.location.search);
  const partnerCode = urlParams.get("ref");
  const partnerMessage = partnerCode
    ? '<div class="alert alert-success">🎉 Te estás registrando con un link de referido de Partner</div>'
    : "";

  return `
    <div class="auth-container">
      <div class="auth-box">
        <div class="logo-container">
          <h1>AFULL TRADER</h1>
          <p>Crear tu cuenta</p>
        </div>

        ${partnerMessage}

        <form onsubmit="handleRegister(event)">
          <div class="form-group">
            <label>Nombre Completo</label>
            <input type="text" class="form-control" id="registerName" required>
          </div>

          <div class="form-group">
            <label>Email</label>
            <input type="email" class="form-control" id="registerEmail" required>
          </div>

          <div class="form-group">
            <label>País</label>
            <input type="text" class="form-control" id="registerCountry" required>
          </div>

          <div class="form-group">
            <label>Teléfono</label>
            <input type="tel" class="form-control" id="registerPhone" required>
          </div>

          <div class="form-group">
            <label>Contraseña</label>
            <input type="password" class="form-control" id="registerPassword" required>
          </div>

          <button type="submit" class="btn btn-primary">Crear Cuenta</button>
        </form>

        <div class="divider">
          <span>o</span>
        </div>

        <button class="btn btn-secondary" onclick="navigateTo('login')">
          Ya tengo cuenta
        </button>
      </div>
    </div>
  `;
}

// Eliminated duplicate handleRegister function as it's defined later after registerUser()

// ========== DASHBOARD OWNER ==========
// ========== DASHBOARD OWNER ==========
function renderOwnerDashboard() {
  const visibleUsersList = appState.users.filter((u) => !u.isInvisible);
  const totalUsers = appState.users.length;

  // Cálculo de correcciones pendientes
  const totalPendingCorrections = (appState.tradingAlerts || []).reduce(
    (total, alert) => {
      const pendingInThisAlert = (alert.studentSubmissions || []).filter(
        (sub) => !sub.teacherFeedback,
      ).length;
      return total + pendingInThisAlert;
    },
    0,
  );

  const totalStudents = appState.users.filter(
    (u) => u.role === "ALUMNO",
  ).length;
  const totalPartners = appState.users.filter(
    (u) => u.role === "PARTNER" || u.isPartner,
  ).length;
  const totalResources = appState.resources.length;
  const whatsappPanel =
    typeof ChatBot !== "undefined" ? ChatBot.renderOwnerWhatsAppPanel() : "";

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Dashboard Principal")} 

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">👥</div>
          <div class="stat-content">
            <div class="stat-label">Total Usuarios</div>
            <div class="stat-value">${totalUsers}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🎓</div>
          <div class="stat-content">
            <div class="stat-label">Alumnos Activos</div>
            <div class="stat-value">${totalStudents}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🤝</div>
          <div class="stat-content">
            <div class="stat-label">Partners Activos</div>
            <div class="stat-value">${totalPartners}</div>
          </div>
        </div>

        <div class="stat-card" onclick="navigateTo('alertsDashboard')" style="cursor: pointer; border: 1px solid var(--primary); background: rgba(0, 227, 150, 0.05);">
          <div class="stat-icon">📝</div>
          <div class="stat-content">
            <div class="stat-label">Análisis por Corregir</div>
            <div class="stat-value">${totalPendingCorrections}</div>
          </div>
        </div>
        </div>

      <div class="card">
        <h2>Bienvenido, ${appState.currentUser.name}</h2>
        <p>Desde aquí podés gestionar toda la plataforma.</p>
      </div> 

      ${whatsappPanel}

      <div class="card">
        <h2>Bienvenido, ${appState.currentUser.name}</h2>
        <p>Desde aquí podés gestionar toda la plataforma.</p>
      </div>

    </div>
  `;
}

// ========== GESTIÓN DE USUARIOS (OWNER) ==========
function renderOwnerUsers() {
  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Gestión de Usuarios")}

      <div class="card">
        <div class="card-header">
          <h2>Lista de Usuarios</h2>
          <input type="text" class="form-control" placeholder="Buscar por email o nombre..."
                 onkeyup="searchUsers(this.value)" style="max-width: 300px;">
        </div>

        <div class="table-container" id="usersTableContainer">
          ${renderUsersTable(appState.users)}
        </div>
      </div>
    </div>
  `;
}

function renderUsersTable(users) {
  const visibleUsers = users.filter((u) => !u.isInvisible);
  if (visibleUsers.length === 0) {
    return '<p class="text-muted">No hay usuarios registrados.</p>';
  }

  return `
    <table>
      <thead>
        <tr>
          <th>Foto</th>
          <th>Nombre</th>
          <th>Email</th>
          <th>País</th>
          <th>Rol Actual</th>
          <th>Permisos</th>
          <th>Fecha Registro</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>
        ${visibleUsers
          .map((user) => {
            const displayRole = user.role === "PARTNER" ? "USER" : user.role;
            const isPaused = user.isPaused === true;

            return `
          <tr>
            <td>
              <div class="user-photo-container" style="width: 35px; height: 35px;">
                <img src="${
                  user.photo && user.photo.trim() !== ""
                    ? user.photo
                    : getDefaultAvatar(user.name)
                }"
                     alt="${user.name}"
                     class="user-table-photo"
                     style="width: 100%; height: 100%;"
                     onerror="this.src='${getDefaultAvatar(user.name)}'">
              </div>
            </td>
            <td>${user.name}</td>
            <td>${user.email}</td>
            <td>${user.country}</td>
            <td>
              <span class="badge badge-${
                displayRole === "ALUMNO"
                  ? "success"
                  : displayRole === "PROFESOR"
                    ? "warning"
                    : "secondary"
              }">
                ${displayRole}
              </span>
              ${
                isPaused
                  ? '<br><span class="badge badge-warning" style="margin-top:4px; font-size: 0.6rem;">⏸️ PAUSADO</span>'
                  : ""
              }
            </td>
            <td>
              <div style="display: flex; gap: 0.25rem; flex-wrap: wrap;">
                ${
                  user.isPartner
                    ? '<span class="badge badge-info" style="font-size: 0.7rem;">🤝 Partner</span>'
                    : ""
                }
              </div>
            </td>
            <td>${new Date(user.createdAt).toLocaleDateString("es-AR")}</td>
            <td>
              <div style="display: flex; align-items: center;">
                
                ${
                  // Botón Pausar/Reanudar (Solo Alumnos)
                  user.role === "ALUMNO"
                    ? isPaused
                      ? `<button class="btn-circle btn-info" onclick="toggleStudentPause(${user.id}, false)" title="Reanudar Plan">▶️</button>`
                      : `<button class="btn-circle btn-secondary" onclick="toggleStudentPause(${user.id}, true)" title="Pausar Plan">⏸️</button>`
                    : ""
                }

                ${
                  // Botón Hacer Alumno / Quitar Alumno
                  user.role === "USER" || user.role === "PARTNER"
                    ? `<button class="btn-circle btn-success" onclick="changeUserRole(${user.id}, 'ALUMNO')" title="Hacer Alumno">🎓</button>`
                    : ""
                }
                ${
                  user.role === "ALUMNO"
                    ? `<button class="btn-circle btn-warning" onclick="changeUserRole(${user.id}, 'USER')" title="Quitar Alumno (Volver a Usuario)">👤</button>`
                    : ""
                }

                ${
                  // Botón Partner
                  !user.isPartner
                    ? `<button class="btn-circle btn-info" onclick="togglePartnerPermission(${user.id}, true)" title="Dar permiso Partner">🤝</button>`
                    : `<button class="btn-circle btn-danger" onclick="togglePartnerPermission(${user.id}, false)" title="Quitar permiso Partner">🚫</button>`
                }

                ${
                  // Botón Profesor
                  !user.isProfesor
                    ? `<button class="btn-circle btn-accent" onclick="toggleProfesorPermission(${user.id}, true)" title="Hacer Profesor">👨‍🏫</button>`
                    : `<button class="btn-circle btn-danger" onclick="toggleProfesorPermission(${user.id}, false)" title="Quitar Profesor">❌</button>`
                }
                
                <button class="btn-circle btn-danger" onclick="deleteUser(${
                  user.id
                })" title="Eliminar Usuario Definitivamente">
                  🗑️
                </button>
              </div>
            </td>
          </tr>
        `;
          })
          .join("")}
      </tbody>
    </table>
  `;
}

function toggleStudentPause(userId, shouldPause) {
  const user = appState.users.find((u) => u.id === userId);
  const actionType = shouldPause ? "PAUSE" : "RESUME";
  if (!user) return;

  if (shouldPause) {
    // === PAUSAR ===
    if (
      !confirm(
        `¿Deseas pausar el plan de ${user.name}? \nEl tiempo dejará de correr hasta que lo reanudes.`,
      )
    )
      return;

    user.isPaused = true;
    logActivity(
      `STUDENT_${actionType}`,
      `Cambió estado de pausa del alumno: ${user.name} (${user.email})`,
      userId,
    );
    user.pauseStartDate = new Date().toISOString(); // Guardamos cuándo se pausó

    showNotification(
      `⏸️ Plan de ${user.name} pausado correctamente.`,
      "success",
    );
  } else {
    // === REANUDAR (PLAY) ===
    if (!user.pauseStartDate) {
      // Si por error no tiene fecha de inicio de pausa, solo quitamos el estado
      user.isPaused = false;
    } else {
      // Calcular cuánto tiempo estuvo pausado
      const pauseStart = new Date(user.pauseStartDate);
      const now = new Date();

      // Diferencia en milisegundos
      const timePaused = now.getTime() - pauseStart.getTime();

      // Obtener vencimiento actual y sumarle el tiempo pausado
      const currentExpiry = new Date(user.planExpiry);
      const newExpiry = new Date(currentExpiry.getTime() + timePaused);

      user.planExpiry = newExpiry.toISOString();

      // Limpiar datos de pausa
      user.isPaused = false;
      delete user.pauseStartDate;

      // Calcular días extendidos para el mensaje
      const daysExtended = Math.ceil(timePaused / (1000 * 60 * 60 * 24));
      alert(
        `✅ Plan reanudado.\n\nSe han extendido ${daysExtended} días al vencimiento del alumno por el tiempo que estuvo en pausa.`,
      );
    }
  }

  saveToLocalStorage();
  renderCurrentView(); // Recargar la tabla para ver cambios
}

function searchUsers(query) {
  const filteredUsers = appState.users.filter(
    (user) =>
      !user.isInvisible && // <--- AGREGADO: Filtro de invisibilidad
      (user.name.toLowerCase().includes(query.toLowerCase()) ||
        user.email.toLowerCase().includes(query.toLowerCase())),
  );

  const container = document.getElementById("usersTableContainer");
  if (container) {
    container.innerHTML = renderUsersTable(filteredUsers);
  }
}

async function changeUserRole(userId, role) {
  const user = appState.users.find((u) => u.id === userId);
  if (!user) return;

  const oldRole = user.role;

  if (role === "ALUMNO") {
    const selectedPlan = await showPlanSelectionModal(userId);

    if (!selectedPlan) {
      return; // Usuario canceló
    }

    user.role = role;
    user.planType = selectedPlan.name;
    user.planStartDate = new Date().toISOString();
    user.planExpiry = new Date(
      Date.now() + selectedPlan.days * 24 * 60 * 60 * 1000,
    ).toISOString();
    user.expiryNotified = false;

    // Registrar venta y calcular comisiones
    if (typeof registrarVenta === "function") {
      await registrarVenta(user, selectedPlan);
    }
    notifyAlumnoActivated(user);

    if (user.referredBy) {
      const partner = appState.users.find((u) => u.id === user.referredBy);
      if (partner) {
        notifyPartnerAlumnoActivated(partner, user);
      }
    }
  } else if (role === "PARTNER") {
    // Generar código único de partner
    user.role = role;
    user.partnerCode = generatePartnerCode();
    user.partnerLink = `${getPlatformUrl()}?ref=${user.partnerCode}`;
  } else {
    // Si se quita rol de Alumno
    if (oldRole === "ALUMNO") {
      // Marcar venta como inactiva
      const ventas = JSON.parse(localStorage.getItem("ventas")) || [];
      const ventaUsuario = ventas.find(
        (v) => v.alumno_id === userId && v.activo,
      );
      if (ventaUsuario) {
        ventaUsuario.activo = false;
        localStorage.setItem("ventas", JSON.stringify(ventas));
      }

      delete user.planType;
      delete user.planStartDate;
      delete user.planExpiry;
    }
    // Si se quita rol de Partner
    if (oldRole === "PARTNER") {
      delete user.partnerCode;
      delete user.partnerLink;
    }
    user.role = role; // Asignar el nuevo rol
  }

  saveToLocalStorage();
  showNotification(`Rol actualizado a ${role}`, "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("ownerUsers");
}

function deleteUser(userId) {
  if (!confirm("¿Estás seguro de eliminar este usuario?")) return;

  appState.users = appState.users.filter((u) => u.id !== userId);
  saveToLocalStorage();
  logActivity(
    "USER_DELETE",
    `Eliminó permanentemente al usuario ID: ${userId}`,
    userId,
  );
  showNotification("Usuario eliminado", "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("ownerUsers");
}

// Funciones para gestionar permisos de Profesor y Partner
function toggleProfesorPermission(userId, enable) {
  const user = appState.users.find((u) => u.id === userId);
  if (!user) return;

  if (enable) {
    // PROFESOR es obligadamente PARTNER y se elimina el rol USER
    user.role = "PROFESOR"; // Cambia el rol principal
    user.isProfesor = true;
    user.isPartner = true; // Asigna también permiso de Partner

    // Generar código de partner si no tiene
    if (!user.partnerCode) {
      user.partnerCode = generatePartnerCode();
      user.partnerLink = `${getPlatformUrl()}?ref=${user.partnerCode}`;
    }
    if (!user.referrals) {
      user.referrals = [];
    }

    showNotification(
      `✅ ${user.name} ahora es PROFESOR y PARTNER automáticamente`,
      "success",
    ); // <-- ERROR: showNotification is undeclared
  } else {
    if (
      confirm(
        "¿Estás seguro de quitar el permiso de Profesor? También perderá el acceso de Partner.",
      )
    ) {
      user.isProfesor = false;
      user.isPartner = false;
      user.role = "USER"; // Volver a rol de usuario básico
      showNotification(
        `❌ Se quitó el permiso de Profesor/Partner a ${user.name}`,
        "success",
      ); // <-- ERROR: showNotification is undeclared
    } else {
      return;
    }
  }

  saveToLocalStorage();
  navigateTo("ownerUsers");
}

function togglePartnerPermission(userId, enable) {
  const user = appState.users.find((u) => u.id === userId);
  if (!user) return;

  if (enable) {
    user.isPartner = true;
    // Si no tiene código de partner, generarlo
    if (!user.partnerCode) {
      user.partnerCode = generatePartnerCode();
      user.partnerLink = `${getPlatformUrl()}?ref=${user.partnerCode}`;
    }
    if (!user.referrals) {
      user.referrals = [];
    }
    showNotification(
      `✅ ${user.name} ahora es Partner y puede referir alumnos`,
      "success",
    ); // <-- ERROR: showNotification is undeclared
  } else {
    if (confirm("¿Estás seguro de quitar el permiso de Partner?")) {
      user.isPartner = false;
      showNotification(
        `❌ Se quitó el permiso de Partner a ${user.name}`,
        "success",
      ); // <-- ERROR: showNotification is undeclared
    } else {
      return;
    }
  }

  saveToLocalStorage();
  navigateTo("ownerUsers");
}

// ========== GESTIÓN DE PARTNERS (OWNER) ==========
function renderOwnerPartners() {
  const partners = appState.users.filter(
    (u) =>
      (!u.isInvisible && //
        u.role === "PARTNER") ||
      u.isPartner ||
      u.isProfesor, // Incluir profesores que son partners
  );

  if (partners.length === 0) {
    return `
      ${getSidebar("owner")}
      <div class="main-content">
        ${getHeaderBar("Gestión de Partners")} 
        <div class="card">
          <p class="text-muted">No hay partners registrados aún.</p>
        </div>
      </div>
    `;
  }

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Gestión de Partners")} 

      <div class="card">
        <div class="card-header">
          <h2>Partners Activos (${partners.length})</h2>
          <input type="text" class="form-control" placeholder="Buscar por email o nombre..."
                 onkeyup="searchPartners(this.value)" style="max-width: 300px;">
        </div>

        <div id="partnersContainer">
          ${renderPartnersGrid(partners)}
        </div>
      </div>
    </div>
  `;
}

function renderPartnersGrid(partners) {
  return `
    <div class="codes-grid">
      ${partners
        .map((partner) => {
          const referrals = appState.users.filter(
            (u) => u.referredBy === partner.id,
          );

          const activeAlumnos = referrals.filter((u) => u.role === "ALUMNO");

          return `
          <div class="code-card">
            <h3>${partner.name}</h3>
            <p style="color: var(--text-muted); font-size: 0.9rem; margin: 0.5rem 0;">
              ${partner.email}
            </p>

            <div style="margin: 1rem 0;">
              <div class="stat-row">
                <span>Total Referidos:</span>
                <strong>${referrals.length}</strong>
              </div>
              <div class="stat-row">
                <span>Alumnos Activos:</span>
                <strong style="color: var(--primary)">${activeAlumnos.length}</strong>
              </div>
            </div>

            <div class="code-text" style="font-size: 0.8rem; cursor: pointer;"
                 onclick="copyToClipboard('${partner.partnerLink}')">
              ${partner.partnerCode}
              <br>
              <small style="font-size: 0.7rem;">Click para copiar link</small>
            </div>

            <button class="btn btn-primary btn-sm" style="width: 100%; margin-top: 0.5rem;"
                    onclick="viewPartnerDetail(${partner.id})">
              Ver Detalle Completo
            </button>
          </div>
        `;
        })
        .join("")}
    </div>
  `;
}

function searchPartners(query) {
  const filteredPartners = appState.users.filter(
    (partner) =>
      (partner.isPartner === true || partner.isProfesor === true) &&
      (partner.name.toLowerCase().includes(query.toLowerCase()) ||
        partner.email.toLowerCase().includes(query.toLowerCase())),
  );

  const container = document.getElementById("partnersContainer");
  if (container) {
    container.innerHTML = renderPartnersGrid(filteredPartners);
  }
}

function viewPartnerDetail(partnerId) {
  // Navegar usando el ID como parámetro en la URL o hash
  // Para este ejemplo, usaremos el hash para simular una ruta
  navigateTo("ownerPartnerDetail");
  // Almacenar el ID seleccionado en appState para recuperarlo en la vista
  appState.selectedPartnerId = partnerId;
  saveToLocalStorage();
}

function renderOwnerPartnerDetail() {
  // Recuperar el ID del partner seleccionado de appState
  const partnerId = appState.selectedPartnerId;

  if (!partnerId) {
    return `
      ${getSidebar("owner")}
      <div class="main-content">
        ${getHeaderBar("Detalle del Partner")} 
        <div class="card">
          <p class="text-muted">No se ha seleccionado ningún partner.</p>
          <button class="btn btn-secondary" onclick="navigateTo('ownerPartners')">Volver a Partners</button>
        </div>
      </div>
    `;
  }

  const partner = appState.users.find((u) => u.id === partnerId);

  if (!partner) {
    return `
      ${getSidebar("owner")}
      <div class="main-content">
        ${getHeaderBar("Detalle del Partner")} 
        <div class="card">
          <p class="text-muted">Partner no encontrado. Por favor, verifica el ID o regresa al listado.</p>
          <button class="btn btn-secondary" onclick="navigateTo('ownerPartners')">Volver a Partners</button>
        </div>
      </div>
    `;
  }

  const referrals = appState.users.filter((u) => u.referredBy === partner.id);
  const activeAlumnos = referrals.filter((u) => u.role === "ALUMNO");
  const registeredUsers = referrals.filter((u) => u.role === "USER");

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Detalle del Partner")} 

      <div class="card">
        <div class="card-header">
          <h2>${partner.name}</h2>
          <div>
            <span class="badge badge-info">PARTNER</span>
            ${
              partner.isProfesor // Mostrar también si es profesor
                ? '<span class="badge badge-success">PROFESOR</span>'
                : ""
            }
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.5rem; margin: 2rem 0;">
          <div>
            <strong>Email:</strong>
            <p>${partner.email}</p>
          </div>
          <div>
            <strong>País:</strong>
            <p>${partner.country || "No especificado"}</p>
          </div>
          <div>
            <strong>Teléfono:</strong>
            <p>${partner.phone || "No especificado"}</p>
          </div>
          <div>
            <strong>Código Partner:</strong>
            <p><code>${partner.partnerCode}</code></p>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin: 1.5rem 0;">
          <div class="stat-card">
            <div class="stat-icon">👥</div>
            <div class="stat-content">
              <div class="stat-label">Total Referidos</div>
              <div class="stat-value">${referrals.length}</div>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon">✅</div>
            <div class="stat-content">
              <div class="stat-label">Alumnos Activos</div>
              <div class="stat-value">${activeAlumnos.length}</div>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon">📝</div>
            <div class="stat-content">
              <div class="stat-label">Registrados</div>
              <div class="stat-value">${registeredUsers.length}</div>
            </div>
          </div>
        </div>

        <div style="background: rgba(0,227,150,0.1); padding: 1rem; border-radius: 8px; margin: 1rem 0;">
          <strong>🔗 Link de Referido:</strong>
          <p style="word-break: break-all; margin: 0.5rem 0; font-family: monospace; font-size: 0.9rem;">
            ${partner.partnerLink}
          </p>
          <button class="btn btn-primary btn-sm" onclick="copyToClipboard('${
            partner.partnerLink
          }')">
            Copiar Link
          </button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2>Referidos (${referrals.length})</h2>
          <input type="text" class="form-control" placeholder="Buscar por email o nombre..."
                 onkeyup="searchReferrals(this.value)" style="max-width: 300px;">
        </div>

        <div id="referralsTableContainer">
          ${renderReferralsTable(referrals)}
        </div>
      </div>
    </div>
  `;
}

function renderReferralsTable(referrals) {
  if (referrals.length === 0) {
    return '<p class="text-muted">Este partner aún no tiene referidos.</p>';
  }

  return `
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Email</th>
            <th>País</th>
            <th>Rol Actual</th>
            <th>Plan</th>
            <th>Vencimiento</th>
            <th>Fecha Registro</th>
          </tr>
        </thead>
        <tbody>
          ${referrals
            .map((user) => {
              let planInfo = "-";
              let expiryInfo = "-";

              if (user.role === "ALUMNO" && user.planType) {
                planInfo = user.planType;
                if (user.planExpiry) {
                  const expiryDate = new Date(user.planExpiry);
                  const now = new Date();
                  const daysLeft = Math.ceil(
                    (expiryDate - now) / (1000 * 60 * 60 * 24),
                  );

                  if (daysLeft > 0) {
                    expiryInfo = `${expiryDate.toLocaleDateString(
                      "es-AR",
                    )}<br><small style="color: var(--primary);">(${daysLeft} días restantes)</small>`;
                  } else {
                    expiryInfo = `<span style="color: #ff4560;">VENCIDO</span>`;
                  }
                }
              }

              return `
              <tr>
                <td>${user.name}</td>
                <td>${user.email}</td>
                <td>${user.country}</td>
                <td>
                  <span class="badge badge-${
                    user.role === "ALUMNO" ? "success" : "secondary"
                  }">
                    ${user.role}
                  </span>
                </td>
                <td>${planInfo}</td>
                <td>${expiryInfo}</td>
                <td>${new Date(user.createdAt).toLocaleDateString("es-AR")}</td>
              </tr>
            `;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function searchReferrals(query) {
  const partnerId = appState.selectedPartnerId;
  const partner = appState.users.find((u) => u.id === partnerId);
  if (!partner) return;

  const referrals = appState.users.filter((u) => u.referredBy === partner.id);
  const filtered = referrals.filter(
    (user) =>
      user.name.toLowerCase().includes(query.toLowerCase()) ||
      user.email.toLowerCase().includes(query.toLowerCase()),
  );

  const container = document.getElementById("referralsTableContainer");
  if (container) {
    container.innerHTML = renderReferralsTable(filtered);
  }
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    showNotification("Link copiado al portapapeles", "success"); // <-- ERROR: showNotification is undeclared
  });
}

// ========== DASHBOARDS DE PROFESOR ==========
function renderProfesorDashboard() {
  // Contar clases del profesor
  const myClasses = appState.recordedClasses.find(
    (t) => t.teacherName === appState.currentUser.name,
  );
  const totalModules = myClasses ? myClasses.modules.length : 0;
  const totalLessons = myClasses
    ? myClasses.modules.reduce((sum, m) => sum + m.lessons.length, 0)
    : 0;

  // Si también es partner, mostrar estadísticas de referidos
  const referrals =
    appState.currentUser.isPartner || appState.currentUser.isProfesor
      ? appState.users.filter((u) => u.referredBy === appState.currentUser.id)
      : [];
  const activeAlumnos = referrals.filter((u) => u.role === "ALUMNO");

  return `
    ${getSidebar("profesor")}
    <div class="main-content">
      ${getHeaderBar("Dashboard Profesor")} 

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">📚</div>
          <div class="stat-content">
            <div class="stat-label">Mis Módulos</div>
            <div class="stat-value">${totalModules}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🎥</div>
          <div class="stat-content">
            <div class="stat-label">Mis Lecciones</div>
            <div class="stat-value">${totalLessons}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🎓</div>
          <div class="stat-content">
            <div class="stat-label">Total Clases (Biblioteca)</div>
            <div class="stat-value">${getTotalLessonsCount()}</div>
          </div>
        </div>

        ${
          (appState.currentUser.isPartner || appState.currentUser.isProfesor) &&
          referrals.length > 0
            ? `
          <div class="stat-card">
            <div class="stat-icon">👥</div>
            <div class="stat-content">
              <div class="stat-label">Mis Referidos</div>
              <div class="stat-value">${referrals.length}</div>
              <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.25rem;">
                ${activeAlumnos.length} activos
              </div>
            </div>
          </div>
        `
            : ""
        }
      </div>

      <div class="card" style="max-width: 1000px; margin: 30 auto;">

        <h2>Bienvenido, Profesor ${appState.currentUser.name} 👨‍ PROFESOR</h2>
        <p>Tienes acceso completo para gestionar tus clases y contenido educativo.</p>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; margin-top: 1.5rem;">
          <div style="background: rgba(0,227,150,0.1); padding: 1.5rem; border-radius: 12px; border: 1px solid var(--primary);">
            <h3 style="color: var(--primary); margin-bottom: 0.5rem;">📤 Subir Cursos</h3>
            <p style="font-size: 0.9rem; margin-bottom: 1rem;">Crea y organiza tus módulos y lecciones</p>
            <button class="btn btn-primary btn-block" onclick="navigateTo('profesorClasses')">
              Ir a Subir Clases
            </button>
          </div>

          <div style="background: rgba(0,143,251,0.1); padding: 1.5rem; border-radius: 12px; border: 1px solid var(--secondary);">
            <h3 style="color: var(--secondary); margin-bottom: 0.5rem;">🎥 Cursos</h3>
            <p style="font-size: 0.9rem; margin-bottom: 1rem;">Explora todas las clases disponibles</p>
            <button class="btn btn-secondary btn-block" onclick="navigateTo('profesorViewClasses')">
              Ver Todas las Clases
            </button>
          </div>

          ${
            appState.currentUser.isPartner || appState.currentUser.isProfesor
              ? `
            <div style="background: rgba(119,93,208,0.1); padding: 1.5rem; border-radius: 12px; border: 1px solid var(--accent);">
              <h3 style="color: var(--accent); margin-bottom: 0.5rem;">🤝 Panel Partner</h3>
              <p style="font-size: 0.9rem; margin-bottom: 1rem;">Gestiona tus referidos y enlace</p>
              <button class="btn btn-block" style="background: var(--accent); color: white;" onclick="navigateTo('profesorPartner')">
                Ir a Panel Partner
              </button>
            </div>
          `
              : ""
          }
        </div>
      </div>
    </div>
  `;
}

function renderProfesorClasses() {
  const allTeachers = getTeachersStructure();
  const myClasses = allTeachers.find(
    (t) => t.teacherName === appState.currentUser.name,
  );

  return `
    ${getSidebar("profesor")}
    <div class="main-content">
      ${getHeaderBar("📤 Subir Clases")} 

      <div class="card" style="max-width: 1000px; margin: 30 auto;">
        <h2>➕ Agregar Nueva Lección</h2>
        <form id="addLessonForm" onsubmit="handleAddRecordedLesson(event)">
          <input type="hidden" id="teacherSelect" value="${
            appState.currentUser.name
          }">

          <div class="form-row">
            <div class="form-group">
              <label>📚 Nombre del Módulo</label>
              <input type="text" class="form-control" id="moduleName" placeholder="Ej: Análisis Técnico Avanzado" required>
              <small>Si el módulo ya existe, se reutilizará automáticamente</small>
            </div>
          </div>
          
          <div class="form-group">
            <label>🎬 Nombre de la Lección</label>
            <input type="text" class="form-control" id="lessonName" placeholder="Ej: Introducción a los Patrones de Velas" required>
          </div>

          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <label style="margin-bottom: 0;">🔗 Link de Video (Loom o Zoom Clip)</label>
            </div>
            <input type="url" class="form-control" id="loomUrl" placeholder="Ej: https://zoom.us/clips/share/... o loom.com/share/..." required>
            <small>⚠️ Acepta enlaces de <strong>Loom</strong> o <strong>Zoom Clips</strong></small>
          </div>

          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <label style="margin-bottom: 0;">Código Embed de Zoom *</label>
              <button type="button" class="btn-sm" 
                  onclick="openZoomConverter()" 
                  style="background: var(--accent); color: white; border: none; border-radius: 8px; padding: 6px 12px; font-size: 0.75rem; display: flex; align-items: center; gap: 5px; cursor: pointer;">
                <span>🔄</span> Abrir Convertidor
              </button>
            </div>
            <textarea id="zoomClipEmbed" class="form-control" rows="4" required
              placeholder='Pega el código HTML embed completo de Zoom'></textarea>
            <small class="text-muted">El código debe empezar con &lt;div&gt; o &lt;script&gt;</small>
          </div>


          <button type="submit" class="btn btn-primary">Agregar Lección</button>
        </form>
      </div>

      <div class="card" style="max-width: 1000px; margin: 30 auto;">
        <h2>Mis Clases (${
          myClasses
            ? myClasses.modules.reduce((sum, m) => sum + m.lessons.length, 0)
            : 0
        } lecciones)</h2>
        ${
          !myClasses || myClasses.modules.length === 0
            ? `
          <p class="text-muted">No has subido clases aún. Agrega tu primera lección arriba.</p>
        `
            : `
          <div class="modules-container">
            ${myClasses.modules
              .map(
                (module) => `
              <div class="module-section">
                <div class="module-header" onclick="toggleModule('${
                  module.moduleId
                }')">
                  <span class="module-icon">📖</span>
                  <span class="module-name">${module.moduleName}</span>
                  <span class="badge badge-secondary">${
                    module.lessons.length
                  } lecciones</span>
                  <button class="btn btn-sm btn-danger" onclick="event.stopPropagation(); deleteModule('${
                    myClasses.teacherId
                  }', '${
                    module.moduleId
                  }')" style="margin-left: auto; padding: 0.25rem 0.75rem;">
                    🗑️ Eliminar Módulo
                  </button>
                  <span class="toggle-icon" id="toggle-${
                    module.moduleId
                  }">⏭️</span>
                </div>

                <div class="lessons-grid" id="lessons-${module.moduleId}">
                  ${module.lessons
                    .map((lesson) => {
                      /* --- AQUI ESTA LA CORRECCION CLAVE --- */
                      const isZoom =
                        lesson.type === "zoom" ||
                        (lesson.embedCode && lesson.embedCode.includes("<"));

                      return `
                    <div class="lesson-card" onclick="openLessonVideo('${myClasses.teacherId}', '${module.moduleId}', '${lesson.lessonId}')">
                      
                     <div class="lesson-thumbnail" style="overflow: hidden; position: relative; display: flex; align-items: center; justify-content: center;">
                        ${
                          isZoom
                            ? `<div style="width: 100%; height: 100%; transform: scale(1.02); pointer-events: none; display:flex; align-items:center; justify-content:center; background:#000;">${lesson.embedCode}</div>`
                            : `<img src="${lesson.thumbnail}" alt="${lesson.name}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27400%27 height=%27225%27%3E%3Crect fill=%27%2300E396%27 width=%27400%27 height=%27225%27/%3E%3Ctext fill=%27white%27 font-size=%2750%27 font-family=%27Arial%27 x=%2750%25%27 y=%2750%25%27 text-anchor=%27middle%27 dy=%27.3em%27%3E%F0%9F%8E%A5%3C/text%3E%3C/svg%3E'">`
                        }
                        <div class="play-overlay" style="z-index: 10; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: none;">
                           <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 6px rgba(0,0,0,0.4)); transition: transform 0.2s ease;">
                           <circle cx="12" cy="12" r="10" fill="rgba(0, 0, 0, 0.6)" stroke="white" stroke-width="1.5"/>
                           <path d="M9.5 8L16 12L9.5 16V8Z" fill="white" stroke="white" stroke-width="1.5" stroke-linejoin="round"/>
                        </svg>
                      </div>
                      <div class="lesson-info">
                        <div class="lesson-name">${lesson.name}</div>
                        <div class="lesson-duration">${isZoom ? "🎥 Curso Grabado" : "🎥 Video"}</div>
                        <div class="lesson-date" style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.25rem;">
                          📅 ${new Date(lesson.createdAt).toLocaleDateString(
                            "es-AR",
                          )}
                        </div>
                        <button class="btn btn-sm btn-danger" onclick="event.stopPropagation(); deleteLesson('${
                          myClasses.teacherId
                        }', '${module.moduleId}', '${
                          lesson.lessonId
                        }')" style="margin-top: 0.5rem; width: 100%;">
                          🗑️ Eliminar
                        </button>
                      </div>
                    </div>
                  `;
                    })
                    .join("")}
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>

    <div class="video-modal" id="videoModal">
      <div class="video-modal-content">
        <button class="video-modal-close" onclick="closeVideoModal()">✕</button>
        <h2 id="videoTitle"></h2>
        <div class="video-player-container" id="videoPlayer"></div>
        <div class="video-description">
          <h3>📝 Información</h3>
          <p id="videoDescription"></p>
        </div>
      </div>
    </div>
  `;
}

function renderProfesorViewClasses() {
  // Reutiliza la vista de estudiante para ver clases
  const teachers = getTeachersStructure();
  const allTeachers = teachers.map((t) => t.teacherName);

  return `
    ${getSidebar("profesor")}
    <div class="main-content">

      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
          <h2>📚 Biblioteca de Clases (${getTotalLessonsCount()} lecciones)</h2>
        </div>

        <div class="filters-container" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem; padding: 1.5rem; background: rgba(255, 255, 255, 0.02); border-radius: 12px; border: 1px solid var(--glass-border);">
          <div class="form-group" style="margin-bottom: 0;">
            <label>👨 Profesor</label>
            <select class="form-control" id="filterTeacher" onchange="filterLessons()">
              <option value="">Todos los profesores</option>
              ${allTeachers
                .map(
                  (teacher) => `
                <option value="${teacher}">${teacher}</option>
              `,
                )
                .join("")}
            </select>
          </div>

          <div class="form-group" style="margin-bottom: 0;">
            <label>📅 Ordenar por Fecha</label>
            <select class="form-control" id="sortOrder" onchange="filterLessons()">
              <option value="recent">Más recientes primero</option>
              <option value="oldest">Más antiguas primero</option>
            </select>
          </div>
        </div>

        ${
          teachers.length === 0
            ? `
          <div class="alert alert-info">
            <strong>No hay clases disponibles aún.</strong><br>
            Las clases grabadas aparecerán aquí cuando los profesores las suban.
          </div>
        `
            : `
          <div class="teachers-container" id="lessonsContainer">
            ${teachers
              .map(
                (teacher) => `
              <div class="teacher-section" data-teacher="${teacher.teacherName}">
                <div class="teacher-header" onclick="toggleTeacher('${teacher.teacherId}')">
                  <span class="teacher-icon">👨 PROFESOR</span>
                  <span class="teacher-name">${teacher.teacherName}</span>
                  <span class="badge badge-primary">${teacher.modules.reduce(
                    (sum, m) => sum + m.lessons.length,
                    0,
                  )} lecciones</span>
                  <span class="toggle-icon" id="toggle-${teacher.teacherId}">⏭️</span>
                </div>

                <div class="modules-container" id="modules-${teacher.teacherId}">
                  ${teacher.modules
                    .map(
                      (module) => `
                    <div class="module-section">
                      <div class="module-header" onclick="toggleModule('${module.moduleId}')">
                        <span class="module-icon">📖</span>
                        <span class="module-name">${module.moduleName}</span>
                        <span class="badge badge-secondary">${module.lessons.length} lecciones</span>
                        <span class="toggle-icon" id="toggle-${module.moduleId}">⏭️</span>
                      </div>

                      <div class="lessons-grid" id="lessons-${module.moduleId}">
                        ${module.lessons
                          .map((lesson) => {
                            // --- AQUÍ ESTÁ LA CORRECCIÓN CLAVE ---
                            // 1. Definimos la variable isZoom dentro del bloque
                            const isZoom =
                              lesson.type === "zoom" ||
                              (lesson.embedCode &&
                                lesson.embedCode.includes("<"));

                            // 2. Retornamos el string HTML usando esa variable
                            return `
                              <div class="lesson-card" data-date="${lesson.createdAt}" onclick="openLessonVideo('${teacher.teacherId}', '${module.moduleId}', '${lesson.lessonId}')">
                                <div class="lesson-thumbnail" style="overflow: hidden; position: relative; display: flex; align-items: center; justify-content: center;">
                                    ${
                                      isZoom
                                        ? `<div style="width: 100%; height: 100%; transform: scale(1.02); pointer-events: none; display:flex; align-items:center; justify-content:center; background:#000;">${lesson.embedCode}</div>`
                                        : `<img src="${lesson.thumbnail}" alt="${lesson.name}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27400%27 height=%27225%27%3E%3Crect fill=%27%2300E396%27 width=%27400%27 height=%27225%27/%3E%3Ctext fill=%27white%27 font-size=%2750%27 font-family=%27Arial%27 x=%2750%25%27 y=%2750%25%27 text-anchor=%27middle%27 dy=%27.3em%27%3E%F0%9F%8E%A5%3C/text%3E%3C/svg%3E'">`
                                    }
                                    <div class="play-overlay" style="z-index: 10; position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: none;">
                                      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 6px rgba(0,0,0,0.4)); transition: transform 0.2s ease;">
                                      <circle cx="12" cy="12" r="10" fill="rgba(0, 0, 0, 0.6)" stroke="white" stroke-width="1.5"/>
                                      <path d="M9.5 8L16 12L9.5 16V8Z" fill="white" stroke="white" stroke-width="1.5" stroke-linejoin="round"/>
                                      </svg>
                                    </div>
                                </div>
                                
                                <div class="lesson-info">
                                  <div class="lesson-name">${lesson.name}</div>
                                  <div class="lesson-duration">${isZoom ? "🎥 Curso Grabado" : "🎥 Video de Loom"}</div>
                                  <div class="lesson-date" style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.25rem;">
                                    📅 ${new Date(lesson.createdAt).toLocaleDateString("es-AR")}
                                  </div>
                                </div>
                              </div>
                            `;
                          })
                          .join("")}
                      </div>
                    </div>
                  `,
                    )
                    .join("")}
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>

    <div class="video-modal" id="videoModal">
      <div class="video-modal-content">
        <button class="video-modal-close" onclick="closeVideoModal()">✕</button>
        <h2 id="videoTitle"></h2>
        <div class="video-player-container" id="videoPlayer"></div>
        <div class="video-description">
          <h3>📝 Información</h3>
          <p id="videoDescription"></p>
        </div>
      </div>
    </div>
  `;
}

function renderProfesorPartner() {
  // Cuando un profesor accede a la vista de Partner
  const referrals = appState.users.filter(
    (u) => u.referredBy === appState.currentUser.id,
  );
  // Los alumnos activos también incluyen a quienes se vuelven profesores (si son partners)
  const activeAlumnos = referrals.filter(
    (u) => u.role === "ALUMNO" || u.isProfesor,
  );

  return `
    ${getSidebar("profesor")} {/* Mantiene el sidebar de Profesor */}
    <div class="main-content">
      ${getHeaderBar(
        "🤝 Panel Partner (Como Profesor)",
      )} {/* Título indicando modo */} 

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">👥</div>
          <div class="stat-content">
            <div class="stat-label">Total Referidos</div>
            <div class="stat-value">${referrals.length}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🎓</div>
          <div class="stat-content">
            <div class="stat-label">Alumnos Activos</div>
            <div class="stat-value">${activeAlumnos.length}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🔗</div>
          <div class="stat-content">
            <div class="stat-label">Tu Código</div>
            <div class="stat-value" style="font-size: 1.2rem;">${
              appState.currentUser.partnerCode
            }</div>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>Tu Link de Referido</h2>
        <p>Comparte este link con tus contactos para que se registren como tus referidos:</p>

        <div style="background: rgba(0,227,150,0.1); padding: 1.5rem; border-radius: 12px; margin: 1rem 0;">
          <p style="word-break: break-all; margin: 0 0 1rem 0; font-family: monospace; font-size: 0.95rem;">
            ${appState.currentUser.partnerLink}
          </p>
          <button class="btn btn-primary" onclick="copyToClipboard('${
            appState.currentUser.partnerLink
          }')">
            📋 Copiar Link
          </button>
        </div>

        <div class="alert alert-info">
          <strong>💡 Cómo funciona:</strong><br>
          Cuando alguien se registre usando tu link, automáticamente quedará registrado como tu referido.
          Podrás ver todos tus referidos en la sección "Mis Referidos".
        </div>
      </div>

      <div class="card">
        <h2>Acciones Rápidas</h2>
        <div style="display: flex; gap: 1rem; flex-wrap: wrap;">
          <button class="btn btn-primary" onclick="navigateTo('profesorDashboard')">
            Volver a Dashboard Profesor
          </button>
        </div>
      </div>
    </div>
  `;
}

// ========== DASHBOARD PARTNER ==========
function renderPartnerDashboard() {
  if (appState.currentView === "partnerDashboard") {
    // Evitar duplicados si se renderiza por otras razones
    logActivity(
      "PARTNER_VIEW",
      "Ingresó al Dashboard de Partner para ver estadísticas",
    );
  }
  const referrals = appState.users.filter(
    (u) => u.referredBy === appState.currentUser.id,
  );
  const activeAlumnos = referrals.filter((u) => u.role === "ALUMNO");

  return `
    ${getSidebar("partner")}
    <div class="main-content">
      ${getHeaderBar("Dashboard Partner")} 

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">👥</div>
          <div class="stat-content">
            <div class="stat-label">Total Referidos</div>
            <div class="stat-value">${referrals.length}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🎓</div>
          <div class="stat-content">
            <div class="stat-label">Alumnos Activos</div>
            <div class="stat-value">${activeAlumnos.length}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🔗</div>
          <div class="stat-content">
            <div class="stat-label">Tu Código</div>
            <div class="stat-value" style="font-size: 1.2rem;">${
              appState.currentUser.partnerCode
            }</div>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>Tu Link de Referido</h2>
        <p>Comparte este link con tus contactos para que se registren como tus referidos:</p>

        <div style="background: rgba(0,227,150,0.1); padding: 1.5rem; border-radius: 12px; margin: 1rem 0;">
          <p style="word-break: break-all; margin: 0 0 1rem 0; font-family: monospace; font-size: 0.95rem;">
            ${appState.currentUser.partnerLink}
          </p>
         <button class="btn btn-primary" onclick="sharePartnerLink('${appState.currentUser.partnerLink}')">
            📋 Copiar Link
          </button>
        </div>
        

        <div class="alert alert-info">
          <strong>💡 Cómo funciona:</strong><br>
          Cuando alguien se registre usando tu link, automáticamente quedará registrado como tu referido.
          Podrás ver todos tus referidos en la sección "Mis Referidos".
        </div>
      </div>
    </div>
  `;
}

function renderPartnerReferrals() {
  const referrals = appState.users.filter(
    (u) => u.referredBy === appState.currentUser.id,
  );

  const activeAlumnos = referrals.filter((u) => u.role === "ALUMNO");
  const registeredUsers = referrals.filter((u) => u.role === "USER");
  // 1. AUDITORÍA: Registrar que está revisando quién se inscribió
  logActivity(
    "PARTNER_CHECK_LIST",
    `Revisó su lista de referidos. Tiene ${activeAlumnos.length} activos y ${registeredUsers.length} registrados.`,
  );

  return `
    ${getSidebar("partner")}
    <div class="main-content">
      ${getHeaderBar("Mis Referidos")} 
      
      <div class="stats-grid" style="margin-bottom: 2rem;">
        <div class="stat-card">
          <div class="stat-icon">👥</div>
          <div class="stat-content">
            <div class="stat-label">Total Referidos</div>
            <div class="stat-value">${referrals.length}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🎓</div>
          <div class="stat-content">
            <div class="stat-label">Alumnos Activos</div>
            <div class="stat-value">${activeAlumnos.length}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">📝</div>
          <div class="stat-content">
            <div class="stat-label">Registrados</div>
            <div class="stat-value">${registeredUsers.length}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2>Lista de Referidos (${referrals.length})</h2>
        </div>

        ${
          referrals.length === 0
            ? `
          <p class="text-muted">Aún no tienes referidos. ¡Comparte tu link para empezar!</p>
          <div style="background: rgba(0,227,150,0.1); padding: 1.5rem; border-radius: 8px; margin: 1rem 0;">
            <strong>🔗 Tu Link de Referido:</strong>
            <p style="word-break: break-all; margin: 0.5rem 0; font-family: monospace; font-size: 0.9rem;">
              ${appState.currentUser.partnerLink}
            </p>
            <button class="btn btn-primary" onclick="copyToClipboard('${appState.currentUser.partnerLink}')">
              Copiar Link
            </button>
          </div>
        `
            : `
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Email</th>
                  <th>Estado</th>
                  <th>Fecha Registro</th>
                  <th>Plan</th>
                </tr>
              </thead>
              <tbody>
                ${referrals
                  .map(
                    (user) => `
                  <tr>
                    <td>${user.name}</td>
                    <td>${user.email}</td>
                    <td>
                      <span class="badge badge-${
                        user.role === "ALUMNO" ? "success" : "secondary"
                      }">
                        ${
                          user.role === "ALUMNO"
                            ? "✅ Alumno Activo"
                            : "📝 Usuario Registrado"
                        }
                      </span>
                    </td>
                    <td>${new Date(user.createdAt).toLocaleDateString(
                      "es-AR",
                    )}</td>
                    <td>${
                      user.role === "ALUMNO" ? user.planType || "N/A" : "-"
                    }</td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    </div>
  `;
}

// ========== RECURSOS Y CLASES (REUTILIZAR CÓDIGO EXISTENTE) ==========
function renderOwnerResources() {
  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Recursos Educativos")} 

      <div class="card" style="max-width: 1000px; margin: 30 auto;">
        <h2>Subir Nuevo Recurso</h2>
        <form onsubmit="handleAddResource(event)">
          <div class="form-group">
            <label>Título</label>
            <input type="text" class="form-control" id="resourceTitle" required>
          </div>
          <div class="form-group">
            <label>Descripción</label>
            <textarea class="form-control" id="resourceDescription" rows="3"></textarea>
          </div>
          <div class="form-group">
            <label>URL del Archivo</label>
            <input type="url" class="form-control" id="resourceUrl" required>
          </div>
          <div class="form-group">
            <label>Tipo</label>
            <select class="form-control" id="resourceType">
              <option value="PDF">PDF</option>
              <option value="Video">Video</option>
              <option value="Imagen">Imagen</option>
              <option value="Link">Link</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary">Subir Recurso</button>
        </form>
      </div>

      <div class="card">
        <h2>Recursos Disponibles (${appState.resources.length})</h2>
        ${
          appState.resources.length === 0
            ? `
          <p class="text-muted">No hay recursos disponibles aún.</p>
        `
            : `
          <div class="resources-grid">
            ${appState.resources
              .map(
                (resource) => `
              <div class="resource-card">
                <div class="resource-icon">📄</div>
                <h3>${resource.title}</h3>
                <p>${resource.description || ""}</p>
                <span class="badge badge-secondary">${resource.type}</span>
                <div class="btn-group" style="margin-top: 1rem;">
                  <a href="${
                    resource.url
                  }" target="_blank" class="btn btn-sm btn-primary">Ver</a>
                  <button class="btn btn-sm btn-danger" onclick="deleteResource(${
                    resource.id
                  })">Eliminar</button>
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>
  `;
}

function renderProfesorResources() {
  return `
    ${getSidebar("profesor")}
    <div class="main-content">
      ${getHeaderBar("Recursos Educativos")} 

      <div class="card" style="max-width: 1000px; margin: 30 auto;">
        <h2>Subir Nuevo Recurso</h2>
        <form onsubmit="handleAddResource(event)">
          <div class="form-group">
            <label>Título</label>
            <input type="text" class="form-control" id="resourceTitle" required>
          </div>
          <div class="form-group">
            <label>Descripción</label>
            <textarea class="form-control" id="resourceDescription" rows="3"></textarea>
          </div>
          <div class="form-group">
            <label>URL del Archivo</label>
            <input type="url" class="form-control" id="resourceUrl" required>
          </div>
          <div class="form-group">
            <label>Tipo</label>
            <select class="form-control" id="resourceType">
              <option value="PDF">PDF</option>
              <option value="Video">Video</option>
              <option value="Imagen">Imagen</option>
              <option value="Link">Link</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary">Subir Recurso</button>
        </form>
      </div>

      <div class="card">
        <h2>Recursos Disponibles (${appState.resources.length})</h2>
        ${
          appState.resources.length === 0
            ? `
          <p class="text-muted">No hay recursos disponibles aún.</p>
        `
            : `
          <div class="resources-grid">
            ${appState.resources
              .map(
                (resource) => `
              <div class="resource-card">
                <div class="resource-icon">📄</div>
                <h3>${resource.title}</h3>
                <p>${resource.description || ""}</p>
                <span class="badge badge-secondary">${resource.type}</span>
                <div class="btn-group" style="margin-top: 1rem;">
                  <a href="${
                    resource.url
                  }" target="_blank" class="btn btn-sm btn-primary">Ver</a>
                  <button class="btn btn-sm btn-danger" onclick="deleteResource(${
                    resource.id
                  })">Eliminar</button>
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>
  `;
}

function handleAddResource(e) {
  e.preventDefault();

  const newResource = {
    id: Date.now(),
    title: document.getElementById("resourceTitle").value,
    description: document.getElementById("resourceDescription").value,
    url: document.getElementById("resourceUrl").value,
    type: document.getElementById("resourceType").value,
    uploadedAt: new Date().toISOString(),
  };

  appState.resources.push(newResource);
  logActivity(
    "RESOURCE_UPLOAD",
    `Subió nuevo recurso: ${newResource.title} (${newResource.type})`,
  );
  saveToLocalStorage();
  showNotification("Recurso subido exitosamente", "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("ownerResources");
}

function deleteResource(id) {
  if (!confirm("¿Eliminar este recurso?")) return;
  appState.resources = appState.resources.filter((r) => r.id !== id);
  saveToLocalStorage();
  showNotification("Recurso eliminado", "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("ownerResources");
}

function renderOwnerClasses() {
  const teachers = getTeachersStructure();

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("📹 Clases Grabadas")} 

      <div class="card add-lesson-form" style="max-width: 1000px; margin: 30 auto;">
        <h2>➕ Agregar Nueva Lección</h2>
        <form id="addLessonForm" onsubmit="handleAddRecordedLesson(event)">
          <div class="form-row">
            <div class="form-group">
              <label>👨 Seleccionar Profesor</label>
              <select class="form-control" id="teacherSelect" required>
                <option value="">-- Selecciona un profesor --</option>
                ${CONFIG.PROFESORES.map(
                  (prof) => `
                  <option value="${prof}">${prof}</option>
                `,
                ).join("")}
              </select>
              <small>Selecciona el profesor de la lista</small>
            </div>
            <div class="form-group">
              <label>📚 Nombre del Módulo</label>
              <input type="text" class="form-control" id="moduleName" placeholder="Ej: Análisis Técnico Avanzado" required>
              <small>Si el módulo ya existe para este profesor, se reutilizará automáticamente</small>
            </div>
          </div>

          <div class="form-group">
            <label>🎬 Nombre de la Lección</label>
            <input type="text" class="form-control" id="lessonName" placeholder="Ej: Introducción a los Patrones de Velas" required>
          </div>

          <div class="form-group">
            <label>📝 Descripción de la Lección (Opcional)</label>
            <textarea class="form-control" id="lessonDescription" rows="3" placeholder="Describe el contenido de esta lección, los temas que se cubren, lo que aprenderán los alumnos..."></textarea>
            <small>Esta descripción se mostrará en el modal cuando se reproduzca el video</small>
          </div>

          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <label style="margin-bottom: 0;">🔗 Link de Video (Loom o Zoom Clip)</label>
            </div>
            <input type="url" class="form-control" id="loomUrl" placeholder="Ej: https://zoom.us/clips/share/... o loom.com/share/..." required>
            <small>⚠️ Acepta enlaces de <strong>Loom</strong> o <strong>Zoom Clips</strong></small>
          </div>

          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <label style="margin-bottom: 0;">Código Embed de Zoom *</label>
              <button type="button" class="btn-sm" 
                  onclick="openZoomConverter()" 
                  style="background: var(--accent); color: white; border: none; border-radius: 8px; padding: 6px 12px; font-size: 0.75rem; display: flex; align-items: center; gap: 5px; cursor: pointer;">
                <span>🔄</span> Abrir Convertidor
              </button>
            </div>
            <textarea id="zoomClipEmbed" class="form-control" rows="4" required
              placeholder='Pega el código HTML embed completo de Zoom'></textarea>
            <small class="text-muted">El código debe empezar con &lt;div&gt; o &lt;script&gt;</small>
          </div>


          <button type="submit" class="btn btn-primary">Agregar Lección</button>
        </form>
      </div>

      <div class="card">
        <h2>📚 Biblioteca de Clases Grabadas (${getTotalLessonsCount()} lecciones)</h2>
        ${
          teachers.length === 0
            ? `
          <p class="text-muted">No hay clases grabadas aún. Agrega tu primera lección arriba.</p>
        `
            : `
          <div class="teachers-container">
            ${teachers
              .map(
                (teacher) => `
              <div class="teacher-section">
                <div class="teacher-header" onclick="toggleTeacher('${
                  teacher.teacherId
                }')">
                  <span class="teacher-icon">👨‍ PROFESOR</span>
                  <span class="teacher-name">${teacher.teacherName}</span>
                  <span class="badge badge-primary">${teacher.modules.reduce(
                    (sum, m) => sum + m.lessons.length,
                    0,
                  )} lecciones</span>
                  <span class="toggle-icon" id="toggle-${
                    teacher.teacherId
                  }">⏭️</span>
                </div>

                <div class="modules-container" id="modules-${
                  teacher.teacherId
                }">
                  ${teacher.modules
                    .map(
                      (module) => `
                    <div class="module-section">
                      <div class="module-header" onclick="toggleModule('${
                        module.moduleId
                      }')">
                        <span class="module-icon">📖</span>
                        <span class="module-name">${module.moduleName}</span>
                        <span class="badge badge-secondary">${
                          module.lessons.length
                        } lecciones</span>
                        <button class="btn btn-sm btn-danger" onclick="event.stopPropagation(); deleteModule('${
                          teacher.teacherId
                        }', '${
                          module.moduleId
                        }')" style="margin-left: auto; padding: 0.25rem 0.75rem;">
                          🗑️ Eliminar Módulo
                        </button>
                        <span class="toggle-icon" id="toggle-${
                          module.moduleId
                        }">⏭️</span>
                      </div>

                      <div class="lessons-grid" id="lessons-${module.moduleId}">
                        ${module.lessons
                          .map((lesson) => {
                            // --- LÓGICA DE VISUALIZACIÓN CORREGIDA ---
                            const isZoom =
                              lesson.type === "zoom" ||
                              (lesson.embedCode &&
                                lesson.embedCode.includes("<"));

                            return `
                          <div class="lesson-card" onclick="openLessonVideo('${
                            teacher.teacherId
                          }', '${module.moduleId}', '${lesson.lessonId}')">
                            
                            <div class="lesson-thumbnail" style="overflow: hidden; position: relative;">
                                ${
                                  isZoom
                                    ? `<div style="width: 100%; height: 100%; transform: scale(1.02); pointer-events: none; display:flex; align-items:center; justify-content:center; background:#000;">${lesson.embedCode}</div>`
                                    : `<img src="${lesson.thumbnail}" alt="${lesson.name}" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27400%27 height=%27225%27%3E%3Crect fill=%27%2300E396%27 width=%27400%27 height=%27225%27/%3E%3Ctext fill=%27white%27 font-size=%2750%27 font-family=%27Arial%27 x=%2750%25%27 y=%2750%25%27 text-anchor=%27middle%27 dy=%27.3em%27%3E%F0%9F%8E%A5%3C/text%3E%3C/svg%3E'">`
                                }
                                <div class="play-overlay" style="z-index: 10;">▶️</div>
                            </div>

                            <div class="lesson-info">
                              <div class="lesson-name">${lesson.name}</div>
                              <div class="lesson-duration">${isZoom ? "🎥 Curso Grabado" : "🎥 Video"}</div>
                              <div class="lesson-date" style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.25rem;">
                                📅 ${new Date(
                                  lesson.createdAt,
                                ).toLocaleDateString("es-AR")}
                              </div>
                              <button class="btn btn-sm btn-danger" onclick="event.stopPropagation(); deleteLesson('${
                                teacher.teacherId
                              }', '${module.moduleId}', '${
                                lesson.lessonId
                              }')" style="margin-top: 0.5rem; width: 100%;">
                                🗑️ Eliminar
                              </button>
                            </div>
                          </div>
                        `;
                          })
                          .join("")}
                      </div>
                    </div>
                  `,
                    )
                    .join("")}
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>

    <div class="video-modal" id="videoModal">
      <div class="video-modal-content">
        <button class="video-modal-close" onclick="closeVideoModal()">✕</button>
        <h2 id="videoTitle"></h2>
        <div class="video-player-container" id="videoPlayer"></div>
        <div class="video-description">
          <h3>📝 Información</h3>
          <p id="videoDescription"></p>
        </div>
      </div>
    </div>
  `;
}

function handleAddRecordedLesson(e) {
  e.preventDefault();

  const teacherName = document.getElementById("teacherSelect").value;
  const moduleName = document.getElementById("moduleName").value.trim();

  // Manejo seguro de descripciones (pueden no existir en el DOM)
  const modDescElem = document.getElementById("moduleDescription");
  const moduleDescription = modDescElem ? modDescElem.value.trim() : "";

  const lessonName = document.getElementById("lessonName").value.trim();

  const lessonDescElem = document.getElementById("lessonDescription");
  const lessonDescription = lessonDescElem ? lessonDescElem.value.trim() : "";

  const videoUrl = document.getElementById("loomUrl").value.trim();

  // --- CORRECCIÓN 1: Captura segura del Embed de Zoom ---
  const zoomEmbedElem = document.getElementById("zoomClipEmbed");
  const zoomEmbedCode = zoomEmbedElem ? zoomEmbedElem.value.trim() : "";

  // --- CORRECCIÓN 2: Eliminamos la búsqueda obligatoria de 'lessonThumbnail' ---
  // Si el campo existiera (para uploads manuales), lo leemos, si no, cadena vacía.
  const thumbElem = document.getElementById("lessonThumbnail");
  const lessonThumbnail = thumbElem ? thumbElem.value.trim() : "";

  // Validar URLs
  const isLoom = videoUrl.match(/loom\.com\/share\/[a-zA-Z0-9]+/);
  const isZoom = videoUrl.match(/zoom\.us\/clips\/share\/[a-zA-Z0-9]+/);

  if (!isLoom && !isZoom) {
    showNotification("❌ El enlace debe ser de Loom o Zoom Clips", "error");
    return;
  }

  // Si es Zoom, exigimos el embed code
  if (isZoom && !zoomEmbedCode) {
    showNotification("❌ Para Zoom Clips debes pegar el código Embed", "error");
    return;
  }

  // Buscar o crear el profesor
  let teacher = appState.recordedClasses.find(
    (t) => t.teacherName === teacherName,
  );

  if (!teacher) {
    teacher = {
      teacherId: "teacher_" + Date.now(),
      teacherName: teacherName,
      modules: [],
    };
    appState.recordedClasses.push(teacher);
  }

  // Buscar o crear el módulo
  let module = teacher.modules.find(
    (m) => m.moduleName.toLowerCase() === moduleName.toLowerCase(),
  );

  if (!module) {
    module = {
      moduleId: "module_" + Date.now(),
      moduleName: moduleName,
      description: moduleDescription || "",
      lessons: [],
    };
    teacher.modules.push(module);
  } else if (moduleDescription) {
    module.description = moduleDescription;
  }

  // --- CORRECCIÓN 3: Guardar correctamente el tipo y el embed en el objeto ---
  const newLesson = {
    lessonId: "lesson_" + Date.now(),
    name: lessonName,
    description: lessonDescription || "",
    loomUrl: videoUrl,
    embedCode: isZoom ? zoomEmbedCode : "", // <--- IMPORTANTE: Guardamos el embed
    type: isZoom ? "zoom" : "loom", // <--- IMPORTANTE: Guardamos el tipo
    // Si es Zoom no generamos thumbnail automático, usamos el embed en la vista.
    // Si es Loom, intentamos generar el thumbnail.
    thumbnail: isZoom ? "" : lessonThumbnail || getVideoThumbnail(videoUrl),
    createdAt: new Date().toISOString(),
  };

  module.lessons.push(newLesson);
  saveToLocalStorage();
  showNotification("✅ Lección agregada exitosamente", "success");

  // Limpiar formulario y recargar
  document.getElementById("addLessonForm").reset();
  renderCurrentView(); // Recargar la vista para ver la lección nueva inmediatamente
}

function deleteLesson(teacherId, moduleId, lessonId) {
  if (!confirm("¿Eliminar esta lección?")) return;

  const teacher = appState.recordedClasses.find(
    (t) => t.teacherId === teacherId,
  );
  if (!teacher) return;

  const module = teacher.modules.find((m) => m.moduleId === moduleId);
  if (!module) return;

  module.lessons = module.lessons.filter((l) => l.lessonId !== lessonId);

  // Si el módulo quedó sin lecciones, eliminarlo
  if (module.lessons.length === 0) {
    teacher.modules = teacher.modules.filter((m) => m.moduleId !== moduleId);
  }

  // Si el profesor quedó sin módulos, eliminarlo
  if (teacher.modules.length === 0) {
    appState.recordedClasses = appState.recordedClasses.filter(
      (t) => t.teacherId !== teacherId,
    );
  }

  saveToLocalStorage();
  showNotification("🗑️ Lección eliminada", "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("ownerClasses");
}

function deleteModule(teacherId, moduleId) {
  if (!confirm("¿Eliminar este módulo completo con todas sus lecciones?"))
    return;

  const teacher = appState.recordedClasses.find(
    (t) => t.teacherId === teacherId,
  );
  if (!teacher) return;

  teacher.modules = teacher.modules.filter((m) => m.moduleId !== moduleId);

  // Si el profesor quedó sin módulos, eliminarlo
  if (teacher.modules.length === 0) {
    appState.recordedClasses = appState.recordedClasses.filter(
      (t) => t.teacherId !== teacherId,
    );
  }

  saveToLocalStorage();
  showNotification("🗑️ Módulo eliminado", "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("ownerClasses");
}

// Obtener estructura de profesores (ya está organizada)
function getTeachersStructure() {
  return appState.recordedClasses;
}

// Obtener conteo total de lecciones
function getTotalLessonsCount() {
  let total = 0;
  appState.recordedClasses.forEach((teacher) => {
    teacher.modules.forEach((module) => {
      total += module.lessons.length;
    });
  });
  return total;
}

// Toggle de profesores y módulos
function toggleTeacher(teacherId) {
  const modulesContainer = document.getElementById(`modules-${teacherId}`);
  const toggleIcon = document.getElementById(`toggle-${teacherId}`);

  if (modulesContainer.classList.contains("show")) {
    modulesContainer.classList.remove("show");
    toggleIcon.classList.remove("open");
  } else {
    modulesContainer.classList.add("show");
    toggleIcon.classList.add("open");
  }
}

function toggleModule(moduleId) {
  const lessonsGrid = document.getElementById(`lessons-${moduleId}`);
  const toggleIcon = document.getElementById(`toggle-${moduleId}`);

  if (lessonsGrid.classList.contains("show")) {
    lessonsGrid.classList.remove("show");
    toggleIcon.classList.remove("open");
  } else {
    lessonsGrid.classList.add("show");
    toggleIcon.classList.add("open");
  }
}

// Extraer ID de video de Loom y generar thumbnail
// Función renombrada y mejorada para soportar Loom y Zoom
function getVideoThumbnail(url) {
  // 1. Loom
  const loomMatch = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
  if (loomMatch && loomMatch[1]) {
    return `https://cdn.loom.com/sessions/thumbnails/${loomMatch[1]}-00001.jpg`;
  }

  // 2. Zoom Clips
  const zoomMatch = url.match(/zoom\.us\/clips\/share\/([a-zA-Z0-9]+)/);
  if (zoomMatch) {
    // Zoom no permite obtener thumbnails fácilmente sin API, devolvemos un placeholder de Zoom
    return `data:image/svg+xml,${encodeURIComponent(`
      <svg width="400" height="225" xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="225" fill="#2D8CFF"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
              font-family="Arial, sans-serif" font-size="40" fill="white">
          📹 ZOOM CLIP
        </text>
      </svg>
    `)}`;
  }

  // Default
  return `data:image/svg+xml,${encodeURIComponent(`
    <svg width="400" height="225" xmlns="http://www.w3.org/2000/svg">
      <rect width="400" height="225" fill="#00E396"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
            font-family="Arial, sans-serif" font-size="40" fill="white">
        🎥 VIDEO
      </text>
    </svg>
  `)}`;
}

// Abrir modal de video (Soporte Loom y Zoom)
function openLessonVideo(teacherId, moduleId, lessonId) {
  const teacher = appState.recordedClasses.find(
    (t) => t.teacherId === teacherId,
  );
  if (!teacher) return;

  const module = teacher.modules.find((m) => m.moduleId === moduleId);
  if (!module) return;

  const lesson = module.lessons.find((l) => l.lessonId === lessonId);
  if (!lesson) return;

  const videoUrl = lesson.loomUrl; // La propiedad se llama loomUrl aunque sea Zoom
  let embedUrl = "";

  // DETECTAR TIPO DE VIDEO
  if (videoUrl.includes("loom.com")) {
    const match = videoUrl.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
    if (match && match[1]) {
      embedUrl = `https://www.loom.com/embed/${match[1]}`;
    }
  } else if (videoUrl.includes("zoom.us")) {
    // Convertir enlace de Share a Embed de Zoom
    // Entrada: https://zoom.us/clips/share/CODIGO
    // Salida esperada para iframe: https://zoom.us/clips/embed/CODIGO
    embedUrl = videoUrl.replace("/share/", "/embed/");
  }

  if (!embedUrl) {
    alert("URL de video no válida o no reconocida");
    return;
  }

  // MODIFICACIÓN: Agregamos un div contenedor y escalamos el iframe document.getElementById("videoPlayer").innerHTML = ` <div style="width: 100%; height: 100%; overflow: hidden; border-radius: 12px;"> <iframe src="${embedUrl}" frameborder="0" webkitallowfullscreen mozallowfullscreen allowfullscreen allow="autoplay; fullscreen" style="width: 100%; height: 100%; transform: scale(1.15);"> </iframe> </div> `;
  document.getElementById("videoPlayer").innerHTML = `
    <div style="width: 100%; height: 100%; overflow: hidden; border-radius: 12px;">
      <iframe src="${embedUrl}" frameborder="0" webkitallowfullscreen mozallowfullscreen allowfullscreen allow="autoplay; fullscreen" style="width: 100%; height: 100%; transform: scale(1.15);">
      </iframe>
    </div>
  `;

  // Construir descripción completa
  const descriptionHTML = `
    <div style="display: grid; gap: 1rem;">
      <div>
        <strong style="color: var(--primary);">👨 PROFESOR:</strong> ${
          teacher.teacherName
        }
      </div>
      <div>
        <strong style="color: var(--secondary);">📚 Módulo:</strong> ${
          module.moduleName
        }
        ${
          module.description
            ? `<br><span style="color: var(--text-muted); font-size: 0.9rem; margin-left: 1.5rem;">${module.description}</span>`
            : ""
        }
      </div>
      <div>
        <strong style="color: var(--accent);">📅 Fecha:</strong> ${new Date(
          lesson.createdAt,
        ).toLocaleDateString("es-AR")}
      </div>
      ${
        lesson.description
          ? `
        <div style="margin-top: 0.5rem; padding: 1rem; background: rgba(255, 255, 255, 0.03); border-radius: 8px; border-left: 3px solid var(--primary);">
          <strong style="color: var(--primary);">📝 Sobre esta lección:</strong>
          <p style="margin: 0.5rem 0 0 0; color: var(--text-main); line-height: 1.6;">${lesson.description}</p>
        </div>
      `
          : ""
      }
    </div>
  `;

  document.getElementById("videoDescription").innerHTML = descriptionHTML;

  // Log de actividad
  logActivity(
    "CLASS_WATCH",
    `Comenzó a ver la clase grabada (${
      videoUrl.includes("zoom") ? "Zoom" : "Loom"
    }): ${lesson.name} del módulo ${module.moduleName} (Profesor: ${
      teacher.teacherName
    })`,
  );

  const modal = document.getElementById("videoModal");
  modal.style.display = "flex";
}

// ========== DASHBOARDS DE USUARIOS ==========
function renderUserDashboard() {
  // Definición de los 3 planes a mostrar
  const plans = [
    {
      name: "Trimestral",
      price: "165 USDT",
      days: 90,
      features: ["Acceso completo", "Clases en vivo", "Soporte 24/7"],
    },
    {
      name: "Semestral",
      price: "295 USDT",
      days: 180,
      features: ["Ahorras 10%", "Todo lo del Mensual", "Mentoría grupal"],
    },
    {
      name: "Anual",
      price: "585 USDT",
      days: 365,
      features: [
        "Ahorras 2 meses",
        "Acceso VIP",
        "1 a 1 con Profesores, Libros y mas ",
      ],
    },
  ];

  return `
    ${getSidebar("user")}
    <div class="main-content">
      ${getHeaderBar("Mi Dashboard")} 

      <div class="card">
        <h2>🚀 Selecciona tu Plan</h2>
        <p class="text-muted">Elige el plan que mejor se adapte a tus objetivos de trading.</p>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.5rem; margin-top: 2rem;">
          ${plans
            .map(
              (plan) => `
            <div style="
              background: rgba(255, 255, 255, 0.05);
              border: 1px solid var(--glass-border);
              border-radius: 16px;
              padding: 2rem;
              text-align: center;
              transition: transform 0.3s ease;
            " onmouseover="this.style.transform='translateY(-5px)'" onmouseout="this.style.transform='translateY(0)'">

              <h3 style="color: var(--primary); font-size: 1.5rem; margin-bottom: 0.5rem;">${
                plan.name
              }</h3>
              <div style="font-size: 2.5rem; font-weight: 800; margin: 1rem 0;">${
                plan.price
              }</div>
              <p style="color: var(--text-muted); margin-bottom: 1.5rem;">Acceso por ${
                plan.days
              } días</p>

              <ul style="list-style: none; padding: 0; margin-bottom: 2rem; text-align: left;">
                ${plan.features
                  .map(
                    (feat) => `
                  <li style="margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.5rem;">
                    <span style="color: var(--secondary);">✓</span> ${feat}
                  </li>
                `,
                  )
                  .join("")}
              </ul>

              <button class="btn btn-primary btn-block" onclick="showPaymentModal('${
                plan.name
              }', '${plan.price}', ${plan.days})">
                COMPRAR AHORA
              </button>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    </div>

    <div id="paymentModalContainer"></div>
  `;
}

// ========== LÓGICA DE PAGOS Y MODAL ==========

function showPaymentModal(planName, planPrice, planDays) {
  const modalHTML = `
    <div id="paymentModal" style="
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0, 0, 0, 0.8); backdrop-filter: blur(5px);
      z-index: 10000; display: flex; align-items: center; justify-content: center;
      animation: fadeIn 0.3s ease;
    ">
      <div style="
        background: var(--bg-card); border: 1px solid var(--glass-border);
        border-radius: 24px; padding: 2.5rem; max-width: 500px; width: 90%;
        position: relative; box-shadow: 0 20px 60px rgba(0,0,0,0.5);
      ">
        <button onclick="document.getElementById('paymentModal').remove()" style="
          position: absolute; top: 1.5rem; right: 1.5rem; background: none; border: none;
          color: white; font-size: 1.5rem; cursor: pointer;
        ">✕</button>

        <h2 style="text-align: center; margin-bottom: 0.5rem;">Realizar Pago</h2>
        <p style="text-align: center; color: var(--text-muted); margin-bottom: 2rem;">
          Plan Seleccionado: <strong style="color: var(--primary);">${planName} (${planPrice})</strong>
        </p>

        <div style="text-align: center; margin-bottom: 2rem;">
          <img src="assets/wallet.png" alt="QR Code" style="
            width: 180px; height: 180px; border-radius: 12px; margin-bottom: 1rem;
            border: 2px solid var(--primary); padding: 10px; background: white;
          " onerror="this.src='https://via.placeholder.com/180?text=QR+CODE'">

          <p style="font-size: 0.9rem; margin-bottom: 0.5rem;">Red: <strong>USDT TRC20</strong></p>

          <div style="
            background: rgba(255,255,255,0.1); padding: 1rem; border-radius: 8px;
            font-family: monospace; word-break: break-all; font-size: 0.85rem;
            border: 1px dashed var(--glass-border); display: flex; align-items: center; justify-content: space-between; gap: 10px;
          ">
            <span id="walletAddress">TBK72tEHNdXBeJivAtxenShHTfYdHUciDP</span>
            <button onclick="navigator.clipboard.writeText('TBK72tEHNdXBeJivAtxenShHTfYdHUciDP'); alert('Dirección copiada!')" style="background:none; border:none; cursor:pointer; font-size: 1.2rem;">📋</button>
          </div>
        </div>

        <div class="form-group">
          <label style="display: block; margin-bottom: 0.5rem;">📸 CARGAR COMPROBANTE</label>
          <input type="file" id="paymentProof" class="form-control" accept="image/*">
          <small>Sube una captura clara de la transferencia realizada.</small>
        </div>

        <button id="btnSubmitPayment" class="btn btn-primary btn-block" onclick="handlePaymentSubmit('${planName}', '${planPrice}', ${planDays})">
          SOLICITAR REVISIÓN
        </button>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHTML);
}

async function handlePaymentSubmit(planName, planPrice, planDays) {
  const fileInput = document.getElementById("paymentProof");
  const btnSubmit = document.getElementById("btnSubmitPayment");
  const user = appState.currentUser;

  if (fileInput.files.length === 0) {
    alert("⚠️ Por favor, carga la imagen del comprobante antes de continuar.");
    return;
  }

  // Desactivar botón para evitar doble envío
  btnSubmit.disabled = true;
  btnSubmit.innerText = "Enviando...";

  const file = fileInput.files[0];
  const webhookURL =
    "https://discord.com/api/webhooks/1457412104716943575/P-ZhfIM-lZAgjG7Eq1_ry2VvCVImlDJpFhdZd46M4_dkwRgNjeO3V4oa-08KrQt2QPsC";

  // Calcular vencimiento estimado
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + planDays);

  // Crear FormData para enviar archivo + datos
  const formData = new FormData();

  // 1. Adjuntar el archivo
  formData.append("file", file);

  // 2. Adjuntar los datos del Embed como JSON string
  const payload = {
    content: "📢 **NUEVA SOLICITUD DE REVISIÓN DE PAGO**",
    embeds: [
      {
        title: "🧾 Comprobante de Pago Recibido",
        color: 5814783, // Color Verde (#00E396)
        fields: [
          { name: "👤 Usuario", value: user.name, inline: true },
          { name: "📧 Email", value: user.email, inline: true },
          { name: "📦 Plan Solicitado", value: planName, inline: true },
          { name: "💰 Precio", value: planPrice, inline: true },
          {
            name: "📅 Vencimiento Estimado",
            value: expiryDate.toLocaleDateString("es-AR"),
            inline: true,
          },
          {
            name: "⏰ Fecha Solicitud",
            value: new Date().toLocaleString("es-AR"),
            inline: false,
          },
        ],
        footer: { text: "Sistema de Pagos - AFULL TRADER" },
        timestamp: new Date().toISOString(),
        image: { url: "attachment://" + file.name }, // Referencia al archivo adjunto
      },
    ],
  };

  formData.append("payload_json", JSON.stringify(payload));

  try {
    // CORRECCIÓN AQUÍ: Usar webhookURL en lugar de CONFIG.HOSTINGER_API
    const response = await fetch(webhookURL, {
      method: "POST",
      body: formData,
    });

    if (response.ok) {
      alert(
        "✅ Solicitud enviada exitosamente. Tu plan será activado tras la revisión.",
      );
      document.getElementById("paymentModal").remove();
    } else {
      throw new Error("Error en la respuesta del servidor");
    }
  } catch (error) {
    console.error("Error al enviar el webhook:", error);
    alert(
      "❌ Hubo un error al enviar el comprobante. Por favor intenta nuevamente.",
    );
    btnSubmit.disabled = false;
    btnSubmit.innerText = "SOLICITAR REVISIÓN";
  }
}

function renderStudentDashboard() {
  const userTrades = appState.trades.filter(
    (t) => t.userId === appState.currentUser.id,
  );
  const totalTrades = userTrades.length;
  const winTrades = userTrades.filter((t) => t.result === "Win").length;
  const winRate =
    totalTrades > 0 ? ((winTrades / totalTrades) * 100).toFixed(1) : 0;

  return `
    ${getSidebar("student")}
    <div class="main-content">
      ${getHeaderBar("Dashboard de Alumno")} 

      ${
        appState.currentUser.planExpiry
          ? `
        <div class="alert alert-${
          checkPlanExpiringSoon() ? "warning" : "success"
        }">
          <strong>📅 Tu plan ${appState.currentUser.planType} vence:</strong>
          ${new Date(appState.currentUser.planExpiry).toLocaleDateString(
            "es-AR",
          )}
          ${checkPlanExpiringSoon() ? " - ¡Renueva pronto!" : ""}
        </div>
      `
          : ""
      }

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">📊</div>
          <div class="stat-content">
            <div class="stat-label">Total Trades</div>
            <div class="stat-value">${totalTrades}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">✅</div>
          <div class="stat-content">
            <div class="stat-label">Win Rate</div>
            <div class="stat-value">${winRate}%</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">📚</div>
          <div class="stat-content">
            <div class="stat-label">Recursos</div>
            <div class="stat-value">${appState.resources.length}</div>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-icon">🎥</div>
          <div class="stat-content">
            <div class="stat-label">Clases</div>
            <div class="stat-value">${getTotalLessonsCount()}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>Bienvenido, ${appState.currentUser.name}</h2>
        <p>Tu cuenta de alumno está activa. ¡Empieza a registrar tus trades y accede a todos los recursos!</p>
      </div>
    </div>
  `;
}

function checkPlanExpiringSoon() {
  if (!appState.currentUser.planExpiry) return false;
  const daysLeft = Math.ceil(
    (new Date(appState.currentUser.planExpiry) - new Date()) /
      (1000 * 60 * 60 * 24),
  );
  return daysLeft <= 7 && daysLeft > 0;
}

function renderStudentBitacora() {
  const userTrades = appState.trades.filter(
    (t) => t.userId === appState.currentUser.id,
  );

  return `
    ${getSidebar("student")}
    <div class="main-content">
      ${getHeaderBar("Bitácora de Trading")} 

      <div class="card">
        <h2>Registrar Nuevo Trade</h2>
        <form onsubmit="handleAddTrade(event)">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem;">
            <div class="form-group">
              <label>Par</label>
              <input type="text" class="form-control" id="tradePair" placeholder="BTC/USDT" required>
            </div>
            <div class="form-group">
              <label>Tipo</label>
              <select class="form-control" id="tradeType">
                <option value="Compra">Compra</option>
                <option value="Venta">Venta</option>
              </select>
            </div>
            <div class="form-group">
              <label>Resultado</label>
              <select class="form-control" id="tradeResult">
                <option value="Ganada">Ganada</option>
                <option value="Perdida">Perdida</option>
                <option value="Break Even">Break Even</option>
              </select>
            </div>
            <div class="form-group">
              <label>P&L (USD)</label>
              <input type="number" step="0.01" class="form-control" id="tradePnl" required>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="form-group">
              <label>Link Entrada</label>
              <input type="url" class="form-control" id="tradeLinkStart">
            </div>
            <div class="form-group">
              <label>Link Cierre</label>
              <input type="url" class="form-control" id="tradeLinkEnd">
            </div>
          </div>

          <button type="submit" class="btn btn-primary">Registrar Trade</button>
        </form>
      </div>

      <div class="card">
        <h2>Mis Trades (${userTrades.length})</h2>
        ${
          userTrades.length === 0
            ? `
          <p class="text-muted">No hay trades registrados aún.</p>
        `
            : `
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Par</th>
                  <th>Tipo</th>
                  <th>Resultado</th>
                  <th>P&L</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                ${userTrades
                  .reverse()
                  .map(
                    (trade) => `
                  <tr>
                    <td>${new Date(trade.date).toLocaleDateString()}</td>
                    <td>${trade.pair}</td>
                    <td>${trade.type}</td>
                    <td><span class="badge badge-${
                      trade.result === "Win"
                        ? "success"
                        : trade.result === "Loss"
                          ? "danger"
                          : "warning"
                    }">${trade.result}</span></td>
                    <td style="color: ${
                      trade.pnl >= 0 ? "var(--primary)" : "#ff4560"
                    }">${trade.pnl >= 0 ? "+" : ""}${trade.pnl} USD</td>
                    <td>
                      <div class="btn-group">
                        ${
                          trade.linkStart
                            ? `<a href="${trade.linkStart}" target="_blank" class="btn btn-sm btn-secondary">Entrada</a>`
                            : ""
                        }
                        ${
                          trade.linkEnd
                            ? `<a href="${trade.linkEnd}" target="_blank" class="btn btn-sm btn-secondary">Cierre</a>`
                            : ""
                        }
                        <button class="btn btn-sm btn-danger" onclick="deleteTrade(${
                          trade.id
                        })">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                `,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        `
        }
      </div>
    </div>
  `;
}

function handleAddTrade(e) {
  e.preventDefault();

  const newTrade = {
    id: Date.now(),
    userId: appState.currentUser.id,
    pair: document.getElementById("tradePair").value,
    type: document.getElementById("tradeType").value,
    result: document.getElementById("tradeResult").value,
    pnl: Number.parseFloat(document.getElementById("tradePnl").value),
    linkStart: document.getElementById("tradeLinkStart").value,
    linkEnd: document.getElementById("tradeLinkEnd").value,
    date: new Date().toISOString(),
  };

  appState.trades.push(newTrade);
  // Registro detallado
  logActivity(
    "TRADE_NEW",
    `Registró trade ${newTrade.pair} (${newTrade.type}) con resultado ${newTrade.result} (${newTrade.pnl} USD)`,
  ); // <--- AGREGAR
  saveToLocalStorage();
  showNotification("Trade registrado exitosamente", "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("studentBitacora");
}

function deleteTrade(id) {
  if (!confirm("¿Eliminar este trade?")) return;
  appState.trades = appState.trades.filter((t) => t.id !== id);
  saveToLocalStorage();
  showNotification("Trade eliminado", "success"); // <-- ERROR: showNotification is undeclared
  navigateTo("studentBitacora");
}

function renderStudentResources() {
  return `
    ${getSidebar("student")}
    <div class="main-content">
      ${getHeaderBar("Recursos Educativos")} 

      <div class="card">
        <h2>Recursos Disponibles (${appState.resources.length})</h2>
        ${
          appState.resources.length === 0
            ? `
          <p class="text-muted">No hay recursos disponibles aún.</p>
        `
            : `
          <div class="resources-grid">
            ${appState.resources
              .map(
                (resource) => `
              <div class="resource-card">
                <div class="resource-icon">📄</div>
                <h3>${resource.title}</h3>
                <p>${resource.description || ""}</p>
                <span class="badge badge-secondary">${resource.type}</span>
                <a href="${
                  resource.url
                }" target="_blank" class="btn btn-primary" style="margin-top: 1rem;">Ver Recurso</a>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>
  `;
}

function renderStudentClasses() {
  const teachers = getTeachersStructure();
  const allTeachers = teachers.map((t) => t.teacherName);

  // Lógica para filtros de módulos
  const allModules = [];
  teachers.forEach((teacher) => {
    teacher.modules.forEach((module) => {
      if (!allModules.find((m) => m.name === module.moduleName)) {
        allModules.push({
          name: module.moduleName,
          id: module.moduleId,
        });
      }
    });
  });

  return `
    ${getSidebar("student")}
    <div class="main-content">
      ${getHeaderBar("📹 Clases Grabadas")} 

      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
          <h2>📚 Biblioteca de Clases (${getTotalLessonsCount()} lecciones)</h2>
        </div>

        <div class="filters-container" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem; padding: 1.5rem; background: rgba(255, 255, 255, 0.02); border-radius: 12px; border: 1px solid var(--glass-border);">
          <div class="form-group" style="margin-bottom: 0;">
            <label>👨 Profesor</label>
            <select class="form-control" id="filterTeacher" onchange="filterLessons()">
              <option value="">Todos los profesores</option>
              ${allTeachers
                .map(
                  (teacher) => `
                <option value="${teacher}">${teacher}</option>
              `,
                )
                .join("")}
            </select>
          </div>

          <div class="form-group" style="margin-bottom: 0;">
            <label>📖 Módulo</label>
            <select class="form-control" id="filterModule" onchange="filterLessons()">
              <option value="">Todos los módulos</option>
              ${allModules
                .map(
                  (module) => `
                <option value="${module.name}">${module.name}</option>
              `,
                )
                .join("")}
            </select>
          </div>

          <div class="form-group" style="margin-bottom: 0;">
            <label>📅 Ordenar por Fecha</label>
            <select class="form-control" id="sortOrder" onchange="filterLessons()">
              <option value="recent">Más recientes primero</option>
              <option value="oldest">Más antiguas primero</option>
            </select>
          </div>
        </div>

        ${
          teachers.length === 0
            ? `
          <div class="alert alert-info">
            <strong>No hay clases disponibles aún.</strong><br>
            Las clases grabadas aparecerán aquí cuando los profesores las suban.
          </div>
        `
            : `
          <div class="teachers-container" id="lessonsContainer">
            ${teachers
              .map(
                (teacher) => `
              <div class="teacher-section" data-teacher="${
                teacher.teacherName
              }">
                <div class="teacher-header" onclick="toggleTeacher('${
                  teacher.teacherId
                }')">
                  <span class="teacher-icon">👨‍ PROFESOR</span>
                  <span class="teacher-name">${teacher.teacherName}</span>
                  <span class="badge badge-primary">${teacher.modules.reduce(
                    (sum, m) => sum + m.lessons.length,
                    0,
                  )} lecciones</span>
                  <span class="toggle-icon" id="toggle-${
                    teacher.teacherId
                  }">⏭️</span>
                </div>

                <div class="modules-container" id="modules-${
                  teacher.teacherId
                }">
                  ${teacher.modules
                    .map(
                      (module) => `
                    <div class="module-section">
                      <div class="module-header" onclick="toggleModule('${
                        module.moduleId
                      }')">
                        <span class="module-icon">📖</span>
                        <span class="module-name">${module.moduleName}</span>
                        <span class="badge badge-secondary">${
                          module.lessons.length
                        } lecciones</span>
                        <span class="toggle-icon" id="toggle-${
                          module.moduleId
                        }">⏭️</span>
                      </div>

                      <div class="lessons-grid" id="lessons-${module.moduleId}">
                        ${module.lessons
                          .map((lesson) => {
                            // --- LÓGICA DE VISUALIZACIÓN DE ZOOM ---
                            const isZoom =
                              lesson.type === "zoom" ||
                              (lesson.embedCode &&
                                lesson.embedCode.includes("<"));

                            return `
                          <div class="lesson-card" data-date="${
                            lesson.createdAt
                          }" onclick="openLessonVideo('${
                            teacher.teacherId
                          }', '${module.moduleId}', '${lesson.lessonId}')">
                            
                            <div class="lesson-thumbnail" style="overflow: hidden; position: relative;">
                                ${
                                  isZoom
                                    ? `<div style="width: 100%; height: 100%; transform: scale(1.02); pointer-events: none; display:flex; align-items:center; justify-content:center; background:#000;">${lesson.embedCode}</div>`
                                    : `<img src="${lesson.thumbnail}" alt="${lesson.name}" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27400%27 height=%27225%27%3E%3Crect fill=%27%2300E396%27 width=%27400%27 height=%27225%27/%3E%3Ctext fill=%27white%27 font-size=%2750%27 font-family=%27Arial%27 x=%2750%25%27 y=%2750%25%27 text-anchor=%27middle%27 dy=%27.3em%27%3E%F0%9F%8E%A5%3C/text%3E%3C/svg%3E'">`
                                }
                                <div class="play-overlay" style="z-index: 10;">▶️</div>
                            </div>

                            <div class="lesson-info">
                              <div class="lesson-name">${lesson.name}</div>
                              <div class="lesson-duration">${isZoom ? "🎥 Curso Grabado" : "🎥 Video"}</div>
                              <div class="lesson-date" style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.25rem;">
                                📅 ${new Date(
                                  lesson.createdAt,
                                ).toLocaleDateString("es-AR")}
                              </div>
                            </div>
                          </div>
                        `;
                          })
                          .join("")}
                      </div>
                    </div>
                  `,
                    )
                    .join("")}
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>

    <div class="video-modal" id="videoModal">
      <div class="video-modal-content">
        <button class="video-modal-close" onclick="closeVideoModal()">✕</button>
        <h2 id="videoTitle"></h2>
        <div class="video-player-container" id="videoPlayer"></div>
        <div class="video-description">
          <h3>📝 Información</h3>
          <p id="videoDescription"></p>
        </div>
      </div>
    </div>
  `;
}

// Función para filtrar lecciones
function filterLessons() {
  const selectedTeacher = document.getElementById("filterTeacher").value;
  const selectedModule = document.getElementById("filterModule").value;
  const sortOrder = document.getElementById("sortOrder").value;

  // Obtener todas las secciones de profesores
  const teacherSections = document.querySelectorAll(".teacher-section");

  teacherSections.forEach((section) => {
    const teacherName = section.getAttribute("data-teacher");
    let showTeacher = false;

    // Filtrar por profesor
    if (selectedTeacher === "" || teacherName === selectedTeacher) {
      const moduleSections = section.querySelectorAll(".module-section");

      moduleSections.forEach((moduleSection) => {
        const moduleName =
          moduleSection.querySelector(".module-name").textContent;

        if (selectedModule === "" || moduleName === selectedModule) {
          moduleSection.style.display = "block";
          showTeacher = true;
        } else {
          moduleSection.style.display = "none";
        }
      });

      section.style.display = showTeacher ? "block" : "none";
    } else {
      section.style.display = "none";
    }
  });

  // Ordenar lecciones por fecha
  const container = document.getElementById("lessonsContainer");
  const teachers = Array.from(container.children);

  teachers.forEach((teacherSection) => {
    const moduleSections = teacherSection.querySelectorAll(".module-section");

    moduleSections.forEach((moduleSection) => {
      const lessonsGrid = moduleSection.querySelector(".lessons-grid");
      const lessons = Array.from(lessonsGrid.children);

      lessons.sort((a, b) => {
        const dateA = new Date(a.getAttribute("data-date"));
        const dateB = new Date(b.getAttribute("data-date"));

        if (sortOrder === "recent") {
          return dateB - dateA; // Más recientes primero
        } else {
          return dateA - dateB; // Más antiguas primero
        }
      });

      // Limpiar y volver a agregar las lecciones ordenadas
      lessonsGrid.innerHTML = "";
      lessons.forEach((lesson) => lessonsGrid.appendChild(lesson));
    });
  });
}

function renderStudentProfile() {
  // Determinar el rol para mostrar el sidebar correcto
  let sidebarRole = "student";
  if (appState.currentUser.isProfesor) {
    sidebarRole = "profesor";
  } else if (appState.currentUser.isPartner) {
    sidebarRole = "partner";
  }

  // Verificar si es owner
  const isOwner = appState.currentUser.role === "OWNER";

  return `
    ${getSidebar(isOwner ? "owner" : sidebarRole)}
    <div class="main-content"> 
      ${getHeaderBar("Mi Perfil")} 

      <div class="card" style="max-width: 1000px; margin: 10 auto;">
        <h2>Información Personal</h2>
        <form onsubmit="handleUpdateProfile(event)">
          <div class="profile-image-upload">
            <img src="${
              appState.currentUser.photo ||
              getDefaultAvatar(appState.currentUser.name)
            }" alt="Profile" class="profile-image-preview" id="profilePreview">
            <label class="upload-btn">
              📸 Cambiar Foto
              <input type="file" accept="image/png,image/jpeg,image/jpg" onchange="handleProfileImageChange(event)" style="display: none;">
            </label>
            <small style="text-align: center; margin-top: 0.5rem; display: block;">
              Formatos: PNG, JPG, JPEG (máx. 5MB)
            </small>
          </div>

          <div class="form-group">
            <label>Nickname / Apodo</label>
            <input type="text" class="form-control" id="profileNickname" value="${
              appState.currentUser.nickname || ""
            }" placeholder="Tu apodo">
          </div>

          <div class="form-group">
            <label>Nombre Completo</label>
            <input type="text" class="form-control" id="profileName" value="${
              appState.currentUser.name
            }" ${!isOwner ? "readonly" : ""} ${
              !isOwner
                ? 'style="background-color: var(--surface); cursor: not-allowed;"'
                : ""
            }>
            ${
              !isOwner
                ? '<small style="color: var(--text-secondary);">Este campo solo puede ser editado por el administrador</small>'
                : ""
            }
          </div>

          <div class="form-group">
            <label>Email</label>
            <input type="email" class="form-control" id="profileEmail" value="${
              appState.currentUser.email
            }" ${!isOwner ? "readonly" : ""} ${
              !isOwner
                ? 'style="background-color: var(--surface); cursor: not-allowed;"'
                : ""
            }>
            ${
              !isOwner
                ? '<small style="color: var(--text-secondary);">Este campo solo puede ser editado por el administrador</small>'
                : ""
            }
          </div>

          <div class="form-group">
            <label>País</label>
            <input type="text" class="form-control" id="profileCountry" value="${
              appState.currentUser.country || ""
            }">
          </div>

          <div class="form-group">
            <label>Teléfono</label>
            <input type="tel" class="form-control" id="profilePhone" value="${
              appState.currentUser.phone || ""
            }">
          </div>

          <button type="submit" class="btn btn-primary">Guardar Cambios</button>
        </form>
      </div>
    </div>
  `;
}

async function handleProfileImageChange(e) {
  const file = e.target.files[0];
  if (!file) return;

  // Validar tipo de archivo
  const allowedTypes = ["image/png", "image/jpeg", "image/jpg"];
  if (!allowedTypes.includes(file.type)) {
    showNotification("Solo se permiten archivos PNG, JPG o JPEG", "error"); // <-- ERROR: showNotification is undeclared
    return;
  }

  // Validar tamaño (máximo 5MB)
  if (file.size > 5 * 1024 * 1024) {
    showNotification("La imagen no debe superar los 5MB", "error"); // <-- ERROR: showNotification is undeclared
    return;
  }

  try {
    // Mostrar vista previa inmediata
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target.result;
      if (result && result !== "undefined") {
        document.getElementById("profilePreview").src = result;
      }
    };
    reader.readAsDataURL(file);

    // Subir al servidor
    const formData = new FormData();
    formData.append("photo", file);
    formData.append("userId", appState.currentUser.id);
    formData.append("action", "uploadProfilePhoto");

    showNotification("Subiendo foto...", "info"); // <-- ERROR: showNotification is undeclared

    const response = await fetch(CONFIG.HOSTINGER_API, {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (data.success) {
      // Actualizar la foto en el usuario actual
      appState.currentUser.photo = data.photoUrl; // URL completa de la foto

      // Actualizar en el array de usuarios
      const userIndex = appState.users.findIndex(
        (u) => u.id === appState.currentUser.id,
      );
      if (userIndex !== -1) {
        appState.users[userIndex].photo = data.photoUrl;
      }

      saveToLocalStorage();
      showNotification(
        "✅ Foto de perfil actualizada correctamente",
        "success",
      ); // <-- ERROR: showNotification is undeclared
    } else {
      showNotification(data.message || "Error al subir la foto", "error"); // <-- ERROR: showNotification is undeclared
      // Restaurar foto anterior en caso de error
      document.getElementById("profilePreview").src =
        appState.currentUser.photo ||
        getDefaultAvatar(appState.currentUser.name);
    }
  } catch (error) {
    console.error("Error al subir imagen:", error);
    showNotification("❌ Error al subir la foto: " + error.message, "error"); // <-- ERROR: showNotification is undeclared
    // Restaurar foto anterior en caso de error
    document.getElementById("profilePreview").src =
      appState.currentUser.photo || getDefaultAvatar(appState.currentUser.name);
  }
}

function handleUpdateProfile(e) {
  e.preventDefault();

  const isOwner = appState.currentUser.role === "OWNER";

  // Actualizar nickname siempre
  appState.currentUser.nickname =
    document.getElementById("profileNickname").value;

  if (isOwner) {
    appState.currentUser.name = document.getElementById("profileName").value;
    appState.currentUser.email = document.getElementById("profileEmail").value;
    logActivity(
      "USER_PROFILE_UPDATE",
      `Editó el perfil del usuario: ${appState.currentUser.email}`,
    );
  }

  appState.currentUser.country =
    document.getElementById("profileCountry").value;
  appState.currentUser.phone = document.getElementById("profilePhone").value;

  // Actualizar en el array de usuarios
  const userIndex = appState.users.findIndex(
    (u) => u.id === appState.currentUser.id,
  );
  if (userIndex !== -1) {
    appState.users[userIndex] = { ...appState.currentUser };
  }

  saveToLocalStorage();
  showNotification("Perfil actualizado exitosamente", "success"); // <-- ERROR: showNotification is undeclared
}

// ========== SIDEBAR ==========
function getSidebar(role) {
  const activeRole = appState.activeRole || role;
  let menuItems = "";
  // Solo mostrar botón de switch si el usuario es partner y tiene otro rol activo (profesor o alumno)
  const showSwitchButton =
    activeRole === "partner" &&
    (appState.currentUser.isProfesor || appState.currentUser.role === "ALUMNO");

  if (activeRole === "owner") {
    menuItems = `
      <li><a href="#" onclick="navigateTo('alertsDashboard'); return false;" class="${
        appState.currentView === "alertsDashboard" ? "active" : ""
      }">
        <span class="icon">📡</span><span> Canal de Alertas</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerDashboard'); return false;" class="${
        appState.currentView === "ownerDashboard" ? "active" : ""
      }"><span class="icon">📊</span><span> Dashboard</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerUsers'); return false;" class="${
        appState.currentView === "ownerUsers" ? "active" : ""
      }"><span class="icon">👥</span><span> Usuarios</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerPartners'); return false;" class="${
        appState.currentView === "ownerPartners" ? "active" : ""
      }"><span class="icon">🤝</span><span> Partners</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerDiagram'); return false;" class="${
        appState.currentView === "ownerDiagram" ? "active" : ""
      }"><span class="icon">🔗</span><span> Diagrama</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerWithdrawals'); return false;" class="${
        appState.currentView === "ownerWithdrawals" ? "active" : ""
      }"><span class="icon">💸</span><span> Retiros Pendientes</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerResources'); return false;" class="${
        appState.currentView === "ownerResources" ? "active" : ""
      }"><span class="icon">📚</span><span> Recursos</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerClasses'); return false;" class="${
        appState.currentView === "ownerClasses" ? "active" : ""
      }"><span class="icon">📤</span><span> Subir Cursos</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerLiveClasses'); return false;" class="${
        appState.currentView === "ownerLiveClasses" ? "active" : ""
      }"><span class="icon">🔴</span><span> Grabaciones en Vivo</span></a></li>
      <li><a href="#" onclick="navigateTo('studentProfile'); return false;" class="${
        appState.currentView === "studentProfile" ? "active" : ""
      }"><span class="icon">⚙️</span><span> Mi Perfil</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerCajaFuerte'); return false;" class="${
        appState.currentView === "ownerCajaFuerte" ? "active" : ""
      }"><span class="icon">💰</span><span> CAJAFUERTE</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerCalendar'); return false;" class="${
        appState.currentView === "ownerCalendar" ? "active" : ""
      }"><span class="icon">📅</span><span> Calendario (Editar)</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerAuditor'); return false;" class="${
        appState.currentView === "ownerAuditor" ? "active" : ""
      }"><span class="icon">🕵️</span><span> Auditor General</span></a></li>
      <li><a href="#" onclick="navigateTo('ownerIntegrations'); return false;" class="${
        appState.currentView === "ownerIntegrations" ? "active" : ""
      }"><span class="icon">👾</span><span> Discord Config</span></a></li>
      <li><a href="#" onclick="navigateTo('notesDashboard'); return false;" class="${
        appState.currentView === "notesDashboard" ? "active" : ""
      }"><span class="icon">📒</span><span> Notas Guardadas</span></a></li>
    `;
  } else if (activeRole === "profesor") {
    menuItems = `
      <li>
          <a href="#" onclick="navigateTo('alertsDashboard'); return false;" class="${appState.currentView === "alertsDashboard" ? "active" : ""}">
              <span class="icon">📡</span><span> Canal de Alertas</span>
          </a>
      </li>
      <li><a href="#" onclick="navigateTo('profesorDashboard'); return false;" class="${
        appState.currentView === "profesorDashboard" ? "active" : ""
      }"><span class="icon">📊</span><span> Dashboard</span></a></li>
      <li><a href="#" onclick="navigateTo('profesorClasses'); return false;" class="${
        appState.currentView === "profesorClasses" ? "active" : ""
      }"><span class="icon">📤</span><span> Subir Cursos</span></a></li>
      <li><a href="#" onclick="navigateTo('profesorResources'); return false;" class="${
        appState.currentView === "profesorResources" ? "active" : ""
      }"><span class="icon">📚</span><span> Recursos</span></a></li>
      <li><a href="#" onclick="navigateTo('profesorViewClasses'); return false;" class="${
        appState.currentView === "profesorViewClasses" ? "active" : ""
      }"><span class="icon">🎥</span><span> Cursos</span></a></li>
      <li><a href="#" onclick="navigateTo('profesorLiveClasses'); return false;" class="${
        appState.currentView === "profesorLiveClasses" ? "active" : ""
      }"><span class="icon">🔴</span><span> Grabaciones en Vivo</span></a></li>
      <li><a href="#" onclick="navigateTo('studentProfile'); return false;" class="${
        appState.currentView === "studentProfile" ? "active" : ""
      }"><span class="icon">⚙️</span><span> Mi Perfil</span></a></li>
      <li><a href="#" onclick="navigateTo('profesorCalendar'); return false;" class="${
        appState.currentView === "profesorCalendar" ? "active" : ""
      }"><span class="icon">📅</span><span> Calendario</span></a></li>
      <li><a href="#" onclick="navigateTo('notesDashboard'); return false;" class="${
        appState.currentView === "notesDashboard" ? "active" : ""
      }"><span class="icon">📒</span><span> Notas Guardadas</span></a></li>
    `;
  } else if (activeRole === "student") {
    menuItems = `
      <li>
          <a href="#" onclick="navigateTo('alertsDashboard'); return false;" class="${appState.currentView === "alertsDashboard" ? "active" : ""}">
              <span class="icon">📡</span><span> Canal de Alertas</span>
          </a>
      </li>
      <li><a href="#" onclick="navigateTo('studentDashboard'); return false;" class="${
        appState.currentView === "studentDashboard" ? "active" : ""
      }"><span class="icon">📊</span><span> Dashboard</span></a></li>
      <li><a href="#" onclick="navigateTo('studentCalendar'); return false;" class="${
        appState.currentView === "studentCalendar" ? "active" : ""
      }"><span class="icon">📅</span><span> Calendario</span></a></li>
      <li><a href="#" onclick="navigateTo('studentBitacora'); return false;" class="${
        appState.currentView === "studentBitacora" ? "active" : ""
      }"><span class="icon">📈</span><span> Bitácora</span></a></li>
      <li><a href="#" onclick="navigateTo('studentResources'); return false;" class="${
        appState.currentView === "studentResources" ? "active" : ""
      }"><span class="icon">📚</span><span> Recursos</span></a></li>
      <li><a href="#" onclick="navigateTo('studentClasses'); return false;" class="${
        appState.currentView === "studentClasses" ? "active" : ""
      }"><span class="icon">🎥</span><span> Cursos</span></a></li>
      <li><a href="#" onclick="navigateTo('studentLiveClasses'); return false;" class="${
        appState.currentView === "studentLiveClasses" ? "active" : ""
      }"><span class="icon">🔴</span><span> Grabaciones en Vivo</span></a></li>
      <li><a href="#" onclick="navigateTo('studentProfile'); return false;" class="${
        appState.currentView === "studentProfile" ? "active" : ""
      }"><span class="icon">⚙️</span><span> Mi Perfil</span></a></li>
      <li><a href="#" onclick="navigateTo('notesDashboard'); return false;" class="${
        appState.currentView === "notesDashboard" ? "active" : ""
      }"><span class="icon">📒</span><span> Notas Guardadas</span></a></li>
    `;
  } else if (activeRole === "partner") {
    // Menú normal de partner
    menuItems = `
      <li><a href="#" onclick="navigateTo('profesorPartner'); return false;" class="${
        appState.currentView === "profesorPartner" ? "active" : ""
      }"><span class="icon">🤝</span><span> Panel Partner</span></a></li>
      <li><a href="#" onclick="navigateTo('partnerReferrals'); return false;" class="${
        appState.currentView === "partnerReferrals" ? "active" : ""
      }"><span class="icon">👥</span><span> Mis Referidos</span></a></li>
      <li><a href="#" onclick="navigateTo('studentProfile'); return false;" class="${
        appState.currentView === "studentProfile" ? "active" : ""
      }"><span class="icon">⚙️</span><span> Mi Perfil</span></a></li>
      <li><a href="#" onclick="navigateTo('partnerCalendar'); return false;" class="${
        appState.currentView === "partnerCalendar" ? "active" : ""
      }"><span class="icon">📅</span><span> Calendario</span></a></li>
      <li><a href="#" onclick="navigateTo('notesDashboard'); return false;" class="${
        appState.currentView === "notesDashboard" ? "active" : ""
      }"><span class="icon">📒</span><span> Notas Guardadas</span></a></li>
      <li><a href="#" onclick="navigateTo('partnerWithdrawals'); return false;" class="${
        appState.currentView === "partnerWithdrawals" ? "active" : ""
      }"><span class="icon">💰</span><span> Solicitar Retiro</span></a>
</li>
    `;
  } else if (activeRole === "user") {
    menuItems = `
      <li><a href="#" onclick="navigateTo('userDashboard'); return false;" class="${
        appState.currentView === "userDashboard" ? "active" : ""
      }"><span class="icon">📊</span><span> Dashboard</span></a></li>
    `;
  }

  // Badge para mostrar rol(es)
  let roleBadge = "";
  if (activeRole === "partner" && !appState.currentUser.isProfesor) {
    roleBadge =
      '<span class="badge badge-info" style="margin-top: 0.5rem;">PARTNER</span>';
  } else if (activeRole === "profesor") {
    if (appState.currentUser.isPartner) {
      roleBadge =
        '<span class="badge badge-warning" style="margin-top: 0.5rem;">PROFESOR</span>';
    } else {
      roleBadge =
        '<span class="badge badge-warning" style="margin-top: 0.5rem;">PROFESOR</span>';
    }
  }

  return `
    <div class="dashboard-layout">
      <aside class="sidebar">
        <div class="sidebar-header">
          <h2>AFULL TRADER</h2>
          <p>${appState.currentUser.name}</p>
          ${roleBadge}
        </div>

        <nav class="sidebar-nav">
          <ul>
            ${menuItems}
          </ul>
        </nav>

        <div class="sidebar-footer">
          <p style="font-size: 0.75rem; color: var(--text-muted); text-align: center; margin-bottom: 0.5rem;">
            © 2026 AFULL TRADER
          </p>
        </div>
      </aside>
  `;
}

function loadSidebarState() {
  const sidebarCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
  if (sidebarCollapsed) {
    // Aplicar estado colapsado después de renderizar
    setTimeout(() => {
      const sidebar = document.querySelector(".sidebar");
      const mainContent = document.querySelector(".main-content");
      if (sidebar) sidebar.classList.add("collapsed");
      if (mainContent) mainContent.classList.add("expanded");
    }, 100);
  }
}

function toggleSidebar() {
  const sidebar = document.querySelector(".sidebar");
  const mainContent = document.querySelector(".main-content");

  if (sidebar && mainContent) {
    sidebar.classList.toggle("collapsed");
    mainContent.classList.toggle("expanded");

    // Guardar estado en localStorage
    const isCollapsed = sidebar.classList.contains("collapsed");
    localStorage.setItem("sidebarCollapsed", isCollapsed.toString());
  }
}

// Función para cambiar la vista del partner
function switchPartnerView(mode) {
  appState.partnerViewMode = mode;
  saveToLocalStorage();

  // Si el usuario es PROFESOR y quiere ver como profesor
  if (mode === "profesor" && appState.currentUser.role === "PROFESOR") {
    navigateTo("profesorDashboard");
  }
  // Si quiere ver como estudiante
  else if (mode === "student") {
    navigateTo("studentDashboard");
  }
  // Vista normal de partner
  else {
    navigateTo("partnerDashboard");
  }
}

// ========== FUNCIONES PARA MANEJO DE ROLES ==========
function getUserAvailableRoles(user) {
  const roles = [];

  if (user.role === "OWNER") {
    roles.push({ key: "owner", label: "👑 Owner", emoji: "👑" });
    return roles;
  }

  if (user.isProfesor) {
    roles.push({
      key: "profesor",
      label: "Profesor",
      emoji: "👨‍",
    });
  }

  // Un partner puede ser un usuario con rol PARTNER o un Profesor
  if (user.isPartner || user.isProfesor) {
    roles.push({ key: "partner", label: "Partner", emoji: "🤝" });
  }

  if (user.role === "ALUMNO") {
    roles.push({ key: "student", label: "Alumno", emoji: "🎓" });
  }

  if (user.role === "USER") {
    roles.push({ key: "user", label: "Usuario", emoji: "👤" });
  }

  return roles;
}

function getUserPrimaryRole(user) {
  if (user.role === "OWNER") return "owner";
  if (user.isProfesor) return "profesor";
  if (user.role === "ALUMNO") return "student";
  if (user.isPartner) return "partner"; // Si es partner explícitamente
  if (user.isProfesor && user.isPartner) return "profesor"; // Si es profesor y partner
  return "user";
}

function switchActiveRole(roleKey) {
  const user = appState.currentUser;
  const availableRoles = getUserAvailableRoles(user);
  const selectedRole = availableRoles.find((r) => r.key === roleKey);

  if (!selectedRole) {
    showNotification("No tienes permiso para usar ese rol", "error"); // <-- ERROR: showNotification is undeclared
    return;
  }

  appState.activeRole = roleKey;
  saveToLocalStorage();

  // Navegar al dashboard correspondiente
  switch (roleKey) {
    case "owner":
      navigateTo("ownerDashboard");
      break;
    case "profesor":
      navigateTo("profesorDashboard");
      break;
    case "partner":
      navigateTo("partnerDashboard");
      break;
    case "student":
      navigateTo("studentDashboard");
      break;
    case "user":
      navigateTo("userDashboard");
      break;
  }

  showNotification(`Cambiado a modo ${selectedRole.label}`, "success"); // <-- ERROR: showNotification is undeclared
}

// ========== FUNCIONES AUXILIARES ==========
// Función auxiliar para generar un código de partner único
function generatePartnerCode() {
  return "PT" + Math.random().toString(36).substr(2, 8).toUpperCase();
}

function checkExpiredPlans() {
  const now = new Date();
  let expiredCount = 0;

  appState.users.forEach((user) => {
    // AGREGADO: Si el usuario está pausado, saltamos la verificación
    if (user.isPaused) return;

    if (user.role === "ALUMNO" && user.planExpiry) {
      const expiryDate = new Date(user.planExpiry);

      if (expiryDate < now && !user.expiryNotified) {
        user.planExpired = true;
        user.expiryNotified = true;

        user.role = "USER";
        user.previousRole = "ALUMNO";

        delete user.planType;
        delete user.planStartDate;
        delete user.planExpiry;

        if (user.isPartner && user.role !== "PARTNER" && !user.isProfesor) {
          user.isPartner = false;
          delete user.partnerCode;
          delete user.partnerLink;
        }

        notifyPlanExpired(user);
        expiredCount++;
      }
    }
  });

  if (expiredCount > 0) {
    saveToLocalStorage();
    console.log(`✅ ${expiredCount} plan(es) vencido(s) procesados`);
  }
}

// Ejecutar chequeo de planes vencidos periódicamente
// setInterval(checkExpiredPlans, 60 * 1000); // Cada 60 segundos
// Ejecutar primera verificación un poco después de la carga inicial
// setTimeout(checkExpiredPlans, 5000);

// ========== CAMBIOS DE ROLES Y FUNCIONES DE NOTIFICACIÓN ==========

// Función para mostrar notificaciones en pantalla
function showNotification(message, type = "info") {
  const notification = document.createElement("div");
  notification.className = `notification notification-${type}`;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 1rem 1.5rem;
    background: ${
      type === "success"
        ? "var(--primary)"
        : type === "error"
          ? "#ff4560"
          : "var(--secondary)"
    };
    color: white;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 10000;
    animation: slideInRight 0.3s ease-out;
    max-width: 300px;
  `;
  notification.textContent = message;

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = "slideOutRight 0.3s ease-out";
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function getHeaderBar(title) {
  const availableRoles = getUserAvailableRoles(appState.currentUser);
  const hasMultipleRoles = availableRoles.length > 1;

  return `
    <div class="header-bar">
      <div style="display: flex; align-items: center; gap: 1rem;">
        <button class="sidebar-toggle" onclick="toggleSidebar()">
          <span class="icon">☰</span>
        </button>
        <h1>${title}</h1>
      </div>
      
      <div style="display: flex; align-items: center; gap: 1rem;">
        ${
          /* Agregando toggle de tema al header en lugar de flotante */ getThemeToggleHTML()
        }
        
        ${
          hasMultipleRoles
            ? `
          <div class="role-switcher">
            <select onchange="switchActiveRole(this.value)" class="form-control" style="padding: 0.5rem; min-width: 150px;">
              ${availableRoles
                .map(
                  (role) => `
                <option value="${role.key}" ${
                  appState.activeRole === role.key ? "selected" : ""
                }>
                  ${role.emoji} ${role.label}
                </option>
              `,
                )
                .join("")}
            </select>
          </div>
        `
            : ""
        }
        
        <button class="btn btn-secondary btn-sm" onclick="logout()">
          Cerrar Sesión
        </button>
      </div>
    </div>
  `;
}

// Función para renderizar la vista de recuperación de contraseña
function renderForgotPassword() {
  return `
    <div class="auth-container">
      <div class="auth-box">
        <div class="logo-container">
          <h1>AFULL TRADER</h1>
          <p>Recuperar Contraseña</p>
        </div>

        <div class="alert alert-info">
          <strong>📧 Contacta al administrador</strong><br>
          Por favor, contacta con el equipo de AFULL TRADER para restablecer tu contraseña.
        </div>

        <div style="margin: 2rem 0;">
          <p style="text-align: center; color: var(--text-muted);">
            Envía un correo a:<br>
            <strong style="color: var(--primary);">soporte@afulltrader.com</strong>
          </p>
        </div>

        <button class="btn btn-secondary btn-block" onclick="navigateTo('login')">
          Volver al Login
        </button>
      </div>
    </div>
  `;
}

// Funciones de notificación a Discord
async function notifyUserRegistered(user) {
  try {
    // CAMBIO AQUÍ: Prioriza appState, si no existe usa CONFIG
    const webhook =
      appState.webhooks.usuariosRegistrados ||
      CONFIG.DISCORD_WEBHOOKS.usuariosRegistrados;
    if (!webhook) return; // Si no hay ninguno configurado, no hace nada
    const message = {
      content: "🎉 **Nuevo Usuario Registrado**",
      embeds: [
        {
          title: "Registro de Usuario",
          color: 5814783,
          fields: [
            { name: "Nombre", value: user.name, inline: true },
            { name: "Email", value: user.email, inline: true },
            { name: "País", value: user.country, inline: true },
            {
              name: "Teléfono",
              value: user.phone || "No especificado",
              inline: true,
            },
            {
              name: "Fecha",
              value: new Date(user.createdAt).toLocaleString("es-AR"),
              inline: false,
            },
          ],
          footer: { text: "Sistema AFULL TRADER" },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
  } catch (error) {
    console.error("Error al enviar notificación:", error);
  }
}

async function notifyAlumnoActivated(user) {
  try {
    const webhook = CONFIG.DISCORD_WEBHOOKS.alumnoActivado;
    const message = {
      content: "✅ **Alumno Activado**",
      embeds: [
        {
          title: "Nuevo Alumno Activo",
          color: 3066993,
          fields: [
            { name: "Nombre", value: user.name, inline: true },
            { name: "Email", value: user.email, inline: true },
            { name: "Plan", value: user.planType, inline: true },
            {
              name: "Vencimiento",
              value: new Date(user.planExpiry).toLocaleDateString("es-AR"),
              inline: true,
            },
          ],
          footer: { text: "Sistema AFULL TRADER" },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
  } catch (error) {
    console.error("Error al enviar notificación:", error);
  }
}

async function notifyPartnerAlumnoActivated(partner, alumno) {
  try {
    const webhook = CONFIG.DISCORD_WEBHOOKS.partnerReferido;
    const message = {
      content: "🎯 **Referido Activado**",
      embeds: [
        {
          title: "Alumno Referido Activado",
          color: 15844367,
          fields: [
            { name: "Partner", value: partner.name, inline: true },
            { name: "Alumno", value: alumno.name, inline: true },
            { name: "Plan", value: alumno.planType, inline: true },
            { name: "Email Alumno", value: alumno.email, inline: false },
          ],
          footer: { text: "Sistema AFULL TRADER" },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
  } catch (error) {
    console.error("Error al enviar notificación:", error);
  }
}

async function notifyPlanExpired(user) {
  try {
    const webhook = CONFIG.DISCORD_WEBHOOKS.planVencido;
    const message = {
      content: "⚠️ **Plan Vencido**",
      embeds: [
        {
          title: "Plan de Alumno Vencido",
          color: 15158332,
          fields: [
            { name: "Nombre", value: user.name, inline: true },
            { name: "Email", value: user.email, inline: true },
            {
              name: "Plan Anterior",
              value: user.previousRole || "ALUMNO",
              inline: true,
            },
            {
              name: "Fecha Vencimiento",
              value: new Date().toLocaleDateString("es-AR"),
              inline: false,
            },
          ],
          footer: { text: "Sistema AFULL TRADER" },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
  } catch (error) {
    console.error("Error al enviar notificación:", error);
  }
}

function renderOwnerDiagram() {
  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Diagrama de Flujo")} 

      <div class="card" style="padding: 0; overflow: hidden; height: calc(100vh - 140px);">
        <iframe src="diagrama.html" 
                style="width: 100%; height: 100%; border: none;"
                title="Diagrama de Flujo">
        </iframe>
      </div>
    </div>
  `;
}

// ========== CLASES EN VIVO - OWNER Y PROFESORES ==========
function renderOwnerLiveClasses() {
  return renderLiveClassesUpload("owner");
}

// ========== VISTA ACTUALIZADA PARA PROFESORES (CON CARGA DE ZOOM) ==========

function renderProfesorLiveClasses() {
  const allLiveClasses = appState.liveClasses || [];
  // Filtrar solo las clases que pertenecen a este profesor
  const myClasses = allLiveClasses.filter(
    (c) => c.teacherId === appState.currentUser.id,
  );

  return `
    ${getSidebar("profesor")}
    <div class="main-content">
      ${getHeaderBar("Grabaciones en Vivo")} 

      <div class="card" style="margin-top: 1rem; border: 1px solid var(--glass-border); background: rgba(29, 39, 2, 0.03);">
        <h2 style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 1.5rem;">🎬</span> Agregar Clip de Zoom
        </h2>
        <p class="text-muted" style="margin-bottom: 1.5rem;">Agrega un clip de Zoom con su enlace y miniatura embed</p>
        
        <form id="uploadZoomClipForm" onsubmit="handleUploadZoomClip(event); return false;">
          <div class="form-group">
            <label>Nombre del Video *</label>
            <input type="text" id="zoomClipTitle" required class="form-control"
              placeholder="Ej: Análisis de Mercado - Sesión New York">
          </div>

          <div class="form-group">
            <label>Enlace del Clip de Zoom *</label>
            <input type="url" id="zoomClipLink" required class="form-control"
              placeholder="https://zoom.us/clips/share/...">
            <small class="text-muted">Pega el enlace completo del clip de Zoom</small>
          </div>

          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <label style="margin-bottom: 0;">Código Embed de Zoom *</label>
              <button type="button" class="btn-sm" 
                  onclick="openZoomConverter()" 
                  style="background: var(--accent); color: white; border: none; border-radius: 8px; padding: 6px 12px; font-size: 0.75rem; display: flex; align-items: center; gap: 5px; cursor: pointer;">
                <span>🔄</span> Abrir Convertidor
              </button>
            </div>
            <textarea id="zoomClipEmbed" class="form-control" rows="4" required
              placeholder='Pega el código HTML embed completo de Zoom'></textarea>
            <small class="text-muted">El código debe empezar con &lt;div&gt; o &lt;script&gt;</small>
          </div>

          <div class="form-group">
            <label>Descripción (opcional)</label>
            <textarea id="zoomClipDescription" class="form-control" rows="2"
              placeholder="Breve resumen de lo visto en la clase..."></textarea>
          </div>
          
          <button type="submit" class="btn btn-primary" id="uploadZoomBtn" style="width: 100%; margin-top: 10px; font-weight: 600;">
            <span class="icon">🎬</span> Agregar Clip de Zoom
          </button>
        </form>
      </div>
      
      <div class="card" style="margin-top: 2rem;">
        <h2>📺 Mis Grabaciones Subidas (${myClasses.length})</h2>
        
        ${
          myClasses.length === 0
            ? `<p class="text-muted">No has subido ninguna grabación todavía.</p>`
            : `
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem; margin-top: 1rem;">
            ${myClasses
              .map(
                (liveClass) => `
              <div class="live-class-card">
                <div class="live-class-thumbnail" onclick="playZoomClip(${
                  liveClass.id
                })" style="cursor: pointer; position: relative;">
                  ${liveClass.embedCode}
                  <div class="play-overlay">
                    <span style="font-size: 3rem;">▶️</span>
                  </div>
                </div>
                <div style="padding: 1rem;">
                  <span style="background: #2d8cff; color: white; padding: 0.25rem 0.75rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600;">ZOOM CLIP</span>
                  <h3 style="margin: 0.5rem 0; font-size: 1.1rem;">${
                    liveClass.title
                  }</h3>
                  <p class="text-muted" style="font-size: 0.85rem; margin-bottom: 0.75rem;">
                    ${liveClass.description || "Sin descripción"}
                  </p>
                  <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: var(--text-muted);">
                    <span>📅 ${new Date(
                      liveClass.uploadDate,
                    ).toLocaleDateString("es-AR")}</span>
                    <button onclick="deleteLiveClass(${
                      liveClass.id
                    })" class="btn btn-danger btn-sm" style="padding: 4px 8px;">🗑️</button>
                  </div>
                </div>
              </div>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    </div>
  `;
}
function renderLiveClassesUpload(role) {
  const allLiveClasses = appState.liveClasses || [];

  // Para profesores, filtrar solo sus clases
  const myClasses =
    role === "profesor"
      ? allLiveClasses.filter((c) => c.teacherId === appState.currentUser.id)
      : allLiveClasses;

  return `
    ${getSidebar(role)}
    <div class="main-content">
      ${getHeaderBar("Grabaciones en Vivo")} 

      <div class="card" style="margin-top: 2rem;"> 
        <h2>🎬 Agregar Clip de Zoom</h2>
        <p class="text-muted" style="margin-bottom: 1.5rem;">Agrega un clip de Zoom con su enlace y miniatura embed</p>
        
        <form id="uploadZoomClipForm" onsubmit="handleUploadZoomClip(event); return false;">
          <div class="form-group"> 
            <label>Nombre del Video *</label>
            <input type="text" id="zoomClipTitle" required class="form-control"
              placeholder="Ej: Análisis de Mercado 06/01/2026">
          </div>

          <div class="form-group">
            <label>Enlace del Clip de Zoom *</label>
            <input type="url" id="zoomClipLink" required class="form-control"
              placeholder="https://zoom.us/clips/share/AS6JhiS9Rne7PxQ7eXa7wg">
            <small class="text-muted">Pega el enlace completo del clip de Zoom</small>
          </div>
          <div class="form-group">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
              <label style="margin-bottom: 0;">Código Embed de Zoom *</label>
              <button type="button" class="btn-sm" 
                  onclick="openZoomConverter()" 
                  style="background: var(--accent); color: white; border: none; border-radius: 8px; padding: 4px 10px; font-size: 0.75rem; display: flex; align-items: center; gap: 5px;">
                <span>🔄</span> Abrir Convertidor
              </button>
            </div>
            <textarea id="zoomClipEmbed" class="form-control" rows="6" required
              placeholder='<div><a href="https://zoom.us/clips/share/...">...</a></div>'></textarea>
            <small class="text-muted">Pega el código HTML embed completo de Zoom</small>
          </div>

          <div class="form-group">
            <label>Descripción (opcional)</label>
            <textarea id="zoomClipDescription" class="form-control" rows="3"
              placeholder="Agrega una descripción opcional del contenido..."></textarea>
          </div>
          
          <button type="submit" class="btn btn-primary" id="uploadZoomBtn">
            <span class="icon">🎬</span> Agregar Clip de Zoom
          </button>
        </form>
      </div>
      
      <div class="card">
        <h2>📺 Mis Clases en Vivo (${myClasses.length})</h2>
        
        ${
          myClasses.length === 0
            ? `
            <p class="text-muted">No has subido ninguna clase en vivo todavía.</p>
            `
            : `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem; margin-top: 1rem;">
              ${myClasses
                .map((liveClass) => {
                  const reactions = getClassReactionsSummary(liveClass.id);
                  const isZoomClip = liveClass.type === "zoom";

                  return `
                  <div class="live-class-card">
                    ${
                      isZoomClip
                        ? `
                      <div class="live-class-thumbnail" onclick="playZoomClip(${liveClass.id})" style="cursor: pointer; position: relative;">
                        ${liveClass.embedCode}
                        <div class="play-overlay">
                          <span style="font-size: 3rem;">▶️</span>
                        </div>
                      </div>
                    `
                        : `
                      <div class="live-class-thumbnail" onclick="playLiveClass(${liveClass.id})">
                        <img src="${liveClass.thumbnail}" alt="${liveClass.title}"
                          style="width: 100%; height: 200px; object-fit: cover; border-radius: 12px; cursor: pointer;">
                        <div class="play-overlay">
                          <span style="font-size: 3rem;">▶️</span>
                        </div>
                      </div>
                    `
                    }
                    <div style="padding: 1rem;">
                      ${
                        isZoomClip
                          ? '<span style="background: #2d8cff; color: white; padding: 0.25rem 0.75rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600;">ZOOM CLIP</span>'
                          : ""
                      }
                      <h3 style="margin-bottom: 0.5rem; margin-top: ${
                        isZoomClip ? "0.5rem" : "0"
                      }; font-size: 1.1rem;">${liveClass.title}</h3>
                      <p class="text-muted" style="font-size: 0.9rem; margin-bottom: 0.75rem;">
                        ${liveClass.description || "Sin descripción"}
                      </p>
                      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; color: var(--text-muted);">
                        <span>📅 ${new Date(
                          liveClass.uploadDate,
                        ).toLocaleDateString("es-AR")}</span>
                        <span>👨‍🏫 ${liveClass.teacherName}</span>
                      </div>
                      <div class="reactions-summary" style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">
                        <strong>Reacciones:</strong>
                        ${
                          reactions.total === 0
                            ? `
                              <span class="text-muted">Sin reacciones aún</span>
                              `
                            : `
                              <div style="display: flex; gap: 1rem; margin-top: 0.5rem; flex-wrap: wrap;">
                                ${Object.entries(reactions.byEmoji)
                                  .map(
                                    ([emoji, count]) => `
                                    <span style="font-size: 1.2rem;">${emoji} ${count}</span>
                                    `,
                                  )
                                  .join("")}
                              </div>
                              <div style="margin-top: 0.5rem; color: var(--text-muted); font-size: 0.85rem;">
                                Total: ${reactions.total} reacciones
                              </div>
                              `
                        }
                      </div>
                      <button onclick="deleteLiveClass(${
                        liveClass.id
                      })" class="btn btn-danger btn-sm"
                        style="margin-top: 1rem; width: 100%;">
                        🗑️ Eliminar
                      </button>
                    </div>
                  </div>
                `;
                })
                .join("")}
            </div>
            `
        }
      </div>
    </div>
  `;
}

// ========== FUNCIONES DE CLASES EN VIVO ==========

async function handleUploadLiveClass(event) {
  event.preventDefault();

  const videoFile = document.getElementById("liveClassVideo").files[0];
  const title = document.getElementById("liveClassTitle").value.trim();
  const description = document
    .getElementById("liveClassDescription")
    .value.trim();

  if (!videoFile) {
    showNotification("Por favor selecciona un archivo de video", "error"); // <-- ERROR: showNotification is undeclared
    return;
  }

  if (!title) {
    showNotification("Por favor ingresa un título", "error"); // <-- ERROR: showNotification is undeclared
    return;
  }

  if (videoFile.size > 5 * 1024 * 1024 * 1024) {
    showNotification("El video no debe superar los 5GB", "error"); // <-- ERROR: showNotification is undeclared
    return;
  }

  // Mostrar progress bar
  const progressDiv = document.getElementById("uploadProgress");
  const progressBar = document.getElementById("uploadProgressBar");
  const progressText = document.getElementById("uploadProgressText");
  const uploadBtn = document.getElementById("uploadBtn");

  progressDiv.style.display = "block";
  uploadBtn.disabled = true;
  uploadBtn.innerHTML = '<span class="icon">⏳</span> Subiendo...';

  try {
    // Generar thumbnail del video
    progressText.textContent = "Generando miniatura...";
    const thumbnail = await generateVideoThumbnail(videoFile);

    // Crear FormData
    const formData = new FormData();
    formData.append("video", videoFile);
    formData.append("title", title);
    formData.append("description", description);
    formData.append("thumbnail", thumbnail);
    formData.append("teacherId", appState.currentUser.id);
    formData.append("teacherName", appState.currentUser.name);

    progressText.textContent = "Subiendo video...";
    progressBar.style.width = "50%";

    // Subir a servidor
    const response = await fetch("api/api.php?action=uploadLiveClass", {
      method: "POST",
      body: formData,
    });

    const result = await response.json();

    if (result.success) {
      // Agregar a localStorage
      const newLiveClass = {
        id: result.classId || Date.now(),
        title: title,
        description: description,
        videoPath: result.videoPath,
        thumbnail: thumbnail,
        teacherId: appState.currentUser.id,
        teacherName: appState.currentUser.name,
        uploadDate: new Date().toISOString(),
      };

      appState.liveClasses.push(newLiveClass);
      localStorage.setItem("liveClasses", JSON.stringify(appState.liveClasses));

      progressBar.style.width = "100%";
      progressText.textContent = "¡Completado!";

      showNotification("Clase en vivo subida exitosamente", "success"); // <-- ERROR: showNotification is undeclared

      // Recargar vista
      setTimeout(() => {
        if (appState.currentUser.role === "OWNER") {
          navigateTo("ownerLiveClasses");
        } else {
          navigateTo("profesorLiveClasses");
        }
      }, 1500);
    } else {
      throw new Error(result.message || "Error al subir la clase");
    }
  } catch (error) {
    console.error("Error:", error);
    showNotification("Error al subir la clase: " + error.message, "error"); // <-- ERROR: showNotification is undeclared
    uploadBtn.disabled = false;
    uploadBtn.innerHTML = '<span class="icon">📤</span> Cargar Clase en Vivo';
    progressDiv.style.display = "none";
  }
}

function generateVideoThumbnail(videoFile) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    video.onloadedmetadata = () => {
      // Ir a 1 segundo del video para la miniatura
      video.currentTime = 1;
    };

    video.onseeked = () => {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Convertir a Base64
      const thumbnail = canvas.toDataURL("image/jpeg", 0.7);
      resolve(thumbnail);
    };

    video.onerror = () => {
      reject(new Error("Error al cargar el video"));
    };

    video.src = URL.createObjectURL(videoFile);
  });
}

function playLiveClass(classId) {
  const liveClass = appState.liveClasses.find((c) => c.id === classId);
  if (!liveClass) {
    showNotification("Clase no encontrada", "error");
    return;
  }
  logActivity(
    "LIVE_WATCH",
    `Comenzó a ver grabación en vivo: ${liveClass.title}`,
  ); // <--- AGREGAR
  const modal = document.createElement("div");
  modal.className = "modal-overlay"; // Clase crítica para que funcione el cierre

  modal.style.cssText = `
    position: fixed; top: 0; left: 0; width: 100%; height: 100%;
    background: rgba(0, 0, 0, 0.9); z-index: 10000;
    display: flex; align-items: center; justify-content: center;
    backdrop-filter: blur(8px); animation: fadeIn 0.3s ease;
  `;

  modal.innerHTML = `
    <div class="modal-content" style="
        width: 90%; max-width: 1100px; background: var(--bg-card);
        border-radius: 20px; overflow: hidden; position: relative;
        box-shadow: 0 25px 60px rgba(0,0,0,0.5); border: 1px solid var(--glass-border);
    ">
      <button onclick="closeVideoModal()" style="
          position: absolute; top: 1.5rem; right: 1.5rem; z-index: 10;
          background: rgba(0,0,0,0.6); color: white; border: 1px solid rgba(255,255,255,0.2); 
          width: 44px; height: 44px; border-radius: 50%; cursor: pointer; 
          font-size: 1.8rem; display: flex; align-items: center; justify-content: center;
          transition: all 0.2s;
      " onmouseover="this.style.background='var(--primary)'; this.style.transform='rotate(90deg)'" 
        onmouseout="this.style.background='rgba(0,0,0,0.6)'; this.style.transform='rotate(0deg)'">×</button>
      
      <div style="position: relative; padding-bottom: 56.25%; height: 0; background: #000;">
        <video controls autoplay style="position: absolute; top: 0; left: 0; width: 100%; height: 100%;">
          <source src="${liveClass.videoPath}" type="video/mp4">
          Tu navegador no soporta el elemento de video.
        </video>
      </div>
      
      <div style="padding: 1.5rem 2rem;">
        <div>
            <span style="background: var(--primary); color: white; padding: 2px 8px; border-radius: 4px; font-size: 0.7rem; font-weight: bold; text-transform: uppercase;">CLASE GRABADA</span>
            <h2 style="margin: 0.5rem 0; color: var(--text-main); font-size: 1.5rem;">${
              liveClass.title
            }</h2>
        </div>
        
        <p class="text-muted" style="font-size: 1rem; line-height: 1.5;">${
          liveClass.description || "Sin descripción disponible."
        }</p>
        
        <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--glass-border); display: flex; gap: 1.5rem; font-size: 0.9rem; color: var(--text-muted);">
          <span>👨‍🏫 <strong>Profesor:</strong> ${liveClass.teacherName}</span>
          <span>📅 <strong>Fecha:</strong> ${new Date(
            liveClass.uploadDate,
          ).toLocaleDateString("es-AR")}</span>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}

function closeVideoModal() {
  // 1. CERRAR MODAL DE CLASES GRABADAS (Estático)
  const staticModal = document.getElementById("videoModal");
  if (staticModal) {
    staticModal.style.display = "none";
    const playerContainer = document.getElementById("videoPlayer");
    if (playerContainer) playerContainer.innerHTML = "";
  }

  // 2. CERRAR MODAL FLOTANTE DE CLASES EN VIVO (Dinámico)
  const dynamicModal = document.querySelector(".modal-overlay");
  if (dynamicModal) {
    dynamicModal.remove(); // Esto elimina el flotante
  }
}

// Aquí es donde se modificó el código
function reactToLiveClass(classId, emoji) {
  const userId = appState.currentUser.id;

  // Buscar si ya tiene una reacción
  const existingReactionIndex = appState.liveClassReactions.findIndex(
    (r) => r.classId === classId && r.userId === userId,
  );

  if (existingReactionIndex !== -1) {
    // Si ya reaccionó con el mismo emoji, quitarlo
    if (appState.liveClassReactions[existingReactionIndex].emoji === emoji) {
      appState.liveClassReactions.splice(existingReactionIndex, 1);
      showNotification("Reacción eliminada", "success");
    } else {
      // Cambiar la reacción
      appState.liveClassReactions[existingReactionIndex].emoji = emoji;
      showNotification("Reacción actualizada", "success");
    }
  } else {
    // Agregar nueva reacción
    appState.liveClassReactions.push({
      classId: classId,
      userId: userId,
      emoji: emoji,
      date: new Date().toISOString(),
    });
    showNotification("¡Reacción agregada!", "success");
  }

  localStorage.setItem(
    "liveClassReactions",
    JSON.stringify(appState.liveClassReactions),
  );

  // Recargar vista
  navigateTo("studentLiveClasses");
}

function getUserReaction(classId) {
  const userId = appState.currentUser.id;
  const reaction = appState.liveClassReactions.find(
    (r) => r.classId === classId && r.userId === userId,
  );
  return reaction ? reaction.emoji : null;
}

function getClassReactionsSummary(classId) {
  const reactions = appState.liveClassReactions.filter(
    (r) => r.classId === classId,
  );

  const summary = {
    total: reactions.length,
    byEmoji: {},
  };

  reactions.forEach((r) => {
    if (!summary.byEmoji[r.emoji]) {
      summary.byEmoji[r.emoji] = 0;
    }
    summary.byEmoji[r.emoji]++;
  });

  return summary;
}

// Aquí es donde se modificó el código
function deleteLiveClass(classId) {
  if (!confirm("¿Estás seguro de que quieres eliminar esta clase en vivo?")) {
    return;
  }

  // Eliminar la clase
  const index = appState.liveClasses.findIndex((c) => c.id === classId);
  if (index !== -1) {
    appState.liveClasses.splice(index, 1);
    localStorage.setItem("liveClasses", JSON.stringify(appState.liveClasses));

    // Eliminar todas las reacciones asociadas
    appState.liveClassReactions = appState.liveClassReactions.filter(
      (r) => r.classId !== classId,
    );
    localStorage.setItem(
      "liveClassReactions",
      JSON.stringify(appState.liveClassReactions),
    );

    showNotification("Clase eliminada exitosamente", "success");

    // Recargar vista
    if (appState.currentUser.role === "OWNER") {
      navigateTo("ownerLiveClasses");
    } else {
      navigateTo("profesorLiveClasses");
    }
  }
}

// ========== GESTIÓN DE PERFIL DE USUARIO ==========
// Agrega una nueva vista para el perfil de usuario
function renderUserProfile() {
  // Determinar el rol para mostrar el sidebar correcto
  let sidebarRole = "user";
  if (appState.currentUser.isProfesor) {
    sidebarRole = "profesor";
  } else if (appState.currentUser.isPartner) {
    sidebarRole = "partner";
  }

  // Verificar si es owner
  const isOwner = appState.currentUser.role === "OWNER";

  return `
    ${getSidebar(isOwner ? "owner" : sidebarRole)}
    <div class="main-content">
      ${getHeaderBar("Mi Perfil")} 

      <div class="card" style="max-width: 1000px; margin: 30 auto;">
        <h2>Información Personal</h2>
        <form onsubmit="handleUpdateProfile(event)">
          <div class="profile-image-upload">
            <img src="${
              appState.currentUser.photo ||
              getDefaultAvatar(appState.currentUser.name)
            }" alt="Profile" class="profile-image-preview" id="profilePreview">
            <label class="upload-btn">
              📸 Cambiar Foto
              <input type="file" accept="image/png,image/jpeg,image/jpg" onchange="handleProfileImageChange(event)" style="display: none;">
            </label>
            <small style="text-align: center; margin-top: 0.5rem; display: block;">
              Formatos: PNG, JPG, JPEG (máx. 5MB)
            </small>
          </div>

          <div class="form-group">
            <label>Nickname / Apodo</label>
            <input type="text" class="form-control" id="profileNickname" value="${
              appState.currentUser.nickname || ""
            }" placeholder="Tu apodo">
          </div>

          <div class="form-group">
            <label>Nombre Completo</label>
            <input type="text" class="form-control" id="profileName" value="${
              appState.currentUser.name
            }" ${!isOwner ? "readonly" : ""} ${
              !isOwner
                ? 'style="background-color: var(--surface); cursor: not-allowed;"'
                : ""
            }>
            ${
              !isOwner
                ? '<small style="color: var(--text-secondary);">Este campo solo puede ser editado por el administrador</small>'
                : ""
            }
          </div>

          <div class="form-group">
            <label>Email</label>
            <input type="email" class="form-control" id="profileEmail" value="${
              appState.currentUser.email
            }" ${!isOwner ? "readonly" : ""} ${
              !isOwner
                ? 'style="background-color: var(--surface); cursor: not-allowed;"'
                : ""
            }>
            ${
              !isOwner
                ? '<small style="color: var(--text-secondary);">Este campo solo puede ser editado por el administrador</small>'
                : ""
            }
          </div>

          <div class="form-group">
            <label>País</label>
            <input type="text" class="form-control" id="profileCountry" value="${
              appState.currentUser.country || ""
            }">
          </div>

          <div class="form-group">
            <label>Teléfono</label>
            <input type="tel" class="form-control" id="profilePhone" value="${
              appState.currentUser.phone || ""
            }">
          </div>

          <button type="submit" class="btn btn-primary">Guardar Cambios</button>
        </form>
      </div>
    </div>
  `;
}

// ========== GESTIÓN DE CAMBIOS DE ROLES ==========
// Esta función se encuentra en la sección GESTIÓN DE USUARIOS (OWNER)
// ya que fue modificada
// ... (la función changeUserRole ya está definida arriba y modificada) ...

// ========== FUNCIÓN PARA MOSTRAR MODAL DE SELECCIÓN DE PLAN ==========
function showPlanSelectionModal(userId) {
  return new Promise((resolve) => {
    const modal = document.createElement("div");
    modal.id = "planModal";
    modal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10000;
      animation: fadeIn 0.2s ease-out;
    `;

    const modalContent = document.createElement("div");
    modalContent.style.cssText = `
      background: var(--surface);
      border-radius: 16px;
      padding: 2rem;
      max-width: 500px;
      width: 90%;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
      animation: slideUp 0.3s ease-out;
    `;

    const plans = [
      { id: "0", name: "Prueba", days: 0.00139, color: "#f59e0b", icon: "⚡" }, // 2 minutos en días
      { id: "1", name: "Mensual", days: 30, color: "#3b82f6", icon: "📅" },
      { id: "2", name: "Trimestral", days: 90, color: "#8b5cf6", icon: "📆" },
      { id: "3", name: "Semestral", days: 180, color: "#ec4899", icon: "🗓️" },
      { id: "4", name: "Anual", days: 365, color: "#10b981", icon: "📊" },
    ];

    modalContent.innerHTML = `
      <h3 style="margin: 0 0 1.5rem 0; color: var(--text); font-size: 1.5rem; font-weight: 600;">
        Selecciona el Plan
      </h3>
      <div style="display: grid; gap: 0.75rem;">
        ${plans
          .map(
            (plan) => `
          <button
            class="plan-option"
            data-plan="${plan.id}"
            style="
              display: flex;
              align-items: center;
              gap: 1rem;
              padding: 1rem 1.25rem;
              border: 2px solid var(--border);
              border-radius: 12px;
              background: var(--background);
              color: var(--text);
              cursor: pointer;
              transition: all 0.2s ease;
              font-size: 1rem;
              text-align: left;
            "
            onmouseover="this.style.borderColor='${
              plan.color
            }'; this.style.transform='translateX(4px)'"
            onmouseout="this.style.borderColor='var(--border)'; this.style.transform='translateX(0)'"
          >
            <span style="font-size: 1.5rem;">${plan.icon}</span>
            <div style="flex: 1;">
              <div style="font-weight: 600; color: var(--text);">${
                plan.name
              }</div>
              <div style="font-size: 0.875rem; color: var(--text-secondary);">
                ${plan.id === "0" ? "2 minutos" : `${plan.days} días`}
              </div>
            </div>
            <div style="
              width: 8px;
              height: 8px;
              border-radius: 50%;
              background: ${plan.color};
            "></div>
          </button>
        `,
          )
          .join("")}
      </div>
      <button
        id="cancelBtn"
        style="
          margin-top: 1.5rem;
          width: 100%;
          padding: 0.75rem;
          border: 2px solid var(--border);
          border-radius: 8px;
          background: transparent;
          color: var(--text-secondary);
          cursor: pointer;
          font-size: 0.9rem;
          transition: all 0.2s ease;
        "
        onmouseover="this.style.borderColor='var(--text-secondary)'"
        onmouseout="this.style.borderColor='var(--border)'"
      >
        Cancelar
      </button>
    `;

    modal.appendChild(modalContent);
    document.body.appendChild(modal);

    // Event listeners para las opciones de plan
    modalContent.querySelectorAll(".plan-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        const planId = btn.getAttribute("data-plan");
        const selectedPlan = plans.find((p) => p.id === planId);
        modal.remove();
        resolve(selectedPlan);
      });
    });

    // Event listener para cancelar
    document.getElementById("cancelBtn").addEventListener("click", () => {
      modal.remove();
      resolve(null);
    });

    // Cerrar al hacer clic fuera del modal
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.remove();
        resolve(null);
      }
    });
  });
}

// Función para abrir el convertidor en un modal flotante
function openZoomConverter() {
  const modalHTML = `
    <div id="zoomConverterModal" style="
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0, 0, 0, 0.8); backdrop-filter: blur(5px);
      z-index: 20000; display: flex; align-items: center; justify-content: center;
      animation: fadeIn 0.3s ease;
    ">
      <div style="
        background: var(--bg-card); border: 1px solid var(--glass-border);
        border-radius: 24px; width: 95%; max-width: 900px; height: 80vh;
        position: relative; box-shadow: 0 20px 60px rgba(0,0,0,0.5);
        display: flex; flex-direction: column;
      ">
        <div style="padding: 1rem 1.5rem; border-bottom: 1px solid var(--glass-border); display: flex; justify-content: space-between; align-items: center;">
          <h3 style="margin: 0; font-size: 1.2rem;">🔄 Convertidor de Zoom</h3>
          <button onclick="document.getElementById('zoomConverterModal').remove()" style="
            background: rgba(255,255,255,0.1); border: none; color: white; 
            width: 32px; height: 32px; border-radius: 50%; cursor: pointer;
          ">✕</button>
        </div>
        
        <iframe src="convertidor_zoom.html" style="width: 100%; flex: 1; border: none; border-radius: 0 0 24px 24px;"></iframe>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML("beforeend", modalHTML);
}

function fixTableScrollbarStyles() {
  const style = document.createElement("style");
  style.innerHTML = `
    /* === 1. CONTENEDOR CON SCROLL VERTICAL === */
    .table-container {
        max-height: 500px;
        overflow-y: auto;
        overflow-x: auto;
        box-shadow: inset 0 -2px 10px rgba(0,0,0,0.2);
        border: 1px solid var(--glass-border);
        border-radius: 8px;
    }

    /* === 2. ESTILO DE BARRAS === */
    .table-container::-webkit-scrollbar { width: 8px; height: 8px; }
    .table-container::-webkit-scrollbar-thumb { background-color: #555 !important; border-radius: 4px; }
    .table-container::-webkit-scrollbar-track { background-color: rgba(0,0,0,0.1) !important; }

    /* === 3. COMPACTAR FILAS === */
    .table-container table th, 
    .table-container table td {
        padding: 0.5rem 0.5rem;
        font-size: 0.85rem;
        white-space: nowrap;
        vertical-align: middle; /* Alineación vertical centrada */
    }

    .user-table-photo { width: 30px; height: 30px; }

    /* === 4. BOTONES CIRCULARES === */
    .btn-circle {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 1rem;
        cursor: pointer;
        transition: all 0.2s ease;
        color: white;
        margin: 0 3px; /* Separación entre botones */
        position: relative;
    }

    .btn-circle:hover {
        transform: scale(1.15) rotate(5deg);
        z-index: 2;
    }

    /* Colores específicos para botones circulares */
    .btn-circle.btn-success { background: var(--primary); box-shadow: 0 3px 8px rgba(0, 227, 150, 0.3); }
    .btn-circle.btn-warning { background: #feb019; box-shadow: 0 3px 8px rgba(254, 176, 25, 0.3); }
    .btn-circle.btn-info { background: var(--secondary); box-shadow: 0 3px 8px rgba(0, 143, 251, 0.3); }
    .btn-circle.btn-danger { background: #ff4560; box-shadow: 0 3px 8px rgba(255, 69, 96, 0.3); }
    .btn-circle.btn-accent { background: var(--accent); box-shadow: 0 3px 8px rgba(119, 93, 208, 0.3); }
    .btn-circle.btn-secondary { background: #6c757d; box-shadow: 0 3px 8px rgba(108, 117, 125, 0.3); }
  `;
  document.head.appendChild(style);
}

// ========== GESTIÓN DE ROLES Y PERMISOS ESPECIALES ==========
// Esta función se encuentra en la sección GESTIÓN DE USUARIOS (OWNER)
// Se adjunta aquí para mayor claridad, ya que se modificó la lógica de 'ALUMNO'
// ... (la función changeUserRole ya está definida arriba y modificada) ...

function playZoomClip(classId) {
  const zoomClip = appState.liveClasses.find((c) => c.id === classId);
  if (!zoomClip || zoomClip.type !== "zoom") {
    alert("Clip no encontrado");
    return;
  }

  // TRUCO: Convertir enlace de compartir (/share/) a enlace de incrustación (/embed/)
  // Esto permite que el video se vea dentro de tu plataforma
  let embedUrl = zoomClip.zoomLink;
  if (embedUrl.includes("/share/")) {
    embedUrl = embedUrl.replace("/share/", "/embed/");
  }
  // Crear el modal flotante (Estilo consistente con el de MP4)
  const modal = document.createElement("div");
  modal.className = "modal-overlay"; // Usamos la misma clase para que closeVideoModal() funcione

  // Estilos inline para asegurar que sea flotante y centrado
  modal.style.cssText = `
    position: fixed; top: 0; left: 0; width: 100%; height: 100%;
    background: rgba(0, 0, 0, 0.9); z-index: 10000;
    display: flex; align-items: center; justify-content: center;
    backdrop-filter: blur(8px); animation: fadeIn 0.3s ease;
  `;

  modal.innerHTML = `
    <div class="modal-content" style="
        width: 90%; max-width: 1100px; background: var(--bg-card);
        border-radius: 20px; overflow: hidden; position: relative;
        box-shadow: 0 25px 60px rgba(0,0,0,0.5); border: 1px solid var(--glass-border);
    ">
      <button onclick="closeVideoModal()" style="
          position: absolute; top: 1.5rem; right: 1.5rem; z-index: 10;
          background: rgba(0,0,0,0.6); color: white; border: 1px solid rgba(255,255,255,0.2); 
          width: 44px; height: 44px; border-radius: 50%; cursor: pointer; 
          font-size: 1.8rem; display: flex; align-items: center; justify-content: center;
          transition: all 0.2s;
      " onmouseover="this.style.background='var(--primary)'; this.style.transform='rotate(90deg)'" 
        onmouseout="this.style.background='rgba(0,0,0,0.6)'; this.style.transform='rotate(0deg)'">×</button>

      <div style="position: relative; padding-bottom: 56.25%; height: 0; background: #000; overflow: hidden; border-radius: 12px;">
        <iframe src="${embedUrl}"
          frameborder="0" allowfullscreen
          allow="autoplay; fullscreen"
          style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; transform: scale(1.15);">
        </iframe>
      </div>

      <div style="padding: 1.5rem 2rem;">
        <div style="display:flex; justify-content: space-between; align-items:flex-start;">
            <div>
                <span style="background: #2d8cff; color: white; padding: 2px 8px; border-radius: 4px; font-size: 0.7rem; font-weight: bold; text-transform: uppercase;">ZOOM CLIP</span>
                <h2 style="margin: 0.5rem 0; color: var(--text-main); font-size: 1.5rem;">${
                  zoomClip.title
                }</h2>
            </div>
        </div>
        
        <p class="text-muted" style="font-size: 1rem; line-height: 1.5;">${
          zoomClip.description || "Sin descripción disponible."
        }</p>
        
        <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--glass-border); display: flex; gap: 1.5rem; font-size: 0.9rem; color: var(--text-muted);">
          <span>👨‍🏫 <strong>Profesor:</strong> ${zoomClip.teacherName}</span>
          <span>📅 <strong>Fecha:</strong> ${new Date(
            zoomClip.uploadDate,
          ).toLocaleDateString("es-AR")}</span>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}

async function handleUploadZoomClip(event) {
  event.preventDefault();

  const title = document.getElementById("zoomClipTitle").value.trim();
  const link = document.getElementById("zoomClipLink").value.trim();
  const embedCode = document.getElementById("zoomClipEmbed").value.trim();
  const description = document
    .getElementById("zoomClipDescription")
    .value.trim();

  if (!title || !link || !embedCode) {
    alert("Por favor completa todos los campos obligatorios");
    return;
  }

  // Validar que el link sea de Zoom
  if (!link.includes("zoom.us/clips/share/")) {
    alert("Por favor ingresa un enlace válido de Zoom clips");
    return;
  }

  const uploadBtn = document.getElementById("uploadZoomBtn");
  uploadBtn.disabled = true;
  uploadBtn.innerHTML = '<span class="icon">⏳</span> Agregando...';

  try {
    // Crear el objeto de clase en vivo tipo Zoom
    const newZoomClip = {
      id: Date.now(),
      type: "zoom", // Identificador de tipo Zoom
      title: title,
      description: description,
      zoomLink: link,
      embedCode: embedCode,
      teacherId: appState.currentUser.id,
      teacherName: appState.currentUser.name,
      uploadDate: new Date().toISOString(),
    };

    appState.liveClasses.push(newZoomClip);
    localStorage.setItem("liveClasses", JSON.stringify(appState.liveClasses));

    alert("Clip de Zoom agregado exitosamente");

    // Recargar vista
    setTimeout(() => {
      if (appState.currentUser.role === "OWNER") {
        navigateTo("ownerLiveClasses");
      } else {
        navigateTo("profesorLiveClasses");
      }
    }, 500);
  } catch (error) {
    console.error("Error:", error);
    alert("Error al agregar el clip: " + error.message);
    uploadBtn.disabled = false;
    uploadBtn.innerHTML = '<span class="icon">🎬</span> Agregar Clip de Zoom';
  }
}

function renderStudentLiveClasses() {
  const allLiveClasses = appState.liveClasses || [];

  return `
    ${getSidebar("student")}
    <div class="main-content">
      ${getHeaderBar("Clases en Vivo")}
      
      <div class="card">
        <h2>📺 Todas las Clases en Vivo (${allLiveClasses.length})</h2>
        
        ${
          allLiveClasses.length === 0
            ? `
            <p class="text-muted">No hay clases en vivo disponibles todavía.</p>
            `
            : `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem; margin-top: 1rem;">
              ${allLiveClasses
                .map((liveClass) => {
                  const myReaction = getUserReaction(liveClass.id);
                  const reactions = getClassReactionsSummary(liveClass.id);
                  const isZoomClip = liveClass.type === "zoom";

                  return `
                    <div class="live-class-card">
                      ${
                        isZoomClip
                          ? `
                        <div class="live-class-thumbnail" onclick="playZoomClip(${liveClass.id})" style="cursor: pointer; position: relative;">
                          ${liveClass.embedCode}
                          <div class="play-overlay">
                            <span style="font-size: 3rem;">▶️</span>
                          </div>
                        </div>
                      `
                          : `
                        <div class="live-class-thumbnail" onclick="playLiveClass(${liveClass.id})">
                          <img src="${liveClass.thumbnail}" alt="${liveClass.title}"
                            style="width: 100%; height: 200px; object-fit: cover; border-radius: 12px; cursor: pointer;">
                          <div class="play-overlay">
                            <span style="font-size: 3rem;">▶️</span>
                          </div>
                        </div>
                      `
                      }
                      <div style="padding: 1rem;">
                        ${
                          isZoomClip
                            ? '<span style="background: #2d8cff; color: white; padding: 0.25rem 0.75rem; border-radius: 6px; font-size: 0.75rem; font-weight: 600;">ZOOM CLIP</span>'
                            : ""
                        }
                        <h3 style="margin-bottom: 0.5rem; margin-top: ${
                          isZoomClip ? "0.5rem" : "0"
                        }; font-size: 1.1rem;">${liveClass.title}</h3>
                        <p class="text-muted" style="font-size: 0.9rem; margin-bottom: 0.75rem;">
                          ${liveClass.description || "Sin descripción"}
                        </p>
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; color: var(--text-muted);">
                          <span>📅 ${new Date(
                            liveClass.uploadDate,
                          ).toLocaleDateString("es-AR")}</span>
                          <span>👨‍🏫 ${liveClass.teacherName}</span>
                        </div>
                        
                        <!-- Botones de Reacción -->
                        <div class="reaction-buttons" style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--glass-border);">
                          <div style="display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap;">
                            ${["👍", "❤️", "🔥", "💪", "🎯", "📈"]
                              .map(
                                (emoji) => `
                                <button onclick="reactToLiveClass(${
                                  liveClass.id
                                }, '${emoji}')" 
                                  class="reaction-btn ${
                                    myReaction === emoji ? "active" : ""
                                  }"
                                  style="padding: 0.5rem 1rem; border: 1px solid var(--glass-border); background: ${
                                    myReaction === emoji
                                      ? "var(--primary)"
                                      : "var(--bg-input)"
                                  }; border-radius: 8px; cursor: pointer; font-size: 1.3rem; transition: all 0.3s;">
                                  ${emoji}
                                </button>
                              `,
                              )
                              .join("")}
                          </div>
                          
                          <div class="reactions-summary" style="margin-top: 1rem; text-align: center;">
                            ${
                              reactions.total === 0
                                ? `
                                <span class="text-muted" style="font-size: 0.85rem;">Sé el primero en reaccionar</span>
                                `
                                : `
                                <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
                                  ${Object.entries(reactions.byEmoji)
                                    .map(
                                      ([emoji, count]) => `
                                      <span style="font-size: 1.1rem;">${emoji} ${count}</span>
                                    `,
                                    )
                                    .join("")}
                                </div>
                                <div style="margin-top: 0.5rem; color: var(--text-muted); font-size: 0.85rem;">
                                  Total: ${reactions.total} reacciones
                                </div>
                                `
                            }
                          </div>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
            `
        }
      </div>
    </div>
  `;
}

window.addEventListener("load", () => {
  setTimeout(() => {
    if (appState.currentUser) {
      CommunityChat.init();
    }
  }, 1000); // Pequeño delay para asegurar que appState esté cargado
});

function injectCalendarStyles() {
  const style = document.createElement("style");
  style.innerHTML = `
    .calendar-container {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 1.5rem;
      margin-top: 1.5rem;
    }
    .calendar-day {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--glass-border);
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .day-header {
      background: rgba(255, 255, 255, 0.05);
      padding: 1rem;
      text-align: center;
      border-bottom: 1px solid var(--glass-border);
    }
    .day-header h3 {
      margin: 0;
      color: var(--primary);
      text-transform: uppercase;
      font-size: 1.1rem;
    }
    .day-events {
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
    }
    .event-card {
      padding: 0.8rem;
      border-radius: 8px;
      border-left: 4px solid;
      background: rgba(0,0,0,0.2);
      transition: transform 0.2s;
      position: relative;
    }
    .event-card:hover {
      transform: translateX(3px);
    }
    /* Tipos de eventos basados en tus clases */
    .event-card.vivo { border-color: #ff4560; background: rgba(255, 69, 96, 0.1); } /* Rojo vivo */
    .event-card.live { border-color: #008ffb; background: rgba(0, 143, 251, 0.1); } /* Azul */
    .event-card.trading { border-color: #00e396; background: rgba(0, 227, 150, 0.1); } /* Verde */

    .event-time {
      display: block;
      font-size: 0.75rem;
      color: var(--text-muted);
      margin-bottom: 0.25rem;
      font-family: monospace;
    }
    .event-title {
      display: block;
      font-weight: 600;
      font-size: 0.9rem;
      color: var(--text-main);
    }
    .delete-event-btn {
      position: absolute;
      top: 5px;
      right: 5px;
      background: none;
      border: none;
      color: #ff4560;
      cursor: pointer;
      opacity: 0.6;
    }
    .delete-event-btn:hover { opacity: 1; transform: scale(1.1); }
  `;
  document.head.appendChild(style);
}

function renderCalendarView(isEditable = false) {
  const days = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
  ];

  // Formulario solo para Owners
  const editForm = isEditable
    ? `
    <div class="card" style="max-width: 1000px; margin: 30 auto;"> 
      <h3>➕ Agregar Nuevo Evento</h3>
      <form onsubmit="handleAddCalendarEvent(event)">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem;">
          <div class="form-group">
            <label>Día</label>
            <select class="form-control" id="calDay" required>
              ${days.map((d) => `<option value="${d}">${d}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Horario ARG (ej: 11 AM)</label>
            <input type="text" class="form-control" id="calTimeAr" placeholder="11 AM" required>
          </div>
          <div class="form-group">
            <label>Horario PER (ej: 9 AM)</label>
            <input type="text" class="form-control" id="calTimePe" placeholder="9 AM" required>
          </div>
          <div class="form-group">
            <label>Tipo</label>
            <select class="form-control" id="calType">
              <option value="vivo">🔴 En Vivo (Rojo)</option>
              <option value="live">🔵 Clase (Azul)</option>
              <option value="trading">🟢 Trading (Verde)</option>
            </select>
          </div>
        </div>
        <div class="form-group">
            <label>Título del Evento</label>
            <input type="text" class="form-control" id="calTitle" placeholder="Ej: Operativa en Nueva York" required>
        </div>
        <button type="submit" class="btn btn-primary">Agregar al Calendario</button>
      </form>
    </div>
  `
    : "";

  // Generación de columnas por día
  const daysHtml = days
    .map((day) => {
      const dayEvents = appState.calendarEvents.filter((e) => e.day === day);

      return `
      <div class="calendar-day">
        <div class="day-header">
          <h3>${day}</h3>
        </div>
        <div class="day-events">
          ${dayEvents.length === 0 ? '<p class="text-muted" style="text-align:center; font-size:0.8rem;">Sin actividades</p>' : ""}
          ${dayEvents
            .map(
              (event) => `
            <div class="event-card ${event.type}">
              ${isEditable ? `<button class="delete-event-btn" onclick="deleteCalendarEvent(${event.id})">🗑️</button>` : ""}
              <span class="event-time">🇦🇷 ${event.timeAr} → 🇵🇪 ${event.timePe}</span>
              <span class="event-title">${event.title}</span>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    `;
    })
    .join("");

  const sidebarRole = isEditable ? "owner" : appState.activeRole || "student";

  return `
    ${getSidebar(sidebarRole)}
    <div class="main-content">
      ${getHeaderBar("Calendario Semanal")}
      
      ${editForm}

      <div class="section-header" style="margin-top: 1rem; text-align: center;">
        <p style="color: var(--text-muted);">
          ⏰ Todos los horarios están en GMT-3 (Argentina) y GMT-5 (Perú).
        </p>
      </div>

      <div class="calendar-container">
        ${daysHtml}
      </div>

      <div style="text-align: center; margin-top: 3rem; padding-bottom: 2rem;">
        <p style="color: var(--accent); font-size: 0.9rem; font-weight: 500;">
          ⚠️ IMPORTANTE: Los horarios pueden ser modificados según disponibilidad.
        </p>
      </div>
    </div>
  `;
}

function handleAddCalendarEvent(e) {
  e.preventDefault();
  const newEvent = {
    id: Date.now(),
    day: document.getElementById("calDay").value,
    timeAr: document.getElementById("calTimeAr").value,
    timePe: document.getElementById("calTimePe").value,
    type: document.getElementById("calType").value,
    title: document.getElementById("calTitle").value,
  };

  appState.calendarEvents.push(newEvent);
  saveToLocalStorage();
  showNotification("Evento agregado correctamente", "success");

  // Recargar vista
  navigateTo(appState.currentView);
}

function deleteCalendarEvent(id) {
  if (!confirm("¿Eliminar este evento del calendario?")) return;
  appState.calendarEvents = appState.calendarEvents.filter((e) => e.id !== id);
  saveToLocalStorage();
  // Recargar vista
  navigateTo(appState.currentView);
}

// ========== SISTEMA DE AUDITORÍA (LOGS) ==========
function logActivity(action, details = "", targetUserId = null) {
  // Si no hay usuario logueado (ej: intento de login fallido), usamos "Anónimo" o el target
  const actor = appState.currentUser
    ? appState.currentUser
    : { id: 0, name: "Sistema/Anónimo", role: "SYSTEM" };

  const newLog = {
    id: Date.now() + Math.random().toString(36).substr(2, 5),
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role, // Para filtrar si fue un Alumno, Profesor u Owner
    action: action, // Ej: "LOGIN", "TRADE_ADDED", "VIEW_CLASS"
    details: details, // Ej: "Vio la clase 4 del Módulo 1", "Ganó 50USD en BTC"
    targetUserId: targetUserId, // Opcional: si un admin modifica a un alumno
  };

  // Agregamos al principio del array (lo más nuevo primero)
  if (!appState.auditLogs) appState.auditLogs = [];
  appState.auditLogs.unshift(newLog);

  // LIMPIEZA AUTOMÁTICA: Para no saturar la memoria local, guardamos solo los últimos 2000 eventos
  if (appState.auditLogs.length > 2000) {
    appState.auditLogs = appState.auditLogs.slice(0, 2000);
  }

  localStorage.setItem("auditLogs", JSON.stringify(appState.auditLogs));
  // NUEVO: Si es una acción crítica, mandar a Discord
  if (
    action.includes("DELETE") ||
    action.includes("ERROR") ||
    action === "PLAN_MANUAL_CHANGE"
  ) {
    const webhookAudit = appState.webhooks.auditoriaCritica;
    if (webhookAudit) {
      fetch(webhookAudit, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `🚨 **ALERTA DE SEGURIDAD**\n**Actor:** ${appState.currentUser.name}\n**Acción:** ${action}\n**Detalle:** ${details}`,
        }),
      }).catch((e) => console.error("Error webhook audit", e));
    }
  }
}

// ========== VISTA AUDITOR (OWNER) ==========
function renderOwnerAuditor() {
  const logs = appState.auditLogs || [];

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("🕵️ Auditor General")}
      
      <div class="stats-grid">
         <div class="stat-card">
           <div class="stat-icon">👁️</div>
           <div class="stat-content">
             <div class="stat-label">Total Registros</div>
             <div class="stat-value">${logs.length}</div>
           </div>
         </div>
         <div class="stat-card">
           <div class="stat-icon">🤝</div>
           <div class="stat-content">
             <div class="stat-label">Actividad Partners</div>
             <div class="stat-value">${logs.filter((l) => l.actorRole === "PARTNER" || l.action.includes("PARTNER")).length}</div>
           </div>
         </div>
         <div class="stat-card">
           <div class="stat-icon">🎓</div>
           <div class="stat-content">
             <div class="stat-label">Actividad Alumnos</div>
             <div class="stat-value">${logs.filter((l) => l.actorRole === "ALUMNO").length}</div>
           </div>
         </div>
      </div>

      <div class="card">
        <div class="card-header" style="flex-direction: column; align-items: start; gap: 10px;">
          <h2>Registro de Movimientos</h2>
          
          <div style="display: flex; gap: 10px; width: 100%; flex-wrap: wrap;">
            <input type="text" id="auditSearch" class="form-control" placeholder="Buscar por nombre, email o detalle..." 
                   onkeyup="filterAuditLogs()" style="flex: 2;">
            
            <select id="auditFilterRole" class="form-control" onchange="filterAuditLogs()" style="flex: 1;">
              <option value="ALL">Todos los Roles</option>
              <option value="ALUMNO">Solo Alumnos</option>
              <option value="PARTNER">Partners</option>
              <option value="PROFESOR">Profesores</option>
              <option value="OWNER">Administradores</option>
            </select>

            <select id="auditFilterAction" class="form-control" onchange="filterAuditLogs()" style="flex: 1;">
              <option value="ALL">Todas las Acciones</option>
              <option value="LOGIN">Logins</option>
              <option value="TRADE">Trades</option>
              <option value="PARTNER">Actividad Partner</option>
              <option value="CLASS">Clases/Educación</option>
              <option value="NAVIGATION">Navegación</option>
            </select>
            
            <button class="btn btn-danger" onclick="clearAuditLogs()" style="flex: 0.5;">🗑️ Limpiar</button>
          </div>
        </div>

        <div class="table-container" style="max-height: 600px;">
          <table id="auditTable">
            <thead>
              <tr>
                <th>Fecha / Hora</th>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Acción</th>
                <th>Detalles</th>
              </tr>
            </thead>
            <tbody id="auditTableBody">
              ${renderAuditRows(logs)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderAuditRows(logs) {
  if (!logs || logs.length === 0)
    return '<tr><td colspan="5" class="text-center">No hay registros aún.</td></tr>';

  return logs
    .map((log) => {
      // Valores por defecto
      let badgeClass = "secondary";
      let customStyle = "";

      // ========== LÓGICA DE COLORES ==========

      // 1. SESIÓN (Login: Verde / Logout: Rojo suave u oscuro)
      if (log.action === "LOGIN") {
        badgeClass = "success";
      } else if (log.action === "LOGOUT") {
        // Rojo bordó para diferenciar del error
        badgeClass = "danger";
        customStyle =
          "background: rgba(255, 69, 96, 0.15); border: 1px solid #ff4560;";
      }

      // 2. TRADING (Amarillo/Dorado)
      else if (log.action.includes("TRADE")) {
        badgeClass = "warning";
      }

      // 3. EDUCACIÓN (Azul)
      else if (log.action.includes("CLASS") || log.action.includes("LIVE")) {
        badgeClass = "info";
      }

      // 4. PARTNERS (Morado / Accent)
      else if (log.action.includes("PARTNER")) {
        // Estilo personalizado morado
        customStyle =
          "background: rgba(119, 93, 208, 0.2); color: #775DD0; border: 1px solid #775DD0;";
      }

      // 5. NAVEGACIÓN (Gris muy discreto)
      else if (log.action === "NAVIGATION") {
        // Estilo minimalista para que no ensucie la vista visualmente
        customStyle =
          "background: rgba(255, 255, 255, 0.05); color: #888; border: 1px solid rgba(255,255,255,0.1);";
      }

      // 6. ACCIONES CRÍTICAS (Rojo fuerte)
      else if (log.action.includes("DELETE") || log.action.includes("ERROR")) {
        badgeClass = "danger";
      }

      // 7. SEGURIDAD / AUDITORÍA (Naranja)
      else if (log.action.includes("SECURITY") || log.action.includes("PLAN")) {
        customStyle =
          "background: rgba(254, 176, 25, 0.2); color: #feb019; border: 1px solid #feb019;";
      }

      // Formateo de fecha
      const date = new Date(log.timestamp);
      const formattedDate = `${date.toLocaleDateString("es-AR")} ${date.toLocaleTimeString("es-AR")}`;

      return `
      <tr>
        <td style="font-size: 0.8rem; white-space: nowrap;">${formattedDate}</td>
        <td>
            <strong>${log.actorName}</strong>
        </td>
        <td><span class="badge badge-secondary" style="font-size: 0.7rem;">${log.actorRole}</span></td>
        <td>
            <span class="badge badge-${badgeClass}" style="${customStyle}">
                ${log.action}
            </span>
        </td>
        <td style="font-size: 0.9rem; color: var(--text-muted);">${log.details}</td>
      </tr>
    `;
    })
    .join("");
}

function filterAuditLogs() {
  const query = document.getElementById("auditSearch").value.toLowerCase();
  const roleFilter = document.getElementById("auditFilterRole").value;
  const actionFilter = document.getElementById("auditFilterAction").value;

  const filtered = appState.auditLogs.filter((log) => {
    const matchesText =
      log.actorName.toLowerCase().includes(query) ||
      log.details.toLowerCase().includes(query) ||
      log.action.toLowerCase().includes(query);

    const matchesRole = roleFilter === "ALL" || log.actorRole === roleFilter;

    let matchesAction = true;
    if (actionFilter !== "ALL") {
      matchesAction = log.action.includes(actionFilter);
    }

    return matchesText && matchesRole && matchesAction;
  });

  document.getElementById("auditTableBody").innerHTML =
    renderAuditRows(filtered);
}

function clearAuditLogs() {
  if (
    confirm(
      "¿Estás seguro de borrar TODO el historial de auditoría? Esta acción no se puede deshacer.",
    )
  ) {
    appState.auditLogs = [];
    localStorage.setItem("auditLogs", JSON.stringify([]));
    renderCurrentView();
  }
}

// ========== VISTA INTEGRACIONES DISCORD (OWNER) ==========
function renderOwnerIntegrations() {
  const hooks = appState.webhooks;

  // Definimos los tipos con nombres amigables
  const hookTypes = [
    {
      key: "usuariosRegistrados",
      icon: "👤",
      label: "Nuevos Registros",
      desc: "Avisa cuando alguien crea cuenta gratis.",
    },
    {
      key: "alumnoActivado",
      icon: "💰",
      label: "Ventas / Alumnos",
      desc: "Avisa cuando se activa un plan (Venta).",
    },
    {
      key: "partnerReferido",
      icon: "🤝",
      label: "Ventas de Partners",
      desc: "Avisa cuando un referido compra.",
    },
    {
      key: "planVencido",
      icon: "⚠️",
      label: "Planes Vencidos",
      desc: "Avisa cuando un alumno pierde acceso.",
    },
    {
      key: "solicitudPartner",
      icon: "📩",
      label: "Solicitudes",
      desc: "Solicitudes de pago o partner.",
    },
    {
      key: "auditoriaCritica",
      icon: "🚨",
      label: "Auditoría (Seguridad)",
      desc: "Avisa eliminaciones de usuarios o cambios críticos.",
    },
  ];

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("👾 Integraciones Discord")}
      
      <div class="card">
        <h2>Configuración de Webhooks</h2>
        <p class="text-muted">Copia la URL del Webhook desde Discord (Editar Canal > Integraciones > Webhooks) y pégala aquí.</p>
        
        <div style="display: grid; gap: 1.5rem; margin-top: 2rem;">
          ${hookTypes
            .map(
              (type) => `
            <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); padding: 1.5rem; border-radius: 12px; display: flex; flex-direction: column; gap: 10px;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 1.5rem;">${type.icon}</span>
                <div>
                  <h3 style="margin: 0; font-size: 1rem;">${type.label}</h3>
                  <small>${type.desc}</small>
                </div>
              </div>
              
              <div style="display: flex; gap: 10px; margin-top: 0.5rem;">
                <input type="password" id="hook_${type.key}" class="form-control" 
                       value="${hooks[type.key] || ""}" 
                       placeholder="https://discord.com/api/webhooks/..."
                       onfocus="this.type='text'" onblur="this.type='password'">
                
                <button class="btn btn-primary" onclick="saveWebhook('${type.key}')" style="width: auto;">💾</button>
                <button class="btn btn-secondary" onclick="testWebhook('${type.key}')" style="width: auto;">🔔 Test</button>
              </div>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    </div>
  `;
}

// Función para guardar el webhook individualmente
function saveWebhook(key) {
  const url = document.getElementById(`hook_${key}`).value.trim();

  if (url && !url.startsWith("https://discord.com/api/webhooks/")) {
    showNotification("❌ URL inválida. Debe ser de Discord.", "error");
    return;
  }
  appState.webhooks[key] = url;
  localStorage.setItem("discordWebhooks", JSON.stringify(appState.webhooks));
  showNotification("✅ Webhook guardado correctamente", "success");
  logActivity("WEBHOOK_UPDATE", `Actualizó la URL del webhook: ${key}`);
}

// Función para probar el webhook
async function testWebhook(key) {
  const url = appState.webhooks[key];
  if (!url) {
    showNotification("Primero guarda una URL válida", "warning");
    return;
  }

  showNotification("Enviando prueba...", "info");

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `🔔 **Test de Integración Exitosa**\nEl canal **${key}** está conectado correctamente a AFULL TRADER.`,
      }),
    });

    if (response.ok) {
      showNotification("✅ Prueba enviada a Discord", "success");
    } else {
      throw new Error("Discord rechazó la solicitud");
    }
  } catch (error) {
    console.error(error);
    showNotification("❌ Error al enviar. Verifica la URL.", "error");
  }
}

function sharePartnerLink(link) {
  // 1. Copiar al portapapeles (usamos tu función existente)
  copyToClipboard(link);

  // 2. Acusarlo con el Auditor
  logActivity("PARTNER_SHARE", `Copió su enlace de referido: ${link}`);
}
