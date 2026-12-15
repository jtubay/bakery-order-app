"use client";

import { useSyncExternalStore } from "react";

const spanish: Record<string, string> = {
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
  "Only pending orders can be deleted.": "Solo se pueden eliminar pedidos pendientes.",
  "Order is no longer pending or has changed. Refresh and try again.": "El pedido ya no está pendiente o ha cambiado. Actualiza la página y vuelve a intentar.",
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
