// ==========================================
// MÓDULO DE ALERTAS Y CORRECCIONES (alertcorreccion.js)
// ==========================================

// 1. INICIALIZACIÓN Y DATOS
function initAlertsSystem() {
  // Asegurarnos de que el array de alertas existe en el estado global
  if (!appState.tradingAlerts) {
    appState.tradingAlerts =
      JSON.parse(localStorage.getItem("tradingAlerts")) || [];
  }

  // Inyectar estilos específicos para este módulo
  injectAlertStyles();
}

// Guardado específico para este módulo
function saveAlertsData() {
  localStorage.setItem("tradingAlerts", JSON.stringify(appState.tradingAlerts));
  // También actualizamos el objeto global por si acaso
  saveToLocalStorage();
}

// 2. VISTA PRINCIPAL (DASHBOARD)
function renderAlertsDashboard() {
  // Inicializar si no existe
  initAlertsSystem();

  const userRole = getUserPrimaryRole(appState.currentUser);
  const canCreate = userRole === "owner" || userRole === "profesor";

  return `
    ${getSidebar(userRole)} <div class="main-content">
        ${getHeaderBar("📡 Canal de Alertas de Trading")}

        <div class="alerts-layout">
            
            ${canCreate ? renderCreateAlertForm() : ""}

            <div class="alerts-feed">
                <div class="section-title">
                    <h3>Últimas Señales</h3>
                    <div class="filter-badges">
                        <span class="badge" onclick="filterAlerts('ALL')">Todas</span>
                        <span class="badge badge-success" onclick="filterAlerts('ACTIVE')">Activas</span>
                        <span class="badge badge-warning" onclick="filterAlerts('PENDING')">Pendientes</span>
                    </div>
                </div>
                
                <div id="alertsContainer" class="alerts-grid">
                    ${renderAlertsList()}
                </div>
            </div>
        </div>
    </div>
    
    <div id="alertModalContainer"></div>
    `;
}

// 3. FORMULARIO DE CREACIÓN
function renderCreateAlertForm() {
  return `
    <div class="card create-alert-card">
        <h3>📢 Publicar Nueva Alerta</h3>
        <form onsubmit="handleCreateAlert(event)">
            <div class="form-group">
                <label>Link de TradingView (Foto/Gráfico)</label>
                <input type="url" id="alertTvLink" class="form-control" 
                       placeholder="Ej: https://www.tradingview.com/x/3njaeseb/" required>
                <small class="text-muted">Pega el enlace directo de la cámara de TradingView</small>
            </div>
            
            <div class="form-group">
                <label>Descripción / Análisis (Opcional)</label>
                <textarea id="alertDesc" class="form-control" rows="3" 
                          placeholder="Ej: Posible venta en zona de oferta, esperar confirmación en m5..."></textarea>
            </div>

            <div class="form-row">
                <div class="form-group">
                     <label>Par / Activo</label>
                     <input type="text" id="alertPair" class="form-control" placeholder="Ej: XAUUSD" required>
                </div>
                <div class="form-group">
                     <label>Tipo</label>
                     <select id="alertType" class="form-control">
                        <option value="COMPRA">Compra 🟢</option>
                        <option value="VENTA">Venta 🔴</option>
                        <option value="LIMIT">ORDEN LIMIT 🔵</option>
                     </select>
                </div>
            </div>

            <button type="submit" class="btn btn-primary btn-block">
                🚀 Publicar Alerta
            </button>
        </form>
    </div>
    `;
}

// 4. LÓGICA DE CREACIÓN
function handleCreateAlert(e) {
  e.preventDefault();

  const tvLink = document.getElementById("alertTvLink").value.trim();
  const cleanTvLink = processTvLink(tvLink); // Asegura que se vea la imagen

  const newAlert = {
    id: Date.now(),
    teacherId: appState.currentUser.id,
    teacherName: appState.currentUser.name,
    teacherPhoto: appState.currentUser.photo,
    tvLink: cleanTvLink,
    description: document.getElementById("alertDesc").value,
    pair: document.getElementById("alertPair").value.toUpperCase(),
    type: document.getElementById("alertType").value,
    status: "PENDING", // PENDING, ACTIVE, WON, LOST, BE, CLOSED
    statusHistory: [], // Para guardar "Achicamos SL", etc.
    createdAt: new Date().toISOString(),
    studentSubmissions: [], // Aquí se guardan las respuestas de alumnos
  };

  appState.tradingAlerts.unshift(newAlert);
  saveAlertsData();

  showNotification("✅ Alerta publicada exitosamente", "success");
  navigateTo("alertsDashboard"); // Recargar vista

  // Log de auditoría
  if (typeof logActivity === "function") {
    logActivity("ALERT_CREATE", `Publicó alerta en ${newAlert.pair}`);
  }
}

// 5. LISTADO DE ALERTAS
// 5. LISTADO DE ALERTAS (ACTUALIZADO CON BOTÓN ELIMINAR)
function renderAlertsList() {
  if (!appState.tradingAlerts || appState.tradingAlerts.length === 0) {
    return '<div class="empty-state">No hay alertas publicadas aún.</div>';
  }

  return appState.tradingAlerts
    .map((alert) => {
      // Verificamos permisos (usando getUserPrimaryRole si está disponible o chequeo manual)
      const userRole =
        typeof getUserPrimaryRole === "function"
          ? getUserPrimaryRole(appState.currentUser)
          : (appState.currentUser.role || "").toLowerCase();

      const canManage =
        userRole === "owner" ||
        userRole === "profesor" ||
        appState.currentUser.isProfesor;

      const statusClass = getStatusClass(alert.status);
      const statusLabel = getStatusLabel(alert.status);

      return `
        <div class="alert-card" onclick="openAlertModal(${alert.id})">
            <div class="alert-header">
                <div class="teacher-info">
                    <img src="${alert.teacherPhoto || getDefaultAvatar(alert.teacherName)}" class="avatar-small">
                    <div>
                        <strong>${alert.teacherName}</strong>
                        <span class="alert-time">${new Date(alert.createdAt).toLocaleString("es-AR")}</span>
                    </div>
                </div>
                
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span class="badge badge-${statusClass}">${statusLabel}</span>
                    ${
                      canManage
                        ? `<button class="btn-icon-delete" onclick="deleteAlert(event, ${alert.id})" title="Eliminar Alerta">
                            🗑️
                        </button>`
                        : ""
                    }
                </div>
            </div>

            <div class="alert-content">
                <div class="alert-pair-badge ${alert.type}">${alert.type} ${alert.pair}</div>
                <p class="alert-desc-preview">${alert.description || "Ver análisis completo..."}</p>
                
                <div class="alert-image-preview" style="background-image: url('${alert.tvLink}');"></div>
            </div>

            <div class="alert-footer">
                <span>💬 ${alert.studentSubmissions.length} operativas de alumnos</span>
                <button class="btn btn-sm btn-secondary">Ver Detalles</button>
            </div>
        </div>
        `;
    })
    .join("");
}

// 6. MODAL FLOTANTE (EL CORAZÓN DEL SISTEMA)
function openAlertModal(alertId) {
  const alert = appState.tradingAlerts.find((a) => a.id === alertId);
  if (!alert) return;

  const userRole = getUserPrimaryRole(appState.currentUser);
  const isTeacher = userRole === "owner" || userRole === "profesor";

  // Panel de control para el Owner/Profesor
  const teacherControls = isTeacher
    ? `
        <div class="teacher-controls-panel">
            <h4>⚙️ Gestionar Alerta</h4>
            <div class="status-buttons">
                <button onclick="updateAlertStatus(${alert.id}, 'ACTIVE')" class="btn-status btn-active">🚀 Entrada Tomada</button>
                <button onclick="updateAlertStatus(${alert.id}, 'WON')" class="btn-status btn-win">💰 TP Hit / Ganancia</button>
                <button onclick="updateAlertStatus(${alert.id}, 'LOST')" class="btn-status btn-loss">❌ SL Hit / Pérdida</button>
                <button onclick="updateAlertStatus(${alert.id}, 'BE')" class="btn-status btn-be">🛡️ Breakeven / Achicar SL</button>
                <button onclick="updateAlertStatus(${alert.id}, 'CLOSED')" class="btn-status btn-close">🚪 Cerrada Manual</button>
            </div>
        </div>
    `
    : "";

  // Formulario de envío para el Alumno
  // Verificamos si el alumno ya envió
  const mySubmission = alert.studentSubmissions.find(
    (s) => s.studentId === appState.currentUser.id,
  );

  let studentSection = "";

  if (!isTeacher) {
    if (mySubmission) {
      studentSection = `
                <div class="student-submission-view">
                    <div class="alert alert-success">✅ Ya enviaste tu operativa</div>
                    <p><strong>Tu análisis:</strong> ${mySubmission.description}</p>
                    <a href="${mySubmission.tvLink}" target="_blank" class="btn btn-sm btn-secondary">Ver tu gráfico</a>
                    ${
                      mySubmission.teacherFeedback
                        ? `
                        <div class="feedback-box">
                            <strong>👨‍🏫 Corrección del Profesor:</strong>
                            <p>${mySubmission.teacherFeedback}</p>
                            <div class="grade-badge">Nota: ${mySubmission.teacherGrade}</div>
                        </div>
                    `
                        : '<p class="text-muted">Esperando corrección...</p>'
                    }
                </div>
            `;
    } else {
      studentSection = `
                <div class="student-form-section">
                    <h4>📤 Sube tu Operativa</h4>
                    <p class="text-muted">¿Tomaste esta señal? Sube tu gráfico para recibir feedback.</p>
                    <form onsubmit="handleSubmitOperational(event, ${alert.id})">
                        <div class="form-group">
                            <label>Link de TradingView (Tu análisis)</label>
                            <input type="url" id="subTvLink" class="form-control" required placeholder="https://www.tradingview.com/x/...">
                        </div>
                        <div class="form-group">
                            <label>Descripción / Comentarios</label>
                            <textarea id="subDesc" class="form-control" rows="2" placeholder="Entré por confirmación en m1..."></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary">Enviar para Corrección</button>
                    </form>
                </div>
            `;
    }
  } else {
    // VISTA DE PROFESOR: LISTA DE ALUMNOS
    studentSection = `
            <div class="teacher-grading-section">
                <h4>🎓 Operativas de Alumnos (${alert.studentSubmissions.length})</h4>
                <div class="submissions-list">
                    ${renderSubmissionsList(alert)}
                </div>
            </div>
        `;
  }

  // Historial de cambios de estado
  const historyLog = alert.statusHistory
    .map(
      (h) =>
        `<li class="history-item">🕒 ${new Date(h.date).toLocaleTimeString("es-AR")} - <strong>${h.text}</strong></li>`,
    )
    .join("");

  const modalHTML = `
    <div class="modal-overlay" id="alertModal">
        <div class="modal-content large-modal">
            <button class="modal-close" onclick="closeAlertModal()">×</button>
            
            <div class="modal-grid">
                <div class="modal-left">
                    <div class="modal-header-row">
                        <h2>${alert.type} ${alert.pair}</h2>
                        <span class="badge badge-${getStatusClass(alert.status)}">${getStatusLabel(alert.status)}</span>
                    </div>
                    
                    <div class="tv-image-container">
                        <img src="${alert.tvLink}" alt="Análisis TradingView" onclick="window.open('${alert.tvLink}', '_blank')">
                        <small>Click en la imagen para ver en TradingView</small>
                    </div>

                    <div class="alert-description-box">
                        <strong>📝 Análisis del Profesor:</strong>
                        <p>${alert.description || "Sin descripción."}</p>
                    </div>

                    ${
                      alert.statusHistory.length > 0
                        ? `
                        <div class="status-history-box">
                            <strong>🔄 Actualizaciones del Trade:</strong>
                            <ul>${historyLog}</ul>
                        </div>
                    `
                        : ""
                    }
                </div>

                <div class="modal-right">
                    ${teacherControls}
                    <hr class="divider">
                    ${studentSection}
                </div>
            </div>
        </div>
    </div>
    `;

  document.getElementById("alertModalContainer").innerHTML = modalHTML;
}

// 7. FUNCIONES DE ACCIÓN (OWNER/PROFESOR)

function updateAlertStatus(alertId, newStatus) {
  const alert = appState.tradingAlerts.find((a) => a.id === alertId);
  if (!alert) return;

  const statusMap = {
    ACTIVE: "🚀 Trade Activado",
    WON: "✅ TP / Ganancia Tomada",
    LOST: "❌ SL / Pérdida",
    BE: "🛡️ SL a Breakeven / Reducido",
    CLOSED: "🚪 Cerrado Manualmente",
  };
  logActivity(
    "ALERT_UPDATE",
    `Cambió estado de alerta ${alert.pair} a ${newStatus} (ID: ${alertId})`,
  );
  alert.status = newStatus;
  alert.statusHistory.push({
    date: new Date().toISOString(),
    text: statusMap[newStatus],
    status: newStatus,
  });

  saveAlertsData();
  closeAlertModal();
  openAlertModal(alertId); // Recargar modal
  renderAlertsDashboard(); // Recargar fondo

  showNotification(`Estado actualizado: ${statusMap[newStatus]}`, "success");
}

function deleteAlert(event, alertId) {
  // IMPORTANTE: Detenemos la propagación para que no se abra el modal al hacer click
  if (event) event.stopPropagation();

  // Confirmación de seguridad
  if (
    !confirm(
      "¿Estás seguro de que deseas eliminar esta alerta permanentemente?",
    )
  ) {
    return;
  }

  // Eliminamos la alerta del array
  appState.tradingAlerts = appState.tradingAlerts.filter(
    (a) => a.id !== alertId,
  );

  // Guardamos y recargamos
  saveAlertsData();
  renderAlertsDashboard();

  showNotification("🗑️ Alerta eliminada correctamente", "success");

  // Log de auditoría si existe
  if (typeof logActivity === "function") {
    logActivity("ALERT_DELETE", `Eliminó la alerta ID ${alertId}`);
  }
}

function renderSubmissionsList(alert) {
  if (alert.studentSubmissions.length === 0)
    return '<p class="text-muted">Nadie ha subido operativas aún.</p>';

  return alert.studentSubmissions
    .map(
      (sub, index) => `
        <div class="submission-card ${sub.teacherFeedback ? "graded" : ""}">
            <div class="sub-header">
                <strong>${sub.studentName}</strong>
                <span class="sub-date">${new Date(sub.submittedAt).toLocaleDateString()}</span>
            </div>
            <p class="sub-desc">"${sub.description}"</p>
            <a href="${sub.tvLink}" target="_blank" class="link-view">Ver Gráfico Alumno</a>
            
            <div class="grading-area">
                ${
                  sub.teacherFeedback
                    ? `
                    <div class="feedback-display">
                        <span>Nota: <strong>${sub.teacherGrade}</strong></span>
                        <p>${sub.teacherFeedback}</p>
                    </div>
                `
                    : `
                    <button class="btn btn-sm btn-primary" onclick="toggleGradeForm(${alert.id}, ${index})">Corregir</button>
                    <div id="grade-form-${alert.id}-${index}" class="grade-form" style="display:none;">
                        <input type="text" id="grade-${index}" placeholder="Nota (Ej: 10/10, Excelente)" class="form-control-sm">
                        <textarea id="feedback-${index}" placeholder="Feedback para el alumno..." class="form-control-sm"></textarea>
                        <button onclick="submitGrade(${alert.id}, ${index})" class="btn btn-sm btn-success">Enviar Corrección</button>
                    </div>
                `
                }
            </div>
        </div>
    `,
    )
    .join("");
}

function toggleGradeForm(alertId, index) {
  const form = document.getElementById(`grade-form-${alertId}-${index}`);
  form.style.display = form.style.display === "none" ? "block" : "none";
}

function submitGrade(alertId, subIndex) {
  const alert = appState.tradingAlerts.find((a) => a.id === alertId);
  const grade = document.getElementById(`grade-${subIndex}`).value;
  const feedback = document.getElementById(`feedback-${subIndex}`).value;

  if (!grade || !feedback) {
    alert("Por favor completa nota y feedback");
    return;
  }
  logActivity(
    "ALERT_GRADE",
    `Calificó operativa de ${alert.studentSubmissions[subIndex].studentName} con nota: ${grade}`,
  );
  alert.studentSubmissions[subIndex].teacherFeedback = feedback;
  alert.studentSubmissions[subIndex].teacherGrade = grade;
  alert.studentSubmissions[subIndex].gradedAt = new Date().toISOString();

  saveAlertsData();
  openAlertModal(alertId); // Recargar para ver cambios
  showNotification("✅ Corrección enviada al alumno", "success");
}

// 8. FUNCIONES DE ACCIÓN (ALUMNO)

function handleSubmitOperational(e, alertId) {
  e.preventDefault();
  const alert = appState.tradingAlerts.find((a) => a.id === alertId);

  const tvLink = document.getElementById("subTvLink").value;
  const description = document.getElementById("subDesc").value;

  const submission = {
    studentId: appState.currentUser.id,
    studentName: appState.currentUser.name,
    tvLink: processTvLink(tvLink),
    description: description,
    submittedAt: new Date().toISOString(),
    teacherFeedback: null,
    teacherGrade: null,
  };

  alert.studentSubmissions.push(submission);
  saveAlertsData();

  closeAlertModal();
  openAlertModal(alertId); // Recargar modal
  showNotification("🚀 Operativa enviada correctamente", "success");
}

// 9. UTILIDADES Y ESTILOS
function closeAlertModal() {
  document.getElementById("alertModalContainer").innerHTML = "";
}

function processTvLink(link) {
  // Si el link es tipo https://www.tradingview.com/x/codigo/
  // TradingView permite acceder a la imagen directa añadiendo .png si no lo tiene,
  // pero el navegador suele manejar bien el link directo si es formato imagen.
  // Para asegurar visualización, intentamos detectar el formato corto.

  // Simplemente devolvemos el link, el tag <img> suele resolverlo, o el usuario pega link de imagen directo.
  return link;
}

function getStatusClass(status) {
  switch (status) {
    case "ACTIVE":
      return "success"; // Verde
    case "PENDING":
      return "warning"; // Amarillo
    case "WON":
      return "info"; // Azul
    case "LOST":
      return "danger"; // Rojo
    case "BE":
      return "secondary"; // Gris
    case "CLOSED":
      return "dark"; // Oscuro
    default:
      return "primary";
  }
}

function getStatusLabel(status) {
  switch (status) {
    case "ACTIVE":
      return "ACTIVA";
    case "PENDING":
      return "PENDIENTE";
    case "WON":
      return "GANADA";
    case "LOST":
      return "PERDIDA";
    case "BE":
      return "BREAKEVEN";
    case "CLOSED":
      return "CERRADA";
    default:
      return status;
  }
}

function injectAlertStyles() {
  // Solo inyectar si no existe
  if (document.getElementById("alerts-styles")) return;

  const style = document.createElement("style");
  style.id = "alerts-styles";
  style.innerHTML = `
        /* ... Estilos anteriores ... */
        .alerts-layout { max-width: 1200px; margin: 0 auto; }
        .alerts-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem; margin-top: 1.5rem; }
        
        .alert-card {
            background: var(--bg-card); border: 1px solid var(--glass-border);
            border-radius: 12px; overflow: hidden; cursor: pointer;
            transition: transform 0.2s, box-shadow 0.2s;
        }
        .alert-card:hover { transform: translateY(-5px); box-shadow: 0 10px 20px rgba(0,0,0,0.3); border-color: var(--primary); }
        
        .alert-header { padding: 1rem; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.05); }
        .teacher-info { display: flex; align-items: center; gap: 0.8rem; }
        .avatar-small { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; }
        .alert-time { font-size: 0.7rem; color: var(--text-muted); display: block; }
        
        .alert-content { padding: 1rem; }
        .alert-pair-badge { 
            display: inline-block; padding: 4px 8px; border-radius: 4px; 
            font-weight: bold; font-size: 0.8rem; margin-bottom: 0.5rem;
        }
        .alert-pair-badge.COMPRA { background: rgba(0, 227, 150, 0.2); color: #00E396; }
        .alert-pair-badge.VENTA { background: rgba(255, 69, 96, 0.2); color: #ff4560; }
        .alert-pair-badge.LIMIT { background: rgba(0, 143, 251, 0.2); color: #008FFB; }
        
        .alert-desc-preview { font-size: 0.9rem; color: var(--text-muted); margin-bottom: 1rem; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        
        .alert-image-preview {
            width: 100%; height: 180px; background-size: cover; background-position: center;
            border-radius: 8px; background-color: #000;
        }
        
        .alert-footer { padding: 0.8rem 1rem; background: rgba(0,0,0,0.2); display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: var(--text-muted); }

        /* MODAL ESTRUCTURA */
        .modal-overlay {
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0, 0, 0, 0.85); backdrop-filter: blur(5px);
            z-index: 10000; display: flex; align-items: center; justify-content: center;
            animation: fadeIn 0.3s ease;
        }

        .large-modal { 
            width: 95%; max-width: 1200px; height: 90vh; 
            background: var(--bg-card); border: 1px solid var(--glass-border);
            border-radius: 16px; position: relative;
            display: flex; flex-direction: column; padding: 0; overflow: hidden;
            box-shadow: 0 25px 50px rgba(0,0,0,0.5);
        }

        /* --- AQUÍ ESTÁ EL ESTILO DEL BOTÓN DE CERRAR QUE FALTABA --- */
        .modal-close {
            position: absolute;
            top: 15px;
            right: 15px;
            background: rgba(0, 0, 0, 0.5);
            border: 1px solid rgba(255, 255, 255, 0.2);
            color: white;
            width: 40px;
            height: 40px;
            border-radius: 50%;
            font-size: 1.5rem;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
            z-index: 100;
        }
        .modal-close:hover {
            background: #ff4560; /* Rojo al pasar el mouse */
            border-color: #ff4560;
            transform: rotate(90deg); /* Efecto de giro */
        }
        /* --------------------------------------------------------- */

        .modal-grid { display: flex; height: 100%; overflow: hidden; }
        .modal-left { flex: 2; padding: 2rem; overflow-y: auto; border-right: 1px solid var(--glass-border); }
        .modal-right { flex: 1; padding: 2rem; overflow-y: auto; background: rgba(0,0,0,0.1); display: flex; flex-direction: column; gap: 1.5rem; }
        
        .tv-image-container img { width: 100%; border-radius: 8px; border: 1px solid var(--glass-border); cursor: zoom-in; }
        .status-buttons { display: grid; grid-template-columns: 1fr; gap: 0.5rem; }
        .btn-status { padding: 10px; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; text-align: left; transition: all 0.2s; }
        .btn-active { background: rgba(0, 227, 150, 0.2); color: #00E396; }
        .btn-win { background: rgba(0, 143, 251, 0.2); color: #008FFB; }
        .btn-loss { background: rgba(255, 69, 96, 0.2); color: #ff4560; }
        .btn-be { background: rgba(254, 176, 25, 0.2); color: #FEB019; }
        .btn-close { background: rgba(100,100,100, 0.2); color: #ccc; }
        .btn-status:hover { filter: brightness(1.2); transform: translateX(5px); }
        
        @media (max-width: 768px) {
            .modal-grid { flex-direction: column; }
            .modal-left { height: 50%; border-right: none; border-bottom: 1px solid var(--glass-border); }
            .modal-right { height: 50%; }
            .modal-close { top: 10px; right: 10px; width: 35px; height: 35px; font-size: 1.2rem; }
        }
        
        .submission-card { background: rgba(255,255,255,0.05); padding: 1rem; border-radius: 8px; margin-bottom: 1rem; }
        .submission-card.graded { border-left: 3px solid var(--success); }
        .form-control-sm { width: 100%; padding: 5px; margin-bottom: 5px; background: rgba(0,0,0,0.2); border: 1px solid var(--glass-border); color: white; }
    `;
  document.head.appendChild(style);
}

// 10. FUNCIÓN DE FILTRADO
function filterAlerts(status) {
  const cards = document.querySelectorAll(".alert-card");
  // Esta es una implementación visual simple.
  // Para producción, idealmente refiltrar appState.tradingAlerts y llamar a renderAlertsList()

  // Re-renderizamos para asegurar consistencia
  if (status === "ALL") {
    document.getElementById("alertsContainer").innerHTML = renderAlertsList();
  } else {
    const filtered = appState.tradingAlerts.filter((a) => {
      if (status === "ACTIVE")
        return a.status === "ACTIVE" || a.status === "WON" || a.status === "BE";
      if (status === "PENDING") return a.status === "PENDING";
      return true;
    });

    if (filtered.length === 0) {
      document.getElementById("alertsContainer").innerHTML =
        '<p class="text-muted">No hay alertas en esta categoría.</p>';
    } else {
      // Renderizamos manualmente el subconjunto
      const html = filtered
        .map((alert) => {
          const statusClass = getStatusClass(alert.status);
          const statusLabel = getStatusLabel(alert.status);
          return `
                 <div class="alert-card" onclick="openAlertModal(${alert.id})">
                    <div class="alert-header">
                        <div class="teacher-info">
                            <img src="${alert.teacherPhoto || getDefaultAvatar(alert.teacherName)}" class="avatar-small">
                            <div>
                                <strong>${alert.teacherName}</strong>
                                <span class="alert-time">${new Date(alert.createdAt).toLocaleString("es-AR")}</span>
                            </div>
                        </div>
                        <span class="badge badge-${statusClass}">${statusLabel}</span>
                    </div>
                    <div class="alert-content">
                        <div class="alert-pair-badge ${alert.type}">${alert.type} ${alert.pair}</div>
                        <p class="alert-desc-preview">${alert.description || "Ver análisis..."}</p>
                        <div class="alert-image-preview" style="background-image: url('${alert.tvLink}');"></div>
                    </div>
                 </div>`;
        })
        .join("");
      document.getElementById("alertsContainer").innerHTML = html;
    }
  }
}
