/**
 * chatbot.js
 * Sistema de notificaciones automatizadas de WhatsApp para AFULL TRADER
 * Integración con Twilio API
 */

const WHATSAPP_CONFIG = {
  // URL de tu backend para procesar el envío (usamos la misma que tienes en platform.js)
  API_URL: CONFIG.HOSTINGER_API,
  // Intervalo de chequeo del calendario (cada 60 segundos)
  CHECK_INTERVAL: 60000,
  // ID de Cliente Twilio (Referencia para el backend)
  CLIENT_ID: "OQf59708599645fb10a9462976ec0ccbc3",
};

const ChatBot = {
  init: function () {
    console.log("🤖 ChatBot de WhatsApp Inicializado");
    this.startScheduler();
  },

  // ========== 1. PROGRAMADOR AUTOMÁTICO (CALENDARIO) ==========
  startScheduler: function () {
    // Ejecutar chequeo cada minuto
    setInterval(() => {
      this.checkCalendarAndNotify();
    }, WHATSAPP_CONFIG.CHECK_INTERVAL);
  },

  checkCalendarAndNotify: function () {
    const now = new Date();
    const days = [
      "Domingo",
      "Lunes",
      "Martes",
      "Miércoles",
      "Jueves",
      "Viernes",
      "Sábado",
    ];
    const currentDay = days[now.getDay()];

    // Obtener hora actual en formato 12h (ej: "11 AM", "3 PM") para coincidir con tu calendario
    let hours = now.getHours();
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12; // la hora '0' es '12'
    const currentTimeString = `${hours} ${ampm}`;

    // Buscar eventos que coincidan AHORA MISMO
    const eventsNow = appState.calendarEvents.filter(
      (event) => event.day === currentDay && event.timeAr === currentTimeString, // Usamos hora Argentina como base
    );

    if (eventsNow.length > 0) {
      eventsNow.forEach((event) => {
        // Verificar si ya se envió hoy para no repetir (usando localStorage temporal)
        const eventKey = `sent_${event.id}_${now.getDate()}_${now.getMonth()}`;
        if (!localStorage.getItem(eventKey)) {
          const message = `🔔 *RECORDATORIO AFULL TRADER*\n\nHola! Te recordamos que comienza: *${event.title}*.\n📅 ${event.day}\n⏰ ${event.timeAr} (ARG) / ${event.timePe} (PER)\n\n¡Te esperamos en la plataforma!`;

          this.broadcastMessage(message, "AUTOMATIC_SCHEDULER");

          // Marcar como enviado por hoy
          localStorage.setItem(eventKey, "true");
        }
      });
    }
  },

  // ========== 2. ENVÍO MASIVO (BROADCAST) ==========

  /**
   * Envía un mensaje a todos los usuarios con teléfono registrado
   * @param {string} message - El texto del mensaje
   * @param {string} source - Origen del envío (Manual u Automático)
   */
  broadcastMessage: async function (message, source = "MANUAL") {
    // Filtrar usuarios que tienen teléfono
    const recipients = appState.users.filter(
      (u) => u.phone && u.phone.length > 5,
    );

    if (recipients.length === 0) {
      if (typeof showNotification === "function")
        showNotification("No hay usuarios con teléfono registrado", "warning");
      return;
    }

    console.log(`📤 Enviando Broadcast a ${recipients.length} usuarios...`);

    if (typeof logActivity === "function") {
      logActivity(
        "WHATSAPP_BROADCAST",
        `Iniciando envío masivo (${source}). Destinatarios: ${recipients.length}`,
      );
    }

    // Enviar al Backend (PHP) para procesar con Twilio
    // Se hace por lotes o uno por uno dependiendo de tu backend, aquí enviamos la lista
    try {
      const formData = new FormData();
      formData.append("action", "send_whatsapp_broadcast");
      formData.append("message", message);
      // Enviamos solo los números para ahorrar datos
      const phones = recipients.map((u) => ({ phone: u.phone, name: u.name }));
      formData.append("recipients", JSON.stringify(phones));
      formData.append("client_id", WHATSAPP_CONFIG.CLIENT_ID);

      const response = await fetch(WHATSAPP_CONFIG.API_URL, {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (result.success || response.ok) {
        if (typeof showNotification === "function")
          showNotification(
            `✅ Mensaje enviado a ${recipients.length} usuarios`,
            "success",
          );
      } else {
        console.error("Error Twilio:", result);
        // Si falla el backend, mostramos alerta (simulación para pruebas locales)
        alert(
          "Nota: Para que el envío funcione, el archivo api.php en Hostinger debe tener configuradas las credenciales de Twilio. El frontend ha procesado la solicitud correctamente.",
        );
      }
    } catch (error) {
      console.error("Error de conexión:", error);
      // Fallback visual para pruebas sin backend activo
      if (typeof showNotification === "function")
        showNotification(
          "Solicitud de envío registrada (Backend pendiente)",
          "info",
        );
    }
  },

  // ========== 3. FUNCIÓN DE UI PARA EL OWNER ==========
  renderOwnerWhatsAppPanel: function () {
    return `
            <div class="card" style="border: 1px solid #25D366;">
                <div style="display:flex; align-items:center; gap:10px; margin-bottom:1rem;">
                    <span style="font-size:2rem;">🟢</span>
                    <div>
                        <h2 style="margin:0; color:#25D366;">WhatsApp Marketing</h2>
                        <p class="text-muted" style="margin:0;">Envía anuncios personalizados a toda tu base de datos.</p>
                    </div>
                </div>

                <div class="form-group">
                    <label>Escribe tu anuncio:</label>
                    <textarea id="whatsappMessage" class="form-control" rows="4" 
                        placeholder="Ej: 🚀 ¡Atención traders! Hoy tenemos una sesión especial sorpresa a las 20hs..."></textarea>
                    <small>Se enviará a <strong>${appState.users.filter((u) => u.phone).length}</strong> números registrados.</small>
                </div>

                <button onclick="ChatBot.handleManualSend()" class="btn" style="background:#25D366; color:white; width:100%; font-weight:bold;">
                    📢 ENVIAR ANUNCIO AHORA
                </button>
            </div>
        `;
  },

  handleManualSend: function () {
    const msg = document.getElementById("whatsappMessage").value;
    if (!msg.trim()) {
      alert("Escribe un mensaje primero");
      return;
    }

    if (
      confirm(
        `¿Estás seguro de enviar este mensaje a TODOS los usuarios por WhatsApp?`,
      )
    ) {
      this.broadcastMessage(msg, "MANUAL_OWNER");
      document.getElementById("whatsappMessage").value = ""; // Limpiar
    }
  },
};

// Inicializar cuando el documento esté listo
document.addEventListener("DOMContentLoaded", () => {
  // Esperar un poco a que platform.js cargue el appState
  setTimeout(() => {
    if (typeof appState !== "undefined") {
      ChatBot.init();
    }
  }, 2000);
});
