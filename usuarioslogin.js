/**
 * ARCHIVO: usuarioslogin.js
 * DESCRIPCIÓN: Creación de 3 usuarios "Invisibles" con acceso de Alumno permanente.
 */

(function createInvisibleUsers() {
  // 1. Obtener los datos actuales de la plataforma
  const storageKey = "afullTraderData";
  const rawData = localStorage.getItem(storageKey);

  if (!rawData) {
    console.error(
      "❌ No se encontró la base de datos de la plataforma en este navegador."
    );
    return;
  }

  let platformData = JSON.parse(rawData);

  // 2. Definir los 3 usuarios invisibles
  // Se usa una fecha de expiración en el año 2099 para simular "sin expiración"
  const farFuture = "2099-12-31T23:59:59.000Z";

  const invisibleUsers = [
    {
      id: 9001,
      name: "Admin Alpha (Inv)",
      email: "alpha.inv@afulltrader.com",
      password: "login2024",
      role: "ALUMNO",
      planType: "PLAN ETERNO",
      planExpiry: farFuture,
      isInvisible: true, // Propiedad para ocultar en listas
      isPaused: false,
      createdAt: new Date().toISOString(),
      country: "Global",
      phone: "000",
      isProfesor: false,
      isPartner: false,
    },
    {
      id: 9002,
      name: "Admin Beta (Inv)",
      email: "beta.inv@afulltrader.com",
      password: "login2024",
      role: "ALUMNO",
      planType: "PLAN ETERNO",
      planExpiry: farFuture,
      isInvisible: true,
      isPaused: false,
      createdAt: new Date().toISOString(),
      country: "Global",
      phone: "000",
      isProfesor: false,
      isPartner: false,
    },
    {
      id: 9003,
      name: "JC",
      email: "juancruz@afulltrader.com",
      password: "juan",
      role: "ALUMNO",
      planType: "PLAN ETERNO",
      planExpiry: farFuture,
      isInvisible: true,
      isPaused: false,
      createdAt: new Date().toISOString(),
      country: "Global",
      phone: "000",
      isProfesor: false,
      isPartner: false,
    },
  ];

  // 3. Insertar usuarios si no existen previamente
  invisibleUsers.forEach((newUser) => {
    const exists = platformData.users.some((u) => u.email === newUser.email);
    if (!exists) {
      platformData.users.push(newUser);
      console.log(`✅ Usuario creado: ${newUser.email}`);
    } else {
      console.warn(`⚠️ El usuario ${newUser.email} ya existe.`);
    }
  });

  // 4. Guardar cambios en el LocalStorage
  localStorage.setItem(storageKey, JSON.stringify(platformData));
})();
