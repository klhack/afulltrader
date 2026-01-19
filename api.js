/**
 * AFULL TRADER - API Client
 * Centraliza todas las llamadas a los endpoints PHP
 * Reemplaza localStorage con llamadas a la base de datos
 */

const API = {
  // Configuración base - CAMBIAR POR TU DOMINIO
  BASE_URL: 'https://afulltrader.com/api',
  
  // Headers por defecto
  headers: {
    'Content-Type': 'application/json',
  },

  // ========== MÉTODOS GENERALES ==========
  
  async request(endpoint, options = {}) {
    const url = `${this.BASE_URL}/${endpoint}`;
    const config = {
      headers: this.headers,
      ...options,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      
      if (!response.ok || data.success === false) {
        throw new Error(data.error || 'Error en la petición');
      }
      
      return data.data;
    } catch (error) {
      console.error(`[API] Error en ${endpoint}:`, error);
      throw error;
    }
  },

  async get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  },

  async post(endpoint, body) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  async put(endpoint, body) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },

  async delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  },

  // ========== USUARIOS ==========
  
  usuarios: {
    async login(email, password) {
      return API.post('usuarios.php?action=login', { email, password });
    },

    async register(userData) {
      return API.post('usuarios.php?action=register', userData);
    },

    async logout() {
      return API.post('usuarios.php?action=logout', {});
    },

    async list() {
      return API.get('usuarios.php?action=list');
    },

    async get(id) {
      return API.get(`usuarios.php?action=get&id=${id}`);
    },

    async getStudents() {
      return API.get('usuarios.php?action=students');
    },

    async getPartners() {
      return API.get('usuarios.php?action=partners');
    },

    async update(userData) {
      return API.put('usuarios.php', userData);
    },

    async delete(id) {
      return API.delete(`usuarios.php?id=${id}`);
    },

    async activateStudent(data) {
      return API.post('usuarios.php?action=activate-student', data);
    },

    async checkSession() {
      return API.get('usuarios.php?action=check-session');
    },
  },

  // ========== VENTAS Y COMISIONES ==========
  
  ventas: {
    async list() {
      return API.get('ventas.php?action=list');
    },

    async register(ventaData) {
      return API.post('ventas.php?action=register', ventaData);
    },

    async getByPartner(partnerId) {
      return API.get(`ventas.php?action=by-partner&partner_id=${partnerId}`);
    },

    async deactivate(id) {
      return API.put('ventas.php?action=deactivate', { id });
    },

    async getStats() {
      return API.get('ventas.php?action=stats');
    },
  },

  comisiones: {
    async list(userId = null) {
      const url = userId 
        ? `ventas.php?action=comisiones&user_id=${userId}`
        : 'ventas.php?action=comisiones';
      return API.get(url);
    },

    async markPaid(id) {
      return API.put('ventas.php?action=mark-paid', { id });
    },
  },

  // ========== RETIROS ==========
  
  retiros: {
    async list() {
      return API.get('retiros.php?action=list');
    },

    async getByUser(userId) {
      return API.get(`retiros.php?action=by-user&user_id=${userId}`);
    },

    async getPending() {
      return API.get('retiros.php?action=pending');
    },

    async getBalance(userId) {
      return API.get(`retiros.php?action=balance&user_id=${userId}`);
    },

    async request(data) {
      return API.post('retiros.php', data);
    },

    async approve(id) {
      return API.put('retiros.php?action=approve', { id });
    },

    async reject(id, reason) {
      return API.put('retiros.php?action=reject', { id, reason });
    },
  },

  // ========== ALERTAS DE TRADING ==========
  
  alertas: {
    async list() {
      return API.get('alertas.php');
    },

    async getActive() {
      return API.get('alertas.php?action=active');
    },

    async getHistory(limit = 50) {
      return API.get(`alertas.php?action=history&limit=${limit}`);
    },

    async getStats() {
      return API.get('alertas.php?action=stats');
    },

    async create(alertData) {
      return API.post('alertas.php', alertData);
    },

    async updateStatus(id, status) {
      return API.put('alertas.php?action=update-status', { id, status });
    },

    async close(id, status, resultPips = null) {
      return API.put('alertas.php?action=close', { id, status, result_pips: resultPips });
    },

    async update(alertData) {
      return API.put('alertas.php', alertData);
    },

    async delete(id) {
      return API.delete(`alertas.php?id=${id}`);
    },
  },

  // ========== NOTAS ==========
  
  notas: {
    async list(userId) {
      return API.get(`notas.php?user_id=${userId}`);
    },

    async create(noteData) {
      return API.post('notas.php', noteData);
    },

    async update(noteData) {
      return API.put('notas.php', noteData);
    },

    async delete(id) {
      return API.delete(`notas.php?id=${id}`);
    },
  },

  // ========== CLASES EN VIVO ==========
  
  clases: {
    async list() {
      return API.get('clases.php');
    },

    async create(classData) {
      return API.post('clases.php', classData);
    },

    async update(classData) {
      return API.put('clases.php', classData);
    },

    async delete(id) {
      return API.delete(`clases.php?id=${id}`);
    },

    async incrementViews(id) {
      return API.put('clases.php', { id, increment_views: true });
    },

    async getReactions(classId = null) {
      const url = classId 
        ? `clases.php?action=reactions&class_id=${classId}`
        : 'clases.php?action=reactions';
      return API.get(url);
    },

    async addReaction(data) {
      return API.post('clases.php?action=reaction', data);
    },
  },

  // ========== CALENDARIO ==========
  
  calendario: {
    async list() {
      return API.get('calendario.php');
    },

    async create(eventData) {
      return API.post('calendario.php', eventData);
    },

    async update(eventData) {
      return API.put('calendario.php', eventData);
    },

    async delete(id) {
      return API.delete(`calendario.php?id=${id}`);
    },
  },

  // ========== AUDITORÍA ==========
  
  audit: {
    async getLogs(limit = 100, filters = {}) {
      let url = `audit.php?action=logs&limit=${limit}`;
      if (filters.userId) url += `&user_id=${filters.userId}`;
      if (filters.action) url += `&action_filter=${filters.action}`;
      return API.get(url);
    },

    async log(logData) {
      return API.post('audit.php?action=log', logData);
    },

    async clearLogs() {
      return API.delete('audit.php?action=clear-logs');
    },

    async getWebhooks() {
      return API.get('audit.php?action=webhooks');
    },

    async saveWebhook(key, url) {
      return API.post('audit.php?action=webhook', { key, url });
    },

    async sendWebhook(key, content, embeds = null) {
      const data = { key, content };
      if (embeds) data.embeds = embeds;
      return API.post('audit.php?action=send-webhook', data);
    },
  },

  // ========== CONFIGURACIONES ==========
  
  settings: {
    async get(userId) {
      return API.get(`settings.php?user_id=${userId}`);
    },

    async save(settingsData) {
      return API.post('settings.php', settingsData);
    },
  },

  // ========== DATOS COMPLETOS ==========
  
  data: {
    async loadAll(userId = null) {
      const url = userId ? `data.php?user_id=${userId}` : 'data.php';
      return API.get(url);
    },

    async sync(data) {
      return API.post('data.php', data);
    },
  },
};

// ========== FUNCIONES HELPER GLOBALES ==========

/**
 * Cargar todos los datos desde la base de datos
 */
async function loadFromDatabase() {
  try {
    const userId = window.appState.currentUser?.id || null;
    const data = await API.data.loadAll(userId);
    
    // Actualizar appState con los datos de la base de datos
    if (data.users) window.appState.users = data.users;
    if (data.students) window.appState.students = data.students;
    if (data.calendarEvents) window.appState.calendarEvents = data.calendarEvents;
    if (data.liveClasses) window.appState.liveClasses = data.liveClasses;
    if (data.liveClassReactions) window.appState.liveClassReactions = data.liveClassReactions;
    if (data.ventas) window.appState.ventas = data.ventas;
    if (data.comisiones) window.appState.comisiones = data.comisiones;
    if (data.auditLogs) window.appState.auditLogs = data.auditLogs;
    if (data.webhooks) window.appState.webhooks = data.webhooks;
    if (data.tradingAlerts) window.appState.tradingAlerts = data.tradingAlerts;
    if (data.withdrawals) window.appState.withdrawals = data.withdrawals;
    if (data.notes) window.appState.notes = data.notes;
    
    console.log('[API] Datos cargados desde la base de datos');
    return data;
  } catch (error) {
    console.error('[API] Error al cargar datos, usando localStorage como fallback:', error);
    // Fallback a localStorage si falla la conexión
    window.loadFromLocalStorage();
    return null;
  }
}

/**
 * Guardar datos a la base de datos (reemplaza saveToLocalStorage)
 */
async function saveToDatabase() {
  try {
    await API.data.sync(window.appState);
    console.log('[API] Datos sincronizados con la base de datos');
  } catch (error) {
    console.error('[API] Error al sincronizar, guardando en localStorage:', error);
    // Fallback a localStorage si falla la conexión
    localStorage.setItem("afullTraderData", JSON.stringify(window.appState));
  }
}

/**
 * Migrar datos de localStorage a la base de datos
 * Ejecutar una sola vez para usuarios existentes
 */
async function migrateToDatabase() {
  const localData = localStorage.getItem("afullTraderData");
  if (!localData) {
    console.log('[API] No hay datos en localStorage para migrar');
    return;
  }

  try {
    const data = JSON.parse(localData);
    await API.data.sync(data);
    console.log('[API] Datos migrados exitosamente a la base de datos');
    
    // Opcional: limpiar localStorage después de migrar
    // localStorage.removeItem("afullTraderData");
    
    return true;
  } catch (error) {
    console.error('[API] Error al migrar datos:', error);
    return false;
  }
}

/**
 * Log de actividad con base de datos
 */
async function logActivityDB(action, details) {
  if (!window.appState.currentUser) return;
  
  try {
    await API.audit.log({
      user_id: window.appState.currentUser.id,
      user_name: window.appState.currentUser.name,
      user_role: window.appState.activeRole || window.appState.currentUser.role,
      action: action,
      details: details
    });
  } catch (error) {
    console.error('[API] Error al registrar actividad:', error);
  }
}

// Exponer globalmente para compatibilidad
window.API = API;
window.loadFromDatabase = loadFromDatabase;
window.saveToDatabase = saveToDatabase;
window.migrateToDatabase = migrateToDatabase;
window.logActivityDB = logActivityDB;

// Declare appState and loadFromLocalStorage globally
window.appState = window.appState || {};
window.loadFromLocalStorage = window.loadFromLocalStorage || function() {
  const localData = localStorage.getItem("afullTraderData");
  if (localData) {
    window.appState = JSON.parse(localData);
    console.log('[API] Datos cargados desde localStorage');
  } else {
    console.log('[API] No hay datos en localStorage');
  }
};
