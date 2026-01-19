const CommunityChat = {
  socket: null,
  messages: [],
  // Cambia esto por la IP de tu servidor o 'ws://localhost:8080' para pruebas locales
  // Si usas HTTPS en tu web, deberás usar wss:// y configurar certificados SSL en el servidor socket
  serverUrl: "ws://localhost:8080",
  reconnectInterval: 3000,

  init() {
    // 1. Verificar usuario
    if (typeof appState === "undefined" || !appState.currentUser) return;

    // 2. UI Visible
    const container = document.getElementById("chat-widget-container");
    if (container) container.style.display = "block";

    const sidebarChatBtn = document.querySelector('[onclick="toggleChat()"]');
    if (sidebarChatBtn) sidebarChatBtn.style.display = "flex";

    document.getElementById(
      "user-role-display"
    ).innerText = `Conectado como: ${appState.activeRole}`;

    this.bindEvents();
    this.connect(); // <--- Conectar al WebSocket
    console.log("Chat inicializado para:", appState.currentUser.name);
  },

  connect() {
    this.socket = new WebSocket(this.serverUrl);

    this.socket.onopen = () => {
      console.log("🟢 Conectado al servidor de chat");
      // Opcional: Mostrar indicador visual de conexión
      const roleDisplay = document.getElementById("user-role-display");
      if (roleDisplay) roleDisplay.style.color = "#00E396"; // Verde
    };

    this.socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleServerMessage(data);
    };

    this.socket.onclose = () => {
      console.log("🔴 Desconectado. Reintentando en 3s...");
      const roleDisplay = document.getElementById("user-role-display");
      if (roleDisplay) roleDisplay.style.color = "#ff4560"; // Rojo

      setTimeout(() => this.connect(), this.reconnectInterval);
    };

    this.socket.onerror = (error) => {
      console.error("Error en WebSocket:", error);
      this.socket.close();
    };
  },

  handleServerMessage(data) {
    switch (data.type) {
      case "HISTORY":
        // Carga inicial de mensajes
        this.messages = data.payload;
        this.render();
        break;

      case "NEW_MESSAGE":
        // Nuevo mensaje recibido
        this.messages.push(data.payload);
        this.render();
        break;

      case "DELETE_MESSAGE":
        // Mensaje borrado por alguien
        this.messages = this.messages.filter((m) => m.id !== data.payload);
        this.render();
        break;

      case "EDIT_MESSAGE":
        // Mensaje editado por alguien
        const index = this.messages.findIndex((m) => m.id === data.payload.id);
        if (index !== -1) {
          this.messages[index] = data.payload;
          this.render();
        }
        break;
    }
  },

  bindEvents() {
    const sendBtn = document.getElementById("send-msg-btn");
    const input = document.getElementById("chat-input");

    const newSendBtn = sendBtn.cloneNode(true);
    sendBtn.parentNode.replaceChild(newSendBtn, sendBtn);

    const newInput = input.cloneNode(true);
    input.parentNode.replaceChild(newInput, input);

    newSendBtn.onclick = () => this.sendMessage();
    newInput.onkeypress = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    };
  },

  sendMessage(content = null, type = "text") {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      alert("❌ No hay conexión con el servidor de chat");
      return;
    }

    const input = document.getElementById("chat-input");
    const text = content || input.value.trim();

    if (!text) return;

    const isUserInvisible = appState.currentUser.isInvisible === true;

    const messagePayload = {
      id: Date.now(),
      senderName: appState.currentUser.name,
      role: appState.activeRole,
      content: text,
      type: type,
      timestamp: new Date().toISOString(),
      edited: false,
      isInvisible: isUserInvisible,
    };

    // ENVIAR AL SERVIDOR (No guardamos localmente todavía, esperamos la confirmación del servidor)
    this.socket.send(
      JSON.stringify({
        type: "NEW_MESSAGE",
        payload: messagePayload,
      })
    );

    if (!content) input.value = "";
  },

  deleteMessage(id) {
    if (!confirm("¿Seguro que quieres borrar este mensaje?")) return;

    const msg = this.messages.find((m) => m.id === id);
    if (!msg) return;

    const isOwner = appState.currentUser.role === "OWNER";
    const isMine = msg.senderName === appState.currentUser.name;

    if (isOwner || isMine) {
      // ENVIAR SOLICITUD DE BORRADO AL SERVIDOR
      this.socket.send(
        JSON.stringify({
          type: "DELETE_MESSAGE",
          payload: { id: id },
        })
      );
    } else {
      alert("❌ No tienes permiso para borrar este mensaje.");
    }
  },

  editMessage(id) {
    const msg = this.messages.find((m) => m.id === id);
    if (!msg) return;

    if (msg.senderName !== appState.currentUser.name) {
      alert("❌ Solo puedes editar tus propios mensajes.");
      return;
    }

    const newText = prompt("Edita tu mensaje:", msg.content);

    if (newText !== null && newText.trim() !== "") {
      // ENVIAR SOLICITUD DE EDICIÓN AL SERVIDOR
      this.socket.send(
        JSON.stringify({
          type: "EDIT_MESSAGE",
          payload: { id: id, content: newText.trim() },
        })
      );
    }
  },

  render() {
    const container = document.getElementById("public-messages");
    if (!container) return;

    const isGlobalOwner = appState.currentUser.role === "OWNER";
    const iAmInvisible = appState.currentUser.isInvisible === true;

    // FILTRADO (Igual que tenías antes)
    const messagesToShow = this.messages.filter((m) => {
      if (iAmInvisible) {
        return m.isInvisible === true;
      } else {
        return !m.isInvisible;
      }
    });

    container.innerHTML = messagesToShow
      .map((m) => {
        const isMine = m.senderName === appState.currentUser.name;
        const roleClass = `tag-${m.role ? m.role.toLowerCase() : "user"}`;
        const canEdit = isMine;
        const canDelete = isMine || (isGlobalOwner && !m.isInvisible);

        let actionButtons = "";
        if (canEdit) {
          actionButtons += `<button class="action-btn edit" onclick="CommunityChat.editMessage(${m.id})" title="Editar">✏️</button>`;
        }
        if (canDelete) {
          actionButtons += `<button class="action-btn delete" onclick="CommunityChat.deleteMessage(${m.id})" title="Borrar">🗑️</button>`;
        }

        return `
            <div class="msg-box ${isMine ? "msg-own" : "msg-other"}" ${
          m.isInvisible ? 'style="border: 1px dashed #444;"' : ""
        }>
                <div class="msg-header" style="display:flex; justify-content:space-between; align-items:center;">
                    <span class="msg-name">
                        ${m.senderName} 
                        <span class="role-tag ${roleClass}">${
          m.role || "USER"
        }</span>
                        ${
                          m.isInvisible
                            ? '<span style="font-size:0.6rem; color:#666;">👻</span>'
                            : ""
                        }
                    </span>
                    ${
                      actionButtons
                        ? `<div class="msg-actions">${actionButtons}</div>`
                        : ""
                    }
                </div>
                
                <div class="msg-text">
                    ${
                      m.type === "image"
                        ? `<img src="${m.content}" class="chat-img" onclick="window.open(this.src)">`
                        : this.parseLinks(m.content)
                    }
                </div>
                
                <div style="display:flex; justify-content: space-between; align-items: flex-end;">
                    <span class="msg-time" style="font-size: 0.65rem; opacity: 0.7; margin-top: 4px; display:block;">
                        ${new Date(m.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                    </span>
                    ${
                      m.edited
                        ? '<span class="edited-tag" style="font-size: 0.65rem; color: #fbbf24; font-style: italic;">(editado)</span>'
                        : ""
                    }
                </div>
            </div>
        `;
      })
      .join("");

    container.scrollTop = container.scrollHeight;
  },

  parseLinks(text) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.replace(
      urlRegex,
      (url) =>
        `<a href="${url}" target="_blank" style="color: #00E396; text-decoration: underline;">${url}</a>`
    );
  },
};

// Funciones globales expuestas (igual que antes)
window.toggleChat = () => {
  const win = document.getElementById("chat-window");
  win.classList.toggle("hidden");
  if (!win.classList.contains("hidden")) CommunityChat.render();
};

window.insertEmoji = (emoji) => {
  const input = document.getElementById("chat-input");
  input.value += emoji;
  input.focus();
};

window.handleChatFile = (input) => {
  const file = input.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (e) => CommunityChat.sendMessage(e.target.result, "image");
    reader.readAsDataURL(file);
  }
};

// Iniciar chequeo
setTimeout(() => {
  if (typeof appState !== "undefined" && appState.currentUser) {
    CommunityChat.init();
  }
}, 1500);
