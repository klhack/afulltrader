/**
 * notas.js
 * Sistema de notas flotantes y gestión de apuntes para AFULL TRADER.
 * Se integra con appState de platform.js
 */

const NOTES_CONFIG = {
  // Estilos CSS inyectados dinámicamente para asegurar visibilidad en FullScreen
  STYLES: `
    #notes-trigger-btn {
      position: fixed;
      top: 50%;
      right: 0;
      transform: translateY(-50%);
      background: var(--primary);
      color: #000;
      font-weight: 800;
      padding: 15px 5px;
      border-radius: 8px 0 0 8px;
      cursor: pointer;
      z-index: 2147483647; /* Máximo Z-Index posible */
      writing-mode: vertical-rl;
      text-orientation: mixed;
      box-shadow: -4px 0 15px rgba(0,0,0,0.5);
      border: 1px solid rgba(255,255,255,0.2);
      border-right: none;
      transition: right 0.3s ease;
    }
    #notes-trigger-btn:hover {
      right: 5px;
      background: #fff;
    }
    
    #notes-drawer {
      position: fixed;
      top: 0;
      right: -400px; /* Oculto inicialmente */
      width: 350px;
      height: 100vh;
      background: var(--bg-card); /* Usa variables de platform.js */
      z-index: 2147483647;
      box-shadow: -10px 0 30px rgba(0,0,0,0.8);
      transition: right 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      flex-direction: column;
      border-left: 1px solid var(--glass-border);
    }
    
    #notes-drawer.open {
      right: 0;
    }

    .notes-header {
      padding: 1rem;
      background: var(--surface);
      border-bottom: 1px solid var(--glass-border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .notes-body {
      flex: 1;
      overflow-y: auto;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .note-item {
      background: rgba(255,255,255,0.05);
      border: 1px solid var(--glass-border);
      border-radius: 8px;
      padding: 10px;
      font-size: 0.9rem;
      position: relative;
    }
    
    .note-context-badge {
      font-size: 0.7rem;
      background: var(--secondary);
      color: white;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-block;
      margin-bottom: 5px;
    }

    .note-image-preview {
      max-width: 100%;
      border-radius: 6px;
      margin-top: 5px;
      border: 1px solid #555;
    }

    .notes-footer {
      padding: 1rem;
      border-top: 1px solid var(--glass-border);
      background: var(--surface);
    }

    /* Estilo para cuando el video está en pantalla completa "falso" (CSS fullscreen) */
    :fullscreen #notes-trigger-btn, 
    :fullscreen #notes-drawer {
      display: flex; /* Asegura que se vea */
    }
  `,
};

// Variable para rastrear qué se está viendo (Clase o Vivo)
let currentNoteContext = {
  id: null,
  title: "General",
  type: "general", // 'general', 'class', 'live'
};

// NUEVO: Variable para saber si estamos editando
let editingNoteId = null;
// ================= INICIALIZACIÓN =================

function initNotesSystem() {
  // 1. Inyectar Estilos
  const styleSheet = document.createElement("style");
  styleSheet.textContent = NOTES_CONFIG.STYLES;
  document.head.appendChild(styleSheet);

  // 2. Crear estructura en appState si no existe
  if (appState && !appState.notes) {
    appState.notes = JSON.parse(localStorage.getItem("userNotes")) || [];
  }

  // 3. Renderizar el Widget Flotante (Botón y Drawer)
  renderNotesWidget();
}

// ================= GESTIÓN DEL WIDGET (UI) =================

function renderNotesWidget() {
  // 1. Evitar duplicados
  if (document.getElementById("notes-widget-container")) return;

  // 2. VERIFICACIÓN DE SEGURIDAD (ROLES)
  // Si no hay usuario o el usuario es un "USER" básico, no renderizamos nada.
  if (!appState.currentUser) return;

  const user = appState.currentUser;

  // Lista de roles permitidos
  const isAllowed =
    user.role === "OWNER" ||
    user.role === "ALUMNO" ||
    user.role === "PARTNER" ||
    user.isPartner === true ||
    user.isProfesor === true;

  if (!isAllowed) {
    // Si tiene un rol básico (USER) y no tiene permisos extra, no mostramos el botón
    return;
  }

  // 3. Crear el contenedor
  const container = document.createElement("div");
  container.id = "notes-widget-container";

  container.innerHTML = `
    <div id="notes-trigger-btn" onclick="toggleNotesDrawer()">
      📝 NOTAS
    </div>

    <div id="notes-drawer">
      <div class="notes-header">
        <h3 style="margin:0; font-size: 1.1rem;">Mis Notas</h3>
        <button onclick="toggleNotesDrawer()" style="background:none; border:none; color:white; font-size:1.5rem; cursor:pointer;">&times;</button>
      </div>

      <div class="notes-body" id="notes-list-container">
        </div>

      <div class="notes-footer">
        <div id="active-context-display" style="font-size: 0.75rem; color: var(--primary); margin-bottom: 5px;">
          📌 Nota General
        </div>
        
        <textarea id="note-input-text" class="form-control" rows="3" placeholder="Escribe tu nota o pega un link..."></textarea>
        
        <div style="display: flex; gap: 5px; margin-top: 10px;">
           <label class="btn btn-secondary btn-sm" style="flex:1; display:flex; align-items:center; justify-content:center; cursor:pointer;">
             📸 Img
             <input type="file" id="note-input-image" accept="image/*" style="display: none;" onchange="handleNoteImageSelect(this)">
           </label>
           <button class="btn btn-primary btn-sm" style="flex:3;" onclick="saveNote()">Guardar Nota</button>
        </div>
        <div id="image-upload-preview" style="display:none; margin-top:5px; font-size:0.8rem; color: #aaa;">
           Imagen seleccionada ✅
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(container);
}

// Función para eliminar el widget (usada al cerrar sesión)
function destroyNotesWidget() {
  const widget = document.getElementById("notes-widget-container");
  if (widget) {
    widget.remove();
  }
}

function toggleNotesDrawer() {
  const drawer = document.getElementById("notes-drawer");
  if (!drawer) return;

  drawer.classList.toggle("open");

  if (drawer.classList.contains("open")) {
    loadNotesInDrawer();
  }
}

// Actualiza el contexto (se llama desde platform.js al abrir un video)
function setNoteContext(id, title, type) {
  currentNoteContext = { id, title, type };

  // Actualizar UI del drawer si existe
  const display = document.getElementById("active-context-display");
  if (display) {
    display.innerHTML = `📌 <strong>${type === "general" ? "Nota General" : "Viendo:"}</strong> ${title}`;
  }

  // Recargar lista si el drawer está abierto para mostrar notas relevantes primero
  const drawer = document.getElementById("notes-drawer");
  if (drawer && drawer.classList.contains("open")) {
    loadNotesInDrawer();
  }
}

// ================= LÓGICA DE DATOS =================

async function saveNote() {
  const text = document.getElementById("note-input-text").value;
  const imageInput = document.getElementById("note-input-image");

  if (!text.trim() && imageInput.files.length === 0) {
    alert("Escribe algo o sube una imagen.");
    return;
  }

  let imageData = null;
  if (imageInput.files.length > 0) {
    try {
      imageData = await convertFileToBase64(imageInput.files[0]);
    } catch (e) {
      alert("Error al procesar la imagen");
      return;
    }
  }
  if (editingNoteId) {
    const noteIndex = appState.notes.findIndex((n) => n.id === editingNoteId);
    if (noteIndex !== -1) {
      // Mantener imagen anterior si no subieron una nueva
      const finalImage = imageData
        ? imageData
        : appState.notes[noteIndex].image;

      // Actualizar datos
      appState.notes[noteIndex].content = text;
      appState.notes[noteIndex].image = finalImage;
      // Opcional: Actualizar fecha o agregar campo "updatedAt"
      // appState.notes[noteIndex].updatedAt = new Date().toISOString();

      localStorage.setItem("userNotes", JSON.stringify(appState.notes));

      // Salir del modo edición
      cancelEditing();
      loadNotesInDrawer();

      // Si quieres notificar a Discord sobre la EDICIÓN, descomenta esto:
      // sendNoteToDiscord(appState.notes[noteIndex]);

      return; // Terminamos aquí
    }
  }
  const newNote = {
    id: Date.now(),
    userId: appState.currentUser.id,
    userName: appState.currentUser.name, // Para que el Owner sepa de quién es
    userRole: appState.currentUser.role,

    // Contexto (Video actual o General)
    contextId: currentNoteContext.id,
    contextTitle: currentNoteContext.title,
    contextType: currentNoteContext.type,

    content: text,
    image: imageData, // Base64 string
    createdAt: new Date().toISOString(),
  };

  // Guardar en Estado Global
  if (!appState.notes) appState.notes = [];
  appState.notes.unshift(newNote); // Agregar al principio
  localStorage.setItem("userNotes", JSON.stringify(appState.notes)); // Persistencia separada para notas

  // Auditoría (Integración con platform.js)
  if (typeof logActivity === "function") {
    logActivity(
      "NOTE_CREATED",
      `Creó una nota en: ${currentNoteContext.title}`,
    );
  }

  // --- AGREGAR ESTA LÍNEA AQUÍ ---
  // Enviar notificación a Discord con imagen y datos
  sendNoteToDiscord(newNote);
  // -------------------------------
  // Limpiar formulario y recargar lista
  document.getElementById("note-input-text").value = "";
  imageInput.value = "";
  document.getElementById("image-upload-preview").style.display = "none";

  loadNotesInDrawer();
}

function loadNotesInDrawer() {
  const container = document.getElementById("notes-list-container");
  if (!container) return;
  if (!appState.currentUser) return;

  // Filtrar notas: Mostrar las del usuario actual
  // Priorizar las del contexto actual, luego las generales
  const myNotes = appState.notes.filter(
    (n) => n.userId === appState.currentUser.id,
  );

  if (myNotes.length === 0) {
    container.innerHTML =
      '<p class="text-muted text-center">No tienes notas guardadas.</p>';
    return;
  }

  container.innerHTML = myNotes.map((note) => renderNoteItem(note)).join("");
}

function renderNoteItem(note) {
  // Detectar links en el texto y hacerlos clickeables
  const contentWithLinks = note.content.replace(
    /((http|https|ftp):\/\/[\w?=&.\/-;#~%-]+(?![\w\s?&.\/;#~%"=-]*>))/g,
    '<a href="$1" target="_blank" style="color:var(--primary); text-decoration:underline;">$1</a>',
  );

  return `
    <div class="note-item">
      <div>
          <button onclick="startEditingNote(${note.id})" style="background:none; border:none; margin-right:5px; cursor:pointer; font-size: 1rem;" title="Editar">✏️</button>
          
          <button onclick="deleteNote(${note.id})" style="background:none; border:none; color:#ff4560; cursor:pointer;" title="Borrar">🗑️</button>
        </div>
      
      <div style="word-break: break-word; line-height: 1.4;">
        ${contentWithLinks}
      </div>

      ${note.image ? `<img src="${note.image}" class="note-image-preview" onclick="expandImage('${note.image}')">` : ""}
      
      <div style="font-size:0.7rem; color:var(--text-muted); margin-top:5px; text-align:right;">
        ${new Date(note.createdAt).toLocaleDateString()} ${new Date(note.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </div>
    </div>
  `;
}

function deleteNote(noteId) {
  if (!confirm("¿Borrar esta nota?")) return;

  appState.notes = appState.notes.filter((n) => n.id !== noteId);
  localStorage.setItem("userNotes", JSON.stringify(appState.notes));

  loadNotesInDrawer(); // Recargar drawer
  if (
    appState.currentView === "notesDashboard" ||
    appState.currentView === "ownerNotes"
  ) {
    renderCurrentView(); // Recargar vista principal si estamos ahí
  }
}

// Utilidad para previsualizar que se seleccionó imagen
function handleNoteImageSelect(input) {
  const preview = document.getElementById("image-upload-preview");
  if (input.files.length > 0) {
    preview.style.display = "block";
  } else {
    preview.style.display = "none";
  }
}

// Utilidad base64
function convertFileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
}

function expandImage(src) {
  const modal = document.createElement("div");
  modal.style.cssText =
    "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.9); z-index:2147483648; display:flex; justify-content:center; align-items:center; cursor:pointer;";
  modal.innerHTML = `<img src="${src}" style="max-width:90%; max-height:90%; border-radius:8px;">`;
  modal.onclick = () => modal.remove();
  document.body.appendChild(modal);
}

// ================= VISTAS DEL DASHBOARD (SIDEBAR) =================

// 1. Vista para Alumnos y Profesores
function renderNotesDashboard() {
  if (!appState.currentUser) return renderLogin();

  const myNotes = appState.notes.filter(
    (n) => n.userId === appState.currentUser.id,
  );

  // Reutiliza el Sidebar según el rol
  const role =
    appState.currentUser.role === "OWNER"
      ? "owner"
      : appState.currentUser.isProfesor
        ? "profesor"
        : appState.currentUser.isPartner
          ? "partner"
          : "student";

  return `
    ${getSidebar(role)}
    <div class="main-content">
      ${getHeaderBar("Mis Notas Guardadas")}
      
      <div class="card">
    <h2>📒 Mis Apuntes (${myNotes.length})</h2>
    <p class="text-muted">Aquí puedes ver todas las notas que has tomado en las clases y sesiones en vivo.</p>
    
    <div class="filters-container" style="margin: 1.5rem 0;">
       <input type="text" class="form-control" placeholder="🔍 Buscar en mis notas..." onkeyup="filterNotesGrid(this.value, 'user')">
    </div>

    <div id="notes-grid-container" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.5rem;">
      ${myNotes.length === 0 ? "<p>No tienes notas aún.</p>" : myNotes.map((n) => renderNoteCard(n)).join("")}
    </div>
  </div>
    </div>
  `;
}

// 2. Vista para Owners (Ver todas las notas de todos)
function renderOwnerNotes() {
  const allNotes = appState.notes;

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Todas las Notas (Admin)")}
      
      <div class="card">
        <h2>👁️ Supervisión de Notas (${allNotes.length})</h2>
        
        <div class="filters-container" style="margin: 1.5rem 0;">
           <input type="text" class="form-control" placeholder="🔍 Buscar por alumno, contenido o video..." onkeyup="filterNotesGrid(this.value, 'owner')">
        </div>

        <div id="notes-grid-container" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem;">
          ${allNotes.length === 0 ? "<p>No hay notas en el sistema.</p>" : allNotes.map((n) => renderNoteCard(n, true)).join("")}
        </div>
      </div>
    </div>
  `;
}

// Tarjeta para la vista del Dashboard (más detallada que la del drawer)
function renderNoteCard(note, isAdmin = false) {
  const contentWithLinks = note.content.replace(
    /((http|https|ftp):\/\/[\w?=&.\/-;#~%-]+(?![\w\s?&.\/;#~%"=-]*>))/g,
    '<a href="$1" target="_blank" style="color:var(--primary); text-decoration:underline;">$1</a>',
  );

  return `
    <div class="note-card-dashboard" style="background: rgba(255,255,255,0.03); border: 1px solid var(--glass-border); padding: 1.5rem; border-radius: 12px; position: relative;">
       ${isAdmin ? `<div style="font-size:0.8rem; color:var(--accent); margin-bottom:5px;">👤 ${note.userName} (${note.userRole})</div>` : ""}
       
       <div style="background: var(--surface); padding: 5px 10px; border-radius: 6px; font-size: 0.8rem; margin-bottom: 10px; display:inline-block; border: 1px solid var(--glass-border);">
         ${note.contextTitle}
       </div>
       
       <div style="margin-bottom: 1rem; line-height: 1.5; color: var(--text-main);">
         ${contentWithLinks}
       </div>

       ${note.image ? `<img src="${note.image}" onclick="expandImage('${note.image}')" style="width:100%; height: 150px; object-fit:cover; border-radius:8px; cursor:pointer; border:1px solid #444; margin-bottom:1rem;">` : ""}

       <div style="display:flex; justify-content:space-between; align-items:center; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 10px; margin-top: auto;">
         <small class="text-muted">${new Date(note.createdAt).toLocaleDateString()}</small>
         <button onclick="deleteNote(${note.id})" class="btn btn-danger btn-sm">Eliminar</button>
       </div>
    </div>
  `;
}

function filterNotesGrid(query, mode) {
  const q = query.toLowerCase();
  const notes =
    mode === "user"
      ? appState.notes.filter((n) => n.userId === appState.currentUser.id)
      : appState.notes;

  const filtered = notes.filter(
    (n) =>
      n.content.toLowerCase().includes(q) ||
      n.contextTitle.toLowerCase().includes(q) ||
      (n.userName && n.userName.toLowerCase().includes(q)),
  );

  const container = document.getElementById("notes-grid-container");
  container.innerHTML =
    filtered.length === 0
      ? "<p>No se encontraron notas.</p>"
      : filtered.map((n) => renderNoteCard(n, mode === "owner")).join("");
}

// ================= INTEGRACIÓN CON DISCORD =================

// Configura tu Webhook aquí
const DISCORD_NOTES_WEBHOOK_URL =
  "https://discord.com/api/webhooks/1461905967141879956/nhpUlZfNx_I7fugA4azdUa-9TqHxHJBRDmMaqH9jz9atlIsP6kP1HN_WlicJN9A-9FRK";

async function sendNoteToDiscord(note) {
  // CORRECCIÓN: Se eliminó el bloqueo que impedía usar tu URL real.
  // Ahora solo bloquea si la variable está vacía o dice "TU_WEBHOOK".
  if (
    !DISCORD_NOTES_WEBHOOK_URL ||
    DISCORD_NOTES_WEBHOOK_URL.includes("TU_WEBHOOK")
  ) {
    console.warn("⚠️ Webhook de notas no configurado.");
    return;
  }

  const formData = new FormData();

  // Definir color según el rol
  let color = 5814783; // Verde por defecto
  if (note.userRole === "OWNER") color = 16766720; // Dorado
  if (note.userRole === "PROFESOR") color = 3447003; // Azul
  if (note.userRole === "PARTNER") color = 10181046; // Morado

  // Construir el Embed
  const embed = {
    title: `📝 Nueva Nota Creada`,
    description: `**Contexto:** ${note.contextTitle}\n**Tipo:** ${note.contextType.toUpperCase()}`,
    color: color,
    fields: [
      {
        name: "👤 Usuario",
        value: `${note.userName} (ID: ${note.userId})`,
        inline: true,
      },
      {
        name: "🔑 Rol",
        value: `\`${note.userRole}\``,
        inline: true,
      },
      {
        name: "📄 Contenido de la Nota",
        value: note.content || "*Solo imagen*",
        inline: false,
      },
    ],
    footer: {
      text: "Sistema de Notas - AFULL TRADER",
      icon_url: "https://afulltrader.com/favicon.ico", // Opcional
    },
    timestamp: new Date().toISOString(),
  };

  // Si hay imagen, procesarla para adjuntarla como archivo
  if (note.image) {
    try {
      // Convertir Base64 a Blob
      const imageBlob = dataURItoBlob(note.image);
      // Adjuntar al FormData
      formData.append("file", imageBlob, "nota_imagen.png");
      // Referenciar la imagen en el embed
      embed.image = { url: "attachment://nota_imagen.png" };
    } catch (e) {
      console.error("Error procesando imagen para Discord:", e);
    }
  }

  // Agregar el payload JSON al FormData
  formData.append(
    "payload_json",
    JSON.stringify({
      username: "Afull Notas Bot",
      avatar_url: "https://cdn-icons-png.flaticon.com/512/2965/2965358.png",
      embeds: [embed],
    }),
  );

  // Enviar
  try {
    await fetch(DISCORD_NOTES_WEBHOOK_URL, {
      method: "POST",
      body: formData,
    });
    console.log("✅ Nota enviada a Discord");
  } catch (error) {
    console.error("❌ Error enviando nota a Discord:", error);
  }
}

// Función auxiliar para convertir la imagen Base64 a Blob (archivo)
function dataURItoBlob(dataURI) {
  // Convertir base64/URLEncoded data component a raw binary data held in a string
  var byteString;
  if (dataURI.split(",")[0].indexOf("base64") >= 0)
    byteString = atob(dataURI.split(",")[1]);
  else byteString = unescape(dataURI.split(",")[1]);

  // Separar el mime component
  var mimeString = dataURI.split(",")[0].split(":")[1].split(";")[0];

  // Escribir los bytes del string a un ArrayBuffer
  var ia = new Uint8Array(byteString.length);
  for (var i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }

  return new Blob([ia], { type: mimeString });
}

function startEditingNote(noteId) {
  const note = appState.notes.find((n) => n.id === noteId);
  if (!note) return;

  // 1. Poner el contenido en el input
  document.getElementById("note-input-text").value = note.content;

  // 2. Mostrar preview de imagen si existe
  const preview = document.getElementById("image-upload-preview");
  if (note.image) {
    preview.style.display = "block";
    preview.innerHTML = "Imagen actual mantenida (Sube otra para cambiarla) 🖼️";
  } else {
    preview.style.display = "none";
  }

  // 3. Cambiar el estado a "Editando"
  editingNoteId = noteId;

  // 4. Cambiar la UI del botón para indicar que es una actualización
  const saveBtn = document.querySelector("#notes-drawer .btn-primary");
  saveBtn.textContent = "🔄 Actualizar";
  saveBtn.classList.remove("btn-primary");
  saveBtn.classList.add("btn-warning"); // Color amarillo para indicar edición

  // 5. Agregar botón de cancelar si no existe
  let cancelBtn = document.getElementById("cancel-edit-btn");
  if (!cancelBtn) {
    cancelBtn = document.createElement("button");
    cancelBtn.id = "cancel-edit-btn";
    cancelBtn.className = "btn btn-secondary btn-sm";
    cancelBtn.textContent = "❌";
    cancelBtn.title = "Cancelar edición";
    cancelBtn.style.marginLeft = "5px";
    cancelBtn.onclick = cancelEditing;
    saveBtn.parentNode.appendChild(cancelBtn);
  }
}

function cancelEditing() {
  editingNoteId = null;
  document.getElementById("note-input-text").value = "";
  document.getElementById("note-input-image").value = ""; // Limpiar input file
  document.getElementById("image-upload-preview").style.display = "none";
  document.getElementById("image-upload-preview").innerHTML =
    "Imagen seleccionada ✅";

  // Restaurar botón de guardar
  const saveBtn = document.querySelector("#notes-drawer .btn-warning"); // Buscamos por la clase warning que pusimos
  if (saveBtn) {
    saveBtn.textContent = "Guardar Nota";
    saveBtn.classList.remove("btn-warning");
    saveBtn.classList.add("btn-primary");
  }

  // Eliminar botón cancelar
  const cancelBtn = document.getElementById("cancel-edit-btn");
  if (cancelBtn) cancelBtn.remove();
}
