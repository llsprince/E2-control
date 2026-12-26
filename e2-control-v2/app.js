const UUID = {
  batteryService: "0000180f-0000-1000-8000-00805f9b34fb",
  batteryLevel: "00002a19-0000-1000-8000-00805f9b34fb",
  uartService: "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
  uartNotify: "6e400003-b5a3-f393-e0a9-e50e24dcca9e",
  uartWrite: "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
};

const state = {
  device: null, server: null, services: [], characteristics: [],
  frames: 0, notifications: 0, startedAt: null, lastActivity: null,
  lastError: null, batteryPercent: null, rawFrames: [], deferredInstall: null
};
const $ = id => document.getElementById(id);
const now = () => new Date().toISOString();
const time = () => new Date().toLocaleTimeString("fr-FR");
function setText(id, value) { const el = $(id); if (el) el.textContent = value; }
function updateStatus(connected) {
  $("pill").textContent = connected ? "● Connectée" : "● Déconnectée";
  $("pill").className = "pill" + (connected ? " ok" : "");
  $("connect").disabled = connected;
  $("disconnect").disabled = !connected;
  $("export").disabled = !state.device;
  setText("gatt", connected ? "Connecté" : "Déconnecté");
  if (!connected) setText("session", "—");
}
function activity() {
  state.lastActivity = now();
  setText("activity", time());
}
function reportError(error) {
  const message = error && (error.message || error.name) ? (error.name ? error.name + ": " : "") + (error.message || "") : String(error);
  state.lastError = message;
  setText("error", message.slice(0, 100));
  console.warn("E2 CONTROL:", error);
}
function hex(buffer) {
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, "0")).join(" ");
}
function appendFrame(buffer) {
  const record = { at: now(), hex: hex(buffer) };
  state.frames++;
  state.notifications++;
  state.rawFrames.unshift(record);
  state.rawFrames = state.rawFrames.slice(0, 100);
  setText("frames", String(state.frames));
  setText("notifies", String(state.notifications));
  const el = $("raw");
  el.textContent = state.rawFrames.slice(0, 18)
    .map(item => "[" + new Date(item.at).toLocaleTimeString("fr-FR") + "] " + item.hex)
    .join("\n");
  activity();
}
function updateBattery(value) {
  if (!value || value.byteLength < 1) return;
  const percent = value.getUint8(0);
  if (percent > 100) {
    reportError(new Error("Valeur de batterie standard hors plage : " + percent));
    return;
  }
  state.batteryPercent = percent;
  $("battery").innerHTML = percent + '<span class="unit"> %</span>';
  activity();
}
function propertyNames(properties) {
  return ["read", "write", "writeWithoutResponse", "notify", "indicate", "authenticatedSignedWrites"]
    .filter(name => properties[name]).join(", ") || "aucune propriété annoncée";
}
function friendlyError(error) {
  if (!error) return "Erreur inconnue";
  if (error.name === "NotFoundError") return "Sélection annulée ou appareil non trouvé.";
  if (error.name === "SecurityError") return "Autorisation Bluetooth refusée ou contexte HTTPS requis.";
  if (error.name === "NetworkError") return "Connexion GATT interrompue ou appareil hors portée.";
  if (error.name === "NotSupportedError") return "Fonction BLE non prise en charge par ce navigateur/appareil.";
  return error.message || error.name || String(error);
}
async function inspectCharacteristics(services) {
  const lines = [];
  state.characteristics = [];
  for (const service of services) {
    let chars = [];
    try { chars = await service.getCharacteristics(); }
    catch (error) { lines.push(service.uuid + " : caractéristiques non accessibles"); continue; }
    for (const characteristic of chars) {
      const item = {
        service: service.uuid,
        uuid: characteristic.uuid,
        properties: propertyNames(characteristic.properties)
      };
      state.characteristics.push(item);
      lines.push(item.service + "\n  " + item.uuid + "\n  " + item.properties);
    }
  }
  $("characteristics").textContent = lines.join("\n") || "Aucune caractéristique accessible.";
}
async function connect() {
  if (!window.isSecureContext) {
    reportError(new Error("HTTPS est obligatoire pour Web Bluetooth."));
    alert("Ouvre le site avec une adresse HTTPS.");
    return;
  }
  if (!navigator.bluetooth) {
    reportError(new Error("Web Bluetooth indisponible dans ce navigateur."));
    alert("Essaie Chrome ou Edge compatible sur Android, avec HTTPS.");
    return;
  }
  $("connect").disabled = true;
  try {
    state.device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [UUID.batteryService, UUID.uartService, "device_information"]
    });
    setText("device", state.device.name || "Appareil BLE sans nom");
    state.device.addEventListener("gattserverdisconnected", disconnected);
    state.server = await state.device.gatt.connect();
    state.startedAt = now();
    state.frames = 0;
    state.notifications = 0;
    state.rawFrames = [];
    setText("frames", "0");
    setText("notifies", "0");
    setText("raw", "En attente de notifications UART.");
    updateStatus(true);
    activity();

    state.services = await state.server.getPrimaryServices();
    setText("serviceCount", state.services.length + " services");
    $("services").textContent = state.services.map(service => service.uuid).join("\n") || "Aucun service visible.";
    await inspectCharacteristics(state.services);

    try {
      const batteryService = await state.server.getPrimaryService(UUID.batteryService);
      const batteryCharacteristic = await batteryService.getCharacteristic(UUID.batteryLevel);
      if (batteryCharacteristic.properties.read) {
        updateBattery(await batteryCharacteristic.readValue());
      }
      if (batteryCharacteristic.properties.notify || batteryCharacteristic.properties.indicate) {
        await batteryCharacteristic.startNotifications();
        batteryCharacteristic.addEventListener("characteristicvaluechanged", event => updateBattery(event.target.value));
      }
      setText("batstatus", "Accessible");
    } catch (error) {
      setText("batstatus", "Non exposée / inaccessible");
    }

    try {
      const uart = await state.server.getPrimaryService(UUID.uartService);
      setText("uartstatus", "Présent");
      const notify = await uart.getCharacteristic(UUID.uartNotify);
      if (notify.properties.notify || notify.properties.indicate) {
        await notify.startNotifications();
        notify.addEventListener("characteristicvaluechanged", event => appendFrame(event.target.value.buffer));
        setText("uartstatus", "Présent · écoute active");
      } else {
        setText("uartstatus", "Présent · sans Notify");
      }
    } catch (error) {
      setText("uartstatus", "Absent / accès refusé");
    }
  } catch (error) {
    if (error.name !== "NotFoundError") reportError(error);
    updateStatus(false);
    if (error.name !== "NotFoundError") alert("Connexion impossible : " + friendlyError(error));
  } finally {
    $("connect").disabled = !!(state.server && state.server.connected);
  }
}
function disconnected() {
  state.server = null;
  updateStatus(false);
  setText("device", "Trottinette déconnectée");
  setText("uartstatus", "Déconnecté");
  setText("batstatus", "Déconnecté");
  setText("serviceCount", "—");
  setText("services", "Connexion terminée.");
  setText("characteristics", "Connexion terminée.");
}
function exportDiagnostic() {
  const report = {
    application: "E2 CONTROL V2",
    exportedAt: now(),
    mode: "read-only",
    deviceName: state.device ? state.device.name : null,
    connected: !!(state.server && state.server.connected),
    sessionStartedAt: state.startedAt,
    lastActivity: state.lastActivity,
    batteryPercent: state.batteryPercent,
    serviceUUIDs: state.services.map(service => service.uuid),
    characteristics: state.characteristics,
    notificationCount: state.notifications,
    receivedFrames: state.rawFrames,
    lastError: state.lastError,
    note: "Les trames UART sont brutes et non décodées. Aucune commande moteur n'a été envoyée."
  };
  const blob = new Blob([JSON.stringify(report, null, 2)], {type: "application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "e2-control-diagnostic-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
  a.click();
  URL.revokeObjectURL(url);
}
$("connect").addEventListener("click", connect);
$("disconnect").addEventListener("click", () => {
  if (state.device && state.device.gatt && state.device.gatt.connected) state.device.gatt.disconnect();
  else disconnected();
});
$("export").addEventListener("click", exportDiagnostic);
setText("secure", window.isSecureContext ? "HTTPS actif" : "HTTPS requis");
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(reportError));
}
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  state.deferredInstall = event;
  const button = $("install");
  button.hidden = false;
  button.addEventListener("click", async () => {
    if (!state.deferredInstall) return;
    state.deferredInstall.prompt();
    await state.deferredInstall.userChoice;
    state.deferredInstall = null;
    button.hidden = true;
  }, {once: true});
});
if (!window.isSecureContext) setText("gatt", "HTTPS requis");
