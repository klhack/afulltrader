// retiro.js - Módulo de Gestión de Retiros para Partners y Owner

// ========== INICIALIZACIÓN DE ESTADO PARA RETIROS ==========
// Se asegura de que exista el array de retiros en el estado global
if (!appState.withdrawals) {
  appState.withdrawals = JSON.parse(localStorage.getItem("withdrawals")) || [];
}

// ========== VISTAS: PARTNER (SOLICITAR) ==========

function renderPartnerWithdrawals() {
  const user = appState.currentUser;
  // Filtrar retiros de este usuario
  const myWithdrawals = appState.withdrawals.filter(
    (w) => w.userId === user.id,
  );
  const pendingAmount = myWithdrawals
    .filter((w) => w.status === "PENDING")
    .reduce((sum, w) => sum + parseFloat(w.amount), 0);

  // Obtener la última wallet usada (si existe) para autocompletar
  const lastWallet = user.savedWallet || "";

  return `
    ${getSidebar("partner")}
    <div class="main-content">
      ${getHeaderBar("Solicitud de Retiros")} 

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">💰</div>
          <div class="stat-content">
            <div class="stat-label">Retiros Totales</div>
            <div class="stat-value">${myWithdrawals.length}</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">⏳</div>
          <div class="stat-content">
            <div class="stat-label">Pendiente de Pago</div>
            <div class="stat-value">$${pendingAmount.toFixed(2)} USDT</div>
          </div>
        </div>
      </div>

      <div class="card" style="max-width: 800px; margin: 20px auto;">
        <h2>💸 Solicitar Nuevo Retiro</h2>
        <p class="text-muted">Ingresa tus datos para recibir tus comisiones acumuladas.</p>
        
        <form onsubmit="handleRequestWithdrawal(event)">
            <div class="form-group">
                <label>Dirección USDT (Red TRC20 - TRON) *</label>
                <div style="position: relative;">
                    <span style="position: absolute; left: 10px; top: 10px; font-size: 1.2rem;">🔗</span>
                    <input type="text" id="withdrawalWallet" class="form-control" 
                           style="padding-left: 40px; font-family: monospace;"
                           placeholder="Ej: TQrY8..." 
                           value="${lastWallet}" required>
                </div>
                <small style="color: #feb019;">⚠️ Asegúrate de que sea red TRC20. No nos hacemos responsables por direcciones erróneas.</small>
            </div>

            <div class="form-group">
                <label>Monto a Retirar (USDT) *</label>
                <div style="position: relative;">
                    <span style="position: absolute; left: 10px; top: 10px; font-size: 1.2rem;">💲</span>
                    <input type="number" id="withdrawalAmount" class="form-control" 
                           style="padding-left: 40px;" step="0.01" min="10" 
                           placeholder="Mínimo 10 USDT" required>
                </div>
            </div>

            <button type="submit" class="btn btn-primary btn-block" id="btnWithdraw">
                <span class="icon">🚀</span> Enviar Solicitud de Retiro
            </button>
        </form>
      </div>

      <div class="card">
        <h2>📜 Historial de Solicitudes</h2>
        ${
          myWithdrawals.length === 0
            ? '<p class="text-muted">No has realizado retiros aún.</p>'
            : renderWithdrawalsTable(myWithdrawals, false) // false = vista partner (sin acciones de admin)
        }
      </div>
    </div>
    `;
}

// ========== VISTAS: OWNER (ADMINISTRAR) ==========

function renderOwnerWithdrawals() {
  // Filtrar todos los retiros
  const allWithdrawals = appState.withdrawals;
  const pendingWithdrawals = allWithdrawals.filter(
    (w) => w.status === "PENDING",
  );

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("Gestión de Retiros")} 

      <div class="stats-grid">
         <div class="stat-card">
           <div class="stat-icon">🔔</div>
           <div class="stat-content">
             <div class="stat-label">Solicitudes Pendientes</div>
             <div class="stat-value" style="color: #feb019;">${pendingWithdrawals.length}</div>
           </div>
         </div>
         <div class="stat-card">
           <div class="stat-icon">✅</div>
           <div class="stat-content">
             <div class="stat-label">Retiros Pagados</div>
             <div class="stat-value">${allWithdrawals.filter((w) => w.status === "PAID").length}</div>
           </div>
         </div>
      </div>

      <div class="card">
        <h2>🔴 Retiros Pendientes de Aprobación</h2>
        ${
          pendingWithdrawals.length === 0
            ? '<p class="text-muted">No hay solicitudes pendientes.</p>'
            : renderWithdrawalsTable(pendingWithdrawals, true) // true = vista owner (con botones)
        }
      </div>

      <div class="card">
        <h2>📚 Historial Completo</h2>
         <div style="max-height: 400px; overflow-y: auto;">
            ${renderWithdrawalsTable(
              allWithdrawals.filter((w) => w.status !== "PENDING"),
              false,
            )}
         </div>
      </div>
    </div>
    `;
}

// ========== LÓGICA Y FUNCIONES AUXILIARES ==========

function renderWithdrawalsTable(withdrawals, isOwnerAction) {
  // Ordenar: Pendientes primero, luego por fecha descendente
  const sorted = [...withdrawals].sort(
    (a, b) => new Date(b.date) - new Date(a.date),
  );

  return `
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            ${isOwnerAction || appState.currentUser.role === "OWNER" ? "<th>Partner</th>" : ""}
            <th>Monto</th>
            <th>Wallet (TRC20)</th>
            <th>Estado</th>
            ${isOwnerAction ? "<th>Acciones</th>" : ""}
          </tr>
        </thead>
        <tbody>
          ${sorted
            .map(
              (w) => `
            <tr>
              <td>${new Date(w.date).toLocaleDateString("es-AR")}</td>
              ${isOwnerAction || appState.currentUser.role === "OWNER" ? `<td>${w.userName}</td>` : ""}
              <td style="font-weight: bold; color: var(--primary);">$${w.amount}</td>
              <td>
                <span style="font-family: monospace; background: rgba(0,0,0,0.2); padding: 2px 5px; border-radius: 4px;">
                    ${w.wallet.substring(0, 6)}...${w.wallet.substring(w.wallet.length - 4)}
                </span>
                <button onclick="copyToClipboard('${w.wallet}')" style="border:none; background:none; cursor:pointer; font-size:0.8rem;">📋</button>
              </td>
              <td>
                <span class="badge badge-${w.status === "PAID" ? "success" : w.status === "REJECTED" ? "danger" : "warning"}">
                    ${w.status === "PAID" ? "PAGADO" : w.status === "REJECTED" ? "RECHAZADO" : "PENDIENTE"}
                </span>
              </td>
              ${
                isOwnerAction
                  ? `
              <td>
                <button class="btn btn-sm btn-primary" onclick="confirmWithdrawal(${w.id})" title="Marcar como Pagado">✅ Pagar</button>
                <button class="btn btn-sm btn-danger" onclick="rejectWithdrawal(${w.id})" title="Rechazar">❌</button>
              </td>
              `
                  : ""
              }
            </tr>
          `,
            )
            .join("")}
        </tbody>
      </table>
    </div>
    `;
}

async function handleRequestWithdrawal(e) {
  e.preventDefault();
  const btn = document.getElementById("btnWithdraw");
  btn.disabled = true;
  btn.innerHTML = "⏳ Enviando...";

  const amount = document.getElementById("withdrawalAmount").value;
  const wallet = document.getElementById("withdrawalWallet").value.trim();
  const user = appState.currentUser;

  // Validación básica de wallet TRC20 (Empieza con T y tiene longitud 34)
  if (!wallet.startsWith("T") || wallet.length < 30) {
    showNotification(
      "⚠️ La dirección no parece ser una wallet válida de TRON (TRC20)",
      "error",
    );
    btn.disabled = false;
    btn.innerHTML = '<span class="icon">🚀</span> Enviar Solicitud de Retiro';
    return;
  }

  // Calcular número de retiro
  const userWithdrawalsCount =
    appState.withdrawals.filter((w) => w.userId === user.id).length + 1;

  // Crear objeto de retiro
  const withdrawal = {
    id: Date.now(),
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    amount: amount,
    wallet: wallet,
    status: "PENDING",
    date: new Date().toISOString(),
    requestNumber: userWithdrawalsCount,
  };

  // 1. Guardar en State y LocalStorage
  appState.withdrawals.push(withdrawal);
  localStorage.setItem("withdrawals", JSON.stringify(appState.withdrawals));

  // Guardar wallet para futuro uso en el perfil del usuario (opcional pero útil)
  user.savedWallet = wallet;
  saveToLocalStorage(); // Guarda el usuario actualizado

  // 2. Enviar Webhook a Discord
  const webhookUrl =
    appState.webhooks.solicitudPartner ||
    CONFIG.DISCORD_WEBHOOKS.solicitudPartner; // Asegúrate de tener este webhook configurado

  if (webhookUrl) {
    try {
      const payload = {
        content: "💸 **NUEVA SOLICITUD DE RETIRO DE PARTNER**",
        embeds: [
          {
            title: `Solicitud #${userWithdrawalsCount}`,
            color: 16761095, // Color Amarillo/Dorado
            fields: [
              {
                name: "👤 Partner",
                value: `${user.name} (${user.partnerCode})`,
                inline: true,
              },
              { name: "💰 Monto", value: `${amount} USDT`, inline: true },
              { name: "🏦 Red", value: "TRC20 (Tron)", inline: true },
              { name: "🔗 Wallet", value: `\`${wallet}\``, inline: false },
              {
                name: "📊 Historial",
                value: `Este es su retiro N° ${userWithdrawalsCount}`,
                inline: false,
              },
            ],
            timestamp: new Date().toISOString(),
            footer: { text: "Sistema de Pagos AFULL TRADER" },
          },
        ],
      };

      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      console.error("Error enviando webhook de retiro", error);
    }
  }

  // 3. Log y Feedback
  logActivity(
    "WITHDRAWAL_REQUEST",
    `Solicitó retiro de ${amount} USDT a ${wallet}`,
  );
  showNotification(
    "✅ Solicitud enviada correctamente. El admin revisará tu pago.",
    "success",
  );

  // Recargar vista
  navigateTo("partnerWithdrawals");
}

function confirmWithdrawal(id) {
  if (!confirm("¿Confirmas que has realizado la transferencia a esta wallet?"))
    return;

  const withdrawal = appState.withdrawals.find((w) => w.id === id);
  if (withdrawal) {
    withdrawal.status = "PAID";
    withdrawal.paidDate = new Date().toISOString();
    localStorage.setItem("withdrawals", JSON.stringify(appState.withdrawals));

    logActivity(
      "WITHDRAWAL_PAID",
      `Admin confirmó pago de ${withdrawal.amount} USDT a ${withdrawal.userName}`,
    );
    showNotification("Pago registrado como exitoso", "success");
    renderCurrentView(); // Refrescar tabla
  }
}

function rejectWithdrawal(id) {
  const reason = prompt("Motivo del rechazo:");
  if (!reason) return;

  const withdrawal = appState.withdrawals.find((w) => w.id === id);
  if (withdrawal) {
    withdrawal.status = "REJECTED";
    withdrawal.rejectReason = reason;
    localStorage.setItem("withdrawals", JSON.stringify(appState.withdrawals));

    logActivity(
      "WITHDRAWAL_REJECT",
      `Admin rechazó pago a ${withdrawal.userName}. Motivo: ${reason}`,
    );
    showNotification("Solicitud rechazada", "error");
    renderCurrentView();
  }
}
