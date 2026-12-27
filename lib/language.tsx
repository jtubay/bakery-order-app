"use client";

import { useSyncExternalStore } from "react";

const spanish: Record<string, string> = {
  "Staff": "Personal",
  "Employee clock": "Reloj de empleados",
  "Time tracking": "Control de horas",
  "Manager reports": "Informes de gerencia",
  "Check status": "Consultar estado",
  "Clock in": "Marcar entrada",
  "Clock out": "Marcar salida",
  "Start paid break": "Iniciar descanso pagado",
  "Start unpaid meal": "Iniciar comida no pagada",
  "End break": "Terminar descanso",
  "Save employee": "Guardar empleado",
  "Correct shift": "Corregir turno",
  "Reason": "Motivo",
  "Before": "Antes",
  "After": "Después",
  "Enter your employee code and PIN": "Ingresa tu código de empleado y PIN",
  "Employee code": "Código de empleado",
  "PIN (6–8 digits)": "PIN (6–8 dígitos)",
  "End your break before clocking out. Breaks shorter than 30 minutes are counted as paid.": "Termina tu descanso antes de marcar salida. Los descansos de menos de 30 minutos se cuentan como pagados.",
  "Clocked in": "Entrada registrada",
  "Clocked out": "Salida registrada",
  "On break": "En descanso",
  "Manager sign in": "Acceso de gerente",
  "Manager code": "Código de gerente",
  "Manager password": "Contraseña de gerente",
  "Week starting Monday": "Semana desde el lunes",
  "Sign in": "Iniciar sesión",
  "Sign out": "Cerrar sesión",
  "Weekly hours": "Horas semanales",
  "Load week": "Cargar semana",
  "Export payroll CSV": "Exportar nómina CSV",
  "Monday–Sunday, Charlotte time. Estimated gross pay excludes taxes and tips.": "Lunes a domingo, hora de Charlotte. El pago bruto estimado no incluye impuestos ni propinas.",
  "Close open shifts before exporting.": "Cierra los turnos abiertos antes de exportar.",
  "Employee": "Empleado",
  "Regular hours": "Horas regulares",
  "Overtime hours": "Horas extra",
  "Total hours": "Horas totales",
  "Estimated gross": "Bruto estimado",
  "Open shift": "Turno abierto",
  "Employees": "Empleados",
  "Active": "Activo",
  "Inactive": "Inactivo",
  "Edit employee": "Editar empleado",
  "Add missing shift": "Agregar turno faltante",
  "Employee name": "Nombre del empleado",
  "New PIN (blank keeps existing)": "Nuevo PIN (vacío conserva el actual)",
  "Hourly rate ($)": "Tarifa por hora ($)",
  "Clear": "Limpiar",
  "Timecards": "Tarjetas de tiempo",
  "No shifts this week.": "No hay turnos esta semana.",
  "Paid break": "Descanso pagado",
  "Meal break": "Descanso para comida",
  "Enter timestamps with an explicit offset, for example 2026-12-27T08:00:00-05:00 (Charlotte winter).": "Ingresa fechas y horas con zona explícita, por ejemplo 2026-12-27T08:00:00-05:00 (invierno en Charlotte).",
  "Break start": "Inicio del descanso",
  "Break end": "Fin del descanso",
  "Remove break": "Quitar descanso",
  "Add break": "Agregar descanso",
  "Save correction": "Guardar corrección",
  "Audit history": "Historial de auditoría",
  "No activity this week.": "No hay actividad esta semana.",
  "Employee saved.": "Empleado guardado.",
  "Shift saved.": "Turno guardado.",
  "Invalid credentials.": "Credenciales incorrectas.",
  "Too many attempts. Try again in 10 minutes.": "Demasiados intentos. Intenta en 10 minutos.",
  "Invalid shift action.": "Acción de turno no válida.",
  "Invalid employee details.": "Datos de empleado no válidos.",
  "Close the open shift first.": "Cierra primero el turno abierto.",
  "A correction reason is required.": "Se requiere un motivo de corrección.",
  "Shift changed. Reload the report.": "El turno cambió. Vuelve a cargar el informe.",
  "Invalid shift times.": "Horas de turno no válidas.",
  "Shift overlaps another shift.": "El turno se superpone con otro turno.",
  "Choose a Monday.": "Elige un lunes.",
  "Invalid request.": "Solicitud no válida.",
  "Invalid credentials or request.": "Credenciales o solicitud no válidas.",
  "Time tracking is not configured.": "El control de horas no está configurado.",
  "Unable to process time tracking request.": "No se pudo procesar la solicitud de control de horas.",

  "Today": "Hoy",
  "Tomorrow": "Mañana",
  "Calendar": "Calendario",
  "Orders": "Pedidos",
  "New order": "Nuevo pedido",
  "Today at the bakery": "Hoy en la panadería",
  "Today's pickups": "Entregas de hoy",
  "Overdue pickups": "Entregas atrasadas",
  "No pickups scheduled today.": "No hay entregas programadas para hoy.",
  "Total Orders": "Total de pedidos",
  "For today": "Para hoy",
  "Due": "Pendiente",
  "Done": "Listo",
  "Outstanding": "Saldo pendiente",
  "Balance due": "Por cobrar",
  "Daily order summary": "Resumen diario de pedidos",
  "Search orders": "Buscar pedidos",
  "Search name, order or phone": "Buscar por nombre, pedido o teléfono",
  "Filter status": "Filtrar por estado",
  "All orders": "Todos los pedidos",
  "Not completed": "Pendientes",
  "Completed": "Completado",
  "Overdue": "Atrasado",
  "Due today": "Para hoy",
  "Upcoming": "Próximo",
  "order": "pedido",
  "orders": "pedidos",
  "No matching orders.": "No se encontraron pedidos.",
  "Loading orders…": "Cargando pedidos…",
  "Loading order…": "Cargando pedido…",
  "Loading…": "Cargando…",
  "Order not found.": "No se encontró el pedido.",
  "Back to orders": "Volver a pedidos",
  "Status": "Estado",
  "Reopen order": "Reabrir pedido",
  "Mark completed": "Marcar como completado",
  "Status updated.": "Estado actualizado.",
  "Unable to update.": "No se pudo actualizar el pedido.",
  "Balance": "Saldo",
  "View / edit": "Ver o editar",
  "Pickup calendar": "Calendario de entregas",
  "Previous month": "Mes anterior",
  "Next month": "Mes siguiente",
  "Pickups": "Entregas",
  "No pickups scheduled.": "No hay entregas programadas.",
  "Customer name": "Nombre del cliente",
  "Phone": "Teléfono",
  "Email (optional)": "Correo electrónico (opcional)",
  "Order name": "Nombre del pedido",
  "Order description": "Descripción del pedido",
  "Pickup date": "Fecha de entrega",
  "Pickup time (Charlotte)": "Hora de entrega (Charlotte)",
  "Total price ($)": "Precio total ($)",
  "Amount paid ($)": "Monto pagado ($)",
  "Cake size": "Tamaño del pastel",
  "Select a size": "Selecciona un tamaño",
  "Custom size": "Tamaño personalizado",
  "Cake flavor": "Sabor del pastel",
  "Bake list": "Lista de pasteles para hornear",
  "From": "Desde",
  "Through": "Hasta",
  "Print bake list": "Imprimir lista",
  "Size": "Tamaño",
  "Flavor": "Sabor",
  "Not specified": "Sin especificar",
  "Choose an end date on or after the start date.": "Elige una fecha final igual o posterior a la fecha inicial.",
  "Saving…": "Guardando…",
  "Save changes": "Guardar cambios",
  "Create order": "Crear pedido",
  "Unable to save order.": "No se pudo guardar el pedido.",
  "Enter a valid non-negative dollar amount (up to two decimals).": "Ingresa un monto válido en dólares con hasta dos decimales.",
  "Amount is too large.": "El monto es demasiado alto.",
  "Amount paid cannot exceed total price.": "El monto pagado no puede superar el precio total.",
  "Unable to load shared orders. Refresh the page to retry.": "No se pudieron cargar los pedidos compartidos. Actualiza la página para volver a intentar.",
  "Saved orders could not be read. Do not overwrite your browser data.": "No se pudieron leer los pedidos guardados. Conserva los datos del navegador.",
  "Unable to save the shared order.": "No se pudo guardar el pedido compartido.",
  "This order already exists. Reopen it before saving.": "Este pedido ya existe. Vuelve a abrirlo antes de guardar.",
  "Order changed. Reopen it before saving.": "El pedido cambió. Vuelve a abrirlo antes de guardar.",
  "Delete order": "Eliminar pedido",
  "Cancel": "Cancelar",
  "Delete this order permanently?": "¿Eliminar este pedido de forma permanente?",
  "Deleting…": "Eliminando…",
  "Unable to delete order.": "No se pudo eliminar el pedido.",
  "Order changed or was deleted. Refresh and try again.": "El pedido cambió o fue eliminado. Actualiza la página y vuelve a intentar.",
  "Design photo (optional)": "Foto del diseño (opcional)",
  "Choose photo": "Elegir foto",
  "Replace photo": "Cambiar foto",
  "Remove photo": "Quitar foto",
  "Loading photo…": "Cargando foto…",
  "Unable to load the photo.": "No se pudo cargar la foto.",
  "Preparing photo…": "Preparando foto…",
  "Order design reference": "Foto de referencia del diseño",
  "Choose a JPG, PNG, or WebP photo up to 15 MB.": "Elige una foto JPG, PNG o WebP de hasta 15 MB.",
  "Unable to prepare this photo.": "No se pudo preparar esta foto.",
  "Photo storage is unavailable.": "El almacenamiento de fotos no está disponible.",
  "Phone or tablet storage is full. Try a smaller photo or use shared storage.": "El almacenamiento del dispositivo está lleno. Prueba con una foto más pequeña o usa el almacenamiento compartido.",
};

const key = "bakery-language";
const event = "bakery-language-change";
let fallback: "en" | "es" = "en";

function subscribe(listener: () => void) {
  window.addEventListener(event, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(event, listener);
    window.removeEventListener("storage", listener);
  };
}

function readLanguage() {
  try {
    return localStorage.getItem(key) === "es" ? "es" : "en";
  } catch {
    return fallback;
  }
}

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, readLanguage, () => "en");
  return {
    language,
    locale: language === "es" ? "es-US" : "en-US",
    t: (label: string) => language === "es" ? spanish[label] ?? label : label,
  };
}

export function setLanguage(language: "en" | "es") {
  fallback = language;
  try {
    localStorage.setItem(key, language);
  } catch {
    // Keep the selection available for this session.
  }
  window.dispatchEvent(new Event(event));
}
