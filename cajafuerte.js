// ========== CAJAFUERTE - SISTEMA DE COMISIONES ==========
function renderOwnerCajaFuerte() {
  // Obtener ventas desde localStorage o inicializar
  const ventas = JSON.parse(localStorage.getItem("ventas")) || [];
  const comisiones = JSON.parse(localStorage.getItem("comisiones")) || [];

  // Configuración de porcentajes de comisiones
  const CONFIG_COMISIONES = {
    commission_profesor_partner: 15, // 15% para profesor que es partner
    commission_partnerventas: 10, // 10% para partner por alumno
    commission_bonus_partner: 5, // 5% bonus por volumen de ventas
    commission_profesor_staff: 20, // 20% para profesores staff (fijo mensual)
    commission_cajafuerte: 50, // 50% para la academia
  };

  // Calcular estadísticas
  const hoy = new Date();
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const inicioAnio = new Date(hoy.getFullYear(), 0, 1);

  const ventasHoy = ventas.filter((v) => {
    const fechaVenta = new Date(v.fecha_venta);
    return fechaVenta.toDateString() === hoy.toDateString() && v.activo;
  });

  const ventasMes = ventas.filter((v) => {
    const fechaVenta = new Date(v.fecha_venta);
    return fechaVenta >= inicioMes && v.activo;
  });

  const ventasAnio = ventas.filter((v) => {
    const fechaVenta = new Date(v.fecha_venta);
    return fechaVenta >= inicioAnio && v.activo;
  });

  const ingresosHoy = ventasHoy.reduce(
    (sum, v) => sum + Number.parseFloat(v.plan_price),
    0
  );
  const ingresosMes = ventasMes.reduce(
    (sum, v) => sum + Number.parseFloat(v.plan_price),
    0
  );
  const ingresosAnio = ventasAnio.reduce(
    (sum, v) => sum + Number.parseFloat(v.plan_price),
    0
  );

  // Ranking de profesores (basado en facturación total de sus alumnos activos)
  const profesoresFacturacion = {};
  // Se necesita asociar ventas con profesores de alguna forma, aquí asumimos que se guarda en la venta si aplica.
  // Si no hay profesor_nombre en la venta, no se suma a este ranking.
  ventas
    .filter((v) => v.activo && v.profesor_nombre)
    .forEach((v) => {
      if (!profesoresFacturacion[v.profesor_nombre]) {
        profesoresFacturacion[v.profesor_nombre] = 0;
      }
      profesoresFacturacion[v.profesor_nombre] += Number.parseFloat(
        v.plan_price
      );
    });

  const rankingProfesores = Object.entries(profesoresFacturacion)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  // Ranking de partners (basado en comisiones totales generadas por ellos)
  const partnersFacturacion = {};
  // Calculamos las comisiones para partners (partnerventas y bonus_partner)
  comisiones
    .filter(
      (c) =>
        (c.tipo_comision === "commission_partnerventas" ||
          c.tipo_comision === "commission_bonus_partner") &&
        c.estado === "pagado"
    )
    .forEach((c) => {
      if (!partnersFacturacion[c.destinatario_nombre]) {
        partnersFacturacion[c.destinatario_nombre] = 0;
      }
      partnersFacturacion[c.destinatario_nombre] += c.monto;
    });

  const rankingPartners = Object.entries(partnersFacturacion)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  // Generar alertas
  const alertas = generarAlertas(
    ventas,
    appState.users,
    appState.recordedClasses
  );

  return `
    ${getSidebar("owner")}
    <div class="main-content">
      ${getHeaderBar("💰 CAJAFUERTE - Sistema de Comisiones")}
      
      <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));">
        <div class="stat-card" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
          <div class="stat-content">
            <div class="stat-label" style="color: white;">Ingresos Hoy</div>
            <div class="stat-value" style="color: white;">${ingresosHoy.toFixed(
              2
            )} USDT</div>
            <div class="stat-meta" style="color: rgba(255,255,255,0.8);">${
              ventasHoy.length
            } ventas</div>
          </div>
        </div>
        
        <div class="stat-card" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
          <div class="stat-content">
            <div class="stat-label" style="color: white;">Ingresos Este Mes</div>
            <div class="stat-value" style="color: white;">${ingresosMes.toFixed(
              2
            )} USDT</div>
            <div class="stat-meta" style="color: rgba(255,255,255,0.8);">${
              ventasMes.length
            } ventas</div>
          </div>
        </div>
        
        <div class="stat-card" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
          <div class="stat-content">
            <div class="stat-label" style="color: white;">Ingresos Este Año</div>
            <div class="stat-value" style="color: white;">${ingresosAnio.toFixed(
              2
            )} USDT</div>
            <div class="stat-meta" style="color: rgba(255,255,255,0.8);">${
              ventasAnio.length
            } ventas</div>
          </div>
        </div>
        
        <div class="stat-card" style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);">
          <div class="stat-content">
            <div class="stat-label" style="color: white;">Alumnos Activos</div>
            <div class="stat-value" style="color: white;">${
              ventas.filter((v) => v.activo).length
            }</div>
            <div class="stat-meta" style="color: rgba(255,255,255,0.8);">generando ingresos</div>
          </div>
        </div>
      </div>
      
      ${
        alertas.length > 0
          ? `
        <div class="card" style="margin-top: 2rem; border-left: 4px solid #f59e0b;">
          <h3 style="margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
            <span>⚠️</span> Alertas del Sistema
          </h3>
          <div style="display: grid; gap: 0.75rem;">
            ${alertas
              .map(
                (alerta) => `
              <div style="padding: 1rem; background: var(--surface-hover); border-radius: 8px; border-left: 3px solid ${alerta.color};">
                <div style="font-weight: 600; color: ${alerta.color}; margin-bottom: 0.25rem;">${alerta.tipo}</div>
                <div style="color: var(--text-secondary);">${alerta.mensaje}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
          : ""
      }
      
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-top: 2rem;">
        <div class="card">
          <h3 style="margin-bottom: 1rem;">🏆 Ranking de Profesores</h3>
          <div style="display: grid; gap: 0.75rem;">
            ${
              rankingProfesores.length > 0
                ? rankingProfesores
                    .map(
                      (prof, idx) => `
              <div style="display: flex; align-items: center; gap: 1rem; padding: 0.75rem; background: var(--surface-hover); border-radius: 8px;">
                <div style="font-size: 1.5rem; font-weight: 700; color: ${
                  idx === 0
                    ? "#ffd700"
                    : idx === 1
                    ? "#c0c0c0"
                    : idx === 2
                    ? "#cd7f32"
                    : "var(--text-secondary)"
                };">
                  ${idx + 1}
                </div>
                <div style="flex: 1;">
                  <div style="font-weight: 600;">${prof[0]}</div>
                  <div style="font-size: 0.875rem; color: var(--text-secondary);">${prof[1].toFixed(
                    2
                  )} USDT facturados</div>
                </div>
              </div>
            `
                    )
                    .join("")
                : '<div style="text-align: center; padding: 2rem; color: var(--text-secondary);">No hay datos disponibles</div>'
            }
          </div>
        </div>
        
        <div class="card">
          <h3 style="margin-bottom: 1rem;">🤝 Ranking de Partners (Top 10)</h3>
          <div style="display: grid; gap: 0.75rem;">
            ${
              rankingPartners.length > 0
                ? rankingPartners
                    .map(
                      (partner, idx) => `
              <div style="display: flex; align-items: center; gap: 1rem; padding: 0.75rem; background: var(--surface-hover); border-radius: 8px;">
                <div style="font-size: 1.5rem; font-weight: 700; color: ${
                  idx === 0
                    ? "#ffd700"
                    : idx === 1
                    ? "#c0c0c0"
                    : idx === 2
                    ? "#cd7f32"
                    : "var(--text-secondary)"
                };">
                  ${idx + 1}
                </div>
                <div style="flex: 1;">
                  <div style="font-weight: 600;">${partner[0]}</div>
                  <div style="font-size: 0.875rem; color: var(--text-secondary);">${partner[1].toFixed(
                    2
                  )} USDT en referidos</div>
                </div>
              </div>
            `
                    )
                    .join("")
                : '<div style="text-align: center; padding: 2rem; color: var(--text-secondary);">No hay datos disponibles</div>'
            }
          </div>
        </div>
      </div>
      
      <div class="card" style="margin-top: 2rem;">
        <h3 style="margin-bottom: 1rem;">📊 Historial de Ventas</h3>
        <div style="overflow-x: auto;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Alumno</th>
                <th>Plan</th>
                <th>Precio</th>
                <th>Partner</th>
                <th>Profesor</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${
                ventas.length > 0
                  ? ventas
                      .slice(0, 50)
                      .map(
                        (v) => `
                <tr>
                  <td>${new Date(v.fecha_venta).toLocaleDateString(
                    "es-AR"
                  )}</td>
                  <td>${v.alumno_nombre}</td>
                  <td><span class="badge badge-info">${v.plan_type}</span></td>
                  <td style="font-weight: 600; color: var(--secondary);">${
                    v.plan_price
                  } USDT</td>
                  <td>${v.partner_nombre || "-"}</td>
                  <td>${v.profesor_nombre || "-"}</td>
                  <td>
                    <span class="badge badge-${
                      v.activo ? "success" : "secondary"
                    }">
                      ${v.activo ? "✅ Activo" : "❌ Cancelado"}
                    </span>
                  </td>
                </tr>
              `
                      )
                      .join("")
                  : `
                <tr>
                  <td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-secondary);">
                    No hay ventas registradas
                  </td>
                </tr>
              `
              }
            </tbody>
          </table>
        </div>
      </div>
      
      <div class="card" style="margin-top: 2rem; border-top: 4px solid var(--accent);">
        <h3 style="margin-bottom: 1rem;">⚡ Comisiones Personalizadas</h3>
        <p class="text-muted">Busca un Partner o Profesor para asignarle un porcentaje específico.</p>
        
        <div class="form-group">
          <input type="text" class="form-control" 
                 placeholder="🔍 Buscar por nombre o email..." 
                 onkeyup="searchCommissionUsers(this.value)">
        </div>

        <div id="commissionUsersList" style="display: grid; gap: 1rem; max-height: 400px; overflow-y: auto;">
          <p class="text-muted" style="text-align: center; padding: 1rem;">
            Escribe arriba para buscar usuarios...
          </p>
        </div>
      </div>

      <div class="card" style="margin-top: 2rem;">
        <h3 style="margin-bottom: 1rem;">💳 Configuración de Comisiones</h3>
        <div style="display: grid; gap: 1rem;">
          <div style="display: flex; justify-content: space-between; padding: 1rem; background: var(--surface-hover); border-radius: 8px;">
            <span style="font-weight: 600;">Profesor Partner</span>
            <span style="color: var(--secondary);">${
              CONFIG_COMISIONES.commission_profesor_partner
            }%</span>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 1rem; background: var(--surface-hover); border-radius: 8px;">
            <span style="font-weight: 600;">Partner por Ventas</span>
            <span style="color: var(--secondary);">${
              CONFIG_COMISIONES.commission_partnerventas
            }%</span>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 1rem; background: var(--surface-hover); border-radius: 8px;">
            <span style="font-weight: 600;">Bonus Partner (por volumen)</span>
            <span style="color: var(--secondary);">${
              CONFIG_COMISIONES.commission_bonus_partner
            }%</span>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 1rem; background: var(--surface-hover); border-radius: 8px;">
            <span style="font-weight: 600;">Profesor Staff (mensual)</span>
            <span style="color: var(--secondary);">${
              CONFIG_COMISIONES.commission_profesor_staff
            }%</span>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 1rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 8px;">
            <span style="font-weight: 600; color: white;">Caja Fuerte Academia</span>
            <span style="color: white; font-weight: 700;">${
              CONFIG_COMISIONES.commission_cajafuerte
            }%</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function generarAlertas(ventas, usuarios, clases) {
  const alertas = [];
  const hoy = new Date();
  const hace2Semanas = new Date(hoy.getTime() - 14 * 24 * 60 * 60 * 1000);

  // Alerta: Menos de 3 ventas este mes
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const ventasMes = ventas.filter(
    (v) => new Date(v.fecha_venta) >= inicioMes && v.activo
  );
  if (ventasMes.length < 3) {
    alertas.push({
      tipo: "Caída de Ingresos",
      mensaje: `Solo ${ventasMes.length} ventas este mes. Se necesitan al menos 3 ventas mensuales para mantener operaciones.`,
      color: "#ef4444",
    });
  }

  // Alerta: Alumnos inactivos (sin actividad reciente)
  // Asumimos que 'lastActivity' en appState.users es relevante aquí
  const alumnosActivos = ventas.filter((v) => v.activo);
  const alumnosInactivos = alumnosActivos.filter((v) => {
    const usuario = usuarios.find((u) => u.id === v.alumno_id);
    if (!usuario) return false;
    // Simular chequeo de última actividad (en producción vendría de la base de datos)
    const ultimaActividad = usuario.lastActivity
      ? new Date(usuario.lastActivity)
      : new Date(v.fecha_venta); // Si no hay lastActivity, usamos la fecha de venta
    return ultimaActividad < hace2Semanas;
  });

  if (alumnosInactivos.length > 0) {
    alertas.push({
      tipo: "Alumnos Inactivos",
      mensaje: `${alumnosInactivos.length} alumno(s) sin actividad en las últimas 2 semanas. Riesgo de cancelación.`,
      color: "#f59e0b",
    });
  }

  // Alerta: Profesores con muchas ventas pero poco contenido
  const profesoresVentas = {};
  // Se asume que si un alumno se matricula, se asocia a un profesor si hay info en la venta
  ventas
    .filter((v) => v.activo && v.profesor_nombre)
    .forEach((v) => {
      if (!profesoresVentas[v.profesor_id]) {
        // Usar ID para asegurar unicidad
        profesoresVentas[v.profesor_id] = {
          nombre: v.profesor_nombre,
          ventas: 0,
        };
      }
      profesoresVentas[v.profesor_id].ventas++;
    });

  Object.values(profesoresVentas).forEach((prof) => {
    const clasesProfesor = clases.filter((c) => c.teacherName === prof.nombre);
    const totalClases = clasesProfesor.reduce(
      (sum, c) =>
        sum +
        (c.modules?.reduce((s, m) => s + (m.lessons?.length || 0), 0) || 0),
      0
    );

    if (prof.ventas > 5 && totalClases < 10) {
      alertas.push({
        tipo: "Profesor con Poco Contenido",
        mensaje: `${prof.nombre} tiene ${prof.ventas} alumnos pero solo ${totalClases} clases subidas. Necesita subir más contenido.`,
        color: "#f59e0b",
      });
    }
  });

  // Alerta: Partners con tráfico pero sin conversión
  const partnersReferidos = {};
  usuarios
    .filter((u) => u.referredBy)
    .forEach((u) => {
      if (!partnersReferidos[u.referredBy]) {
        partnersReferidos[u.referredBy] = { registrados: 0, activos: 0 };
      }
      partnersReferidos[u.referredBy].registrados++;
      if (u.role === "ALUMNO") {
        partnersReferidos[u.referredBy].activos++;
      }
    });

  Object.entries(partnersReferidos).forEach(([partnerId, stats]) => {
    const partner = usuarios.find((u) => u.id === Number.parseInt(partnerId));
    if (partner && stats.registrados >= 5 && stats.activos === 0) {
      alertas.push({
        tipo: "Partner Sin Conversión",
        mensaje: `${partner.name} ha traído ${stats.registrados} registros pero ninguno se ha convertido en alumno activo.`,
        color: "#f59e0b",
      });
    }
  });

  return alertas;
}

async function registrarVenta(alumno, plan) {
  const ventas = JSON.parse(localStorage.getItem("ventas")) || [];

  // Buscar partner y profesor asociado
  let partner = null;
  let profesor = null;

  if (alumno.referredBy) {
    partner = appState.users.find((u) => u.id === alumno.referredBy);
  }

  // Buscar profesor asociado (si el alumno tiene referido de un profesor que es partner)
  // En este modelo, la asociación profesor-alumno se da al subir clases. Para ventas, se asocia con el partner.
  // Si el partner es un profesor, se podría considerar.
  if (partner && partner.isProfesor) {
    profesor = partner;
  }

  // Determinar precio del plan
  const precios = {
    Prueba: 0,
    Mensual: 50,
    Trimestral: 250,
    Semestral: 450,
    Anual: 850,
  };

  const nuevaVenta = {
    id: Date.now(),
    alumno_id: alumno.id,
    alumno_nombre: alumno.name,
    alumno_email: alumno.email,
    plan_type: plan.name,
    plan_price: precios[plan.name] || 0,
    plan_days: plan.days,
    fecha_venta: new Date().toISOString(),
    fecha_expiracion: new Date(
      Date.now() + plan.days * 24 * 60 * 60 * 1000
    ).toISOString(),
    activo: true,
    partner_id: partner ? partner.id : null,
    partner_nombre: partner ? partner.name : null,
    profesor_id: profesor ? profesor.id : null, // Asignar profesor si el partner es profesor
    profesor_nombre: profesor ? profesor.name : null,
    created_at: new Date().toISOString(),
  };

  ventas.push(nuevaVenta);
  localStorage.setItem("ventas", JSON.stringify(ventas));

  // Calcular y registrar comisiones
  await calcularComisiones(nuevaVenta);
}

// ========== FUNCIONES PARA EDITAR COMISIONES ==========

function searchCommissionUsers(query) {
  const container = document.getElementById("commissionUsersList");

  if (!query || query.length < 2) {
    container.innerHTML =
      '<p class="text-muted" style="text-align: center;">Escribe al menos 2 letras...</p>';
    return;
  }

  // Buscamos usuarios que sean Partners o Profesores
  const foundUsers = appState.users.filter(
    (u) =>
      (u.role === "PARTNER" || u.isPartner || u.isProfesor) &&
      (u.name.toLowerCase().includes(query.toLowerCase()) ||
        u.email.toLowerCase().includes(query.toLowerCase()))
  );

  if (foundUsers.length === 0) {
    container.innerHTML =
      '<p class="text-muted" style="text-align: center;">No se encontraron Partners o Profesores.</p>';
    return;
  }

  container.innerHTML = foundUsers
    .map((u) => {
      // Si ya tiene una comisión personalizada la usamos, sino mostramos la default (10%)
      const currentComm =
        u.customCommission !== undefined ? u.customCommission : 10;

      return `
      <div style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-input); padding: 1rem; border-radius: 12px; border: 1px solid var(--glass-border);">
        <div style="display: flex; align-items: center; gap: 1rem;">
          <img src="${
            u.photo || getDefaultAvatar(u.name)
          }" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover;">
          <div>
            <div style="font-weight: bold;">${u.name}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted);">
              ${u.isProfesor ? "👨‍🏫 Profesor" : ""} ${
        u.isPartner ? "🤝 Partner" : ""
      }
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <label style="font-size: 0.9rem;">Comisión:</label>
          <input type="number" id="comm-${u.id}" value="${currentComm}" 
                 style="width: 70px; padding: 0.5rem; border-radius: 8px; border: 1px solid var(--glass-border); background: var(--bg-card); color: var(--text-main); text-align: center;">
          <span style="font-weight: bold;">%</span>
          <button class="btn btn-sm btn-primary" onclick="saveUserCommission(${
            u.id
          })">💾 Guardar</button>
        </div>
      </div>
    `;
    })
    .join("");
}

function saveUserCommission(userId) {
  const inputVal = document.getElementById(`comm-${userId}`).value;
  const newComm = Number.parseFloat(inputVal);

  if (isNaN(newComm) || newComm < 0 || newComm > 100) {
    alert("Por favor ingresa un porcentaje válido (0-100)");
    return;
  }

  // Buscar el usuario y guardar el dato
  const userIndex = appState.users.findIndex((u) => u.id === userId);
  if (userIndex !== -1) {
    appState.users[userIndex].customCommission = newComm; // Aquí guardamos el % personalizado
    saveToLocalStorage();
    alert(
      `✅ Comisión de ${appState.users[userIndex].name} actualizada al ${newComm}%`
    );
  }
}

async function calcularComisiones(venta) {
  if (venta.plan_price === 0) return; // No calcular comisiones para planes de prueba

  const comisiones = JSON.parse(localStorage.getItem("comisiones")) || [];

  // Configuración base (Valores por defecto)
  const CONFIG_COMISIONES = {
    commission_partnerventas: 10, // Default 10%
    commission_bonus_partner: 5,
    commission_cajafuerte: 50,
  };

  const monto_base = Number.parseFloat(venta.plan_price);

  // --- LÓGICA DE PARTNER DINÁMICA ---
  if (venta.partner_id) {
    // 1. Buscamos al partner en la lista de usuarios para ver su configuración
    const partnerUser = appState.users.find((u) => u.id === venta.partner_id);

    // 2. Definimos el porcentaje a usar
    let porcentajeAplicado = CONFIG_COMISIONES.commission_partnerventas; // Empieza con 10%

    // Si el usuario existe y tiene una comisión personalizada guardada, la usamos
    if (partnerUser && partnerUser.customCommission !== undefined) {
      porcentajeAplicado = Number.parseFloat(partnerUser.customCommission);
    }

    // 3. Calculamos el monto con ese porcentaje
    const montoPartner = (monto_base * porcentajeAplicado) / 100;

    comisiones.push({
      id: Date.now() + Math.random(),
      venta_id: venta.id,
      tipo_comision: "commission_partnerventas",
      destinatario_id: venta.partner_id,
      destinatario_nombre: venta.partner_nombre,
      monto: montoPartner,
      porcentaje: porcentajeAplicado, // Guardamos el % real que se usó
      fecha_calculo: new Date().toISOString(),
      estado: "pendiente",
      fecha_pago: null,
    });

    // Bonus por volumen (Sigue funcionando igual, extra al % base)
    const currentVentas = JSON.parse(localStorage.getItem("ventas")) || [];
    const ventasPartner = currentVentas.filter(
      (v) => v.partner_id === venta.partner_id && v.activo
    );

    if (ventasPartner.length >= 5) {
      const montoBonus =
        (monto_base * CONFIG_COMISIONES.commission_bonus_partner) / 100;
      comisiones.push({
        id: Date.now() + Math.random() + 1,
        venta_id: venta.id,
        tipo_comision: "commission_bonus_partner",
        destinatario_id: venta.partner_id,
        destinatario_nombre: venta.partner_nombre,
        monto: montoBonus,
        porcentaje: CONFIG_COMISIONES.commission_bonus_partner,
        fecha_calculo: new Date().toISOString(),
        estado: "pendiente",
        fecha_pago: null,
      });
    }
  }

  // Comisión para caja fuerte (Academia)
  const montoCajaFuerte =
    (monto_base * CONFIG_COMISIONES.commission_cajafuerte) / 100;

  comisiones.push({
    id: Date.now() + Math.random() + 2,
    venta_id: venta.id,
    tipo_comision: "commission_cajafuerte",
    destinatario_id: 0,
    destinatario_nombre: "Academia AFULL TRADER",
    monto: montoCajaFuerte,
    porcentaje: CONFIG_COMISIONES.commission_cajafuerte,
    fecha_calculo: new Date().toISOString(),
    estado: "pagado",
    fecha_pago: new Date().toISOString(),
  });

  localStorage.setItem("comisiones", JSON.stringify(comisiones));
}
