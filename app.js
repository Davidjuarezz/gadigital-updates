const {
  useState,
  useEffect,
  useRef,
  useCallback
} = React;

// ─── HELPERS ────────────────────────────────────────────────────────────────
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const ars = n => new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0
}).format(n || 0);
const today = () => new Date().toLocaleDateString("es-AR");

// Format with small decimals: returns JSX-compatible string with sup decimals
// Usage: fmtARS(1234.56) → "$ 1.234" (no decimals for ARS - always whole numbers)
// Usage: fmtUSD(56.78) → JSX with "56" big and ".78" small
const fmtUSDParts = n => {
  const num = parseFloat(n || 0);
  const whole = Math.floor(num);
  const dec = Math.round((num - whole) * 100);
  const wholeStr = whole.toLocaleString("es-AR");
  const decStr = dec.toString().padStart(2, "0");
  return {
    whole: wholeStr,
    dec: decStr
  };
};

// ─── FMT USD COMPONENT ───────────────────────────────────────────────────────
const FmtUSD = ({
  n,
  size = 16,
  color = "inherit"
}) => {
  const {
    whole,
    dec
  } = fmtUSDParts(n);
  return /*#__PURE__*/React.createElement("span", {
    style: {
      color,
      fontFamily: "'Sora',sans-serif"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: size,
      fontWeight: 800
    }
  }, "U$D ", whole), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: size * 0.65,
      fontWeight: 600,
      opacity: 0.75
    }
  }, ".", dec));
};
const FmtARS = ({
  n,
  size = 16,
  color = "inherit"
}) => /*#__PURE__*/React.createElement("span", {
  style: {
    color,
    fontFamily: "'Sora',sans-serif",
    fontSize: size,
    fontWeight: 800
  }
}, ars(n));
const FIREBASE_CFG = {
  apiKey: "AIzaSyAYqEGv6dQPAQVdHYJh2ug3HLqL1TDOClc",
  authDomain: "gadigital-a51cc.firebaseapp.com",
  databaseURL: "https://gadigital-a51cc-default-rtdb.firebaseio.com",
  projectId: "gadigital-a51cc",
  storageBucket: "gadigital-a51cc.firebasestorage.app",
  messagingSenderId: "326069780447",
  appId: "1:326069780447:web:044c60a18122090113ce6a"
};
const AUTH_KEY = "gadigital_authed_v2";
const PW_KEY = "gadigital_pwhash_v2";
const loadCfg = () => FIREBASE_CFG;
const saveCfg = () => {};
const loadAuthed = () => {
  try {
    return localStorage.getItem(AUTH_KEY) === "1";
  } catch {
    return false;
  }
};
const saveAuthed = () => {
  try {
    localStorage.setItem(AUTH_KEY, "1");
  } catch {}
};
const clearAuthed = () => {
  try {
    localStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(PW_KEY);
  } catch {}
};
const loadPwHash = () => {
  try {
    return localStorage.getItem(PW_KEY) || null;
  } catch {
    return null;
  }
};
const savePwHash = h => {
  try {
    localStorage.setItem(PW_KEY, h);
  } catch {}
};

// Simple hash function for password comparison
const hashPassword = async password => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + "usaimports_salt_2024");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
};

// ─── FIREBASE DB HELPERS ─────────────────────────────────────────────────────
let _db = window._db || null; // use pre-initialized if available
const initDb = cfg => {
  try {
    if (window._db) {
      _db = window._db;
      return _db;
    }
    const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
    _db = firebase.database(app);
    window._db = _db;
    return _db;
  } catch (e) {
    console.error("Firebase init error:", e);
    return null;
  }
};
const toObj = arr => {
  if (!Array.isArray(arr) || arr.length === 0) return {};
  return arr.reduce((acc, item) => {
    if (item && item.id) acc[item.id] = item;
    return acc;
  }, {});
};
const toArr = v => {
  if (!v) return [];
  if (Array.isArray(v)) return v.filter(Boolean);
  return Object.values(v).filter(Boolean);
};
// ── Operaciones por item individual — nunca sobreescriben otros registros ──
const dbPutClient = function (c) {
  if (!_db || !c?.id) return;
  _db.ref("gadigital/appdata/clients/" + c.id).set(c);
};
const dbDelClient = function (id) {
  if (!_db || !id) return;
  _db.ref("gadigital/appdata/clients/" + id).remove();
};
const dbPutOrder = function (o) {
  if (!_db || !o?.id) return;
  _db.ref("gadigital/appdata/orders/" + o.id).set(o);
};
const dbDelOrder = function (id) {
  if (!_db || !id) return;
  _db.ref("gadigital/appdata/orders/" + id).remove();
};
const dbPutViaje = function (v) {
  if (!_db || !v?.id) return;
  _db.ref("gadigital/appdata/viajes/" + v.id).set(v);
};
const dbDelViaje = function (id) {
  if (!_db || !id) return;
  _db.ref("gadigital/appdata/viajes/" + id).remove();
};
const dbPutCatalogo = function (p) {
  if (!_db || !p?.id) return;
  _db.ref("gadigital/appdata/catalogo/" + p.id).set(p);
};
const dbDelCatalogo = function (id) {
  if (!_db || !id) return;
  _db.ref("gadigital/appdata/catalogo/" + id).remove();
};
// ── Escritura por diferencias: solo se escribe lo que cambió, campo por campo ──
// Así, si dos personas editan al mismo tiempo, sus cambios se suman y no se pisan.
const dbClean = function (v) {
  return v === undefined ? null : JSON.parse(JSON.stringify(v));
};
const flatDiff = function (a, b, base, out) {
  // Devuelve false si cambió la estructura (cantidad de elementos de una lista): ahí se reescribe el registro completo.
  var isObj = function (x) {
    return x !== null && typeof x === "object";
  };
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== b.length) return false;
  var keys = {};
  Object.keys(a || {}).forEach(function (k) {
    keys[k] = 1;
  });
  Object.keys(b || {}).forEach(function (k) {
    keys[k] = 1;
  });
  for (var k in keys) {
    var va = a ? a[k] : undefined,
      vb = b ? b[k] : undefined,
      path = base ? base + "/" + k : k;
    if (isObj(va) && isObj(vb)) {
      if (!flatDiff(va, vb, path, out)) return false;
    } else if (va !== vb) {
      out[path] = vb === undefined ? null : vb;
    }
  }
  return true;
};
const dbSyncDiff = function (coll, newArr, prevArr) {
  if (!_db) return;
  var prevMap = {};
  (prevArr || []).forEach(function (x) {
    prevMap[x.id] = x;
  });
  var newMap = {};
  (newArr || []).forEach(function (n) {
    if (!n || !n.id) return;
    newMap[n.id] = 1;
    var ref = _db.ref("gadigital/appdata/" + coll + "/" + n.id);
    var p = prevMap[n.id];
    if (!p) {
      ref.set(dbClean(n));
      return;
    }
    if (JSON.stringify(p) === JSON.stringify(n)) return;
    var out = {};
    if (flatDiff(p, n, "", out)) {
      if (Object.keys(out).length) ref.update(dbClean(out));
    } else ref.set(dbClean(n));
  });
  (prevArr || []).forEach(function (p) {
    if (p && p.id && !newMap[p.id]) _db.ref("gadigital/appdata/" + coll + "/" + p.id).remove();
  });
};
// Finanzas: se mezcla con lo que haya en la nube (por id) en vez de reemplazar todo
const mergeById = function (server, prev, now) {
  server = Array.isArray(server) ? server.filter(Boolean) : server && typeof server === 'object' ? Object.keys(server).map(function (k) {
    return server[k];
  }).filter(Boolean) : [];
  prev = prev || [];
  now = now || [];
  var prevMap = {},
    nowMap = {};
  prev.forEach(function (x) {
    prevMap[x.id] = x;
  });
  now.forEach(function (x) {
    nowMap[x.id] = x;
  });
  var out = server.filter(function (x) {
    return !(prevMap[x.id] && !nowMap[x.id]);
  });
  now.forEach(function (x) {
    var p = prevMap[x.id];
    if (p && JSON.stringify(p) === JSON.stringify(x)) return;
    var i = out.findIndex(function (y) {
      return y.id === x.id;
    });
    if (i >= 0) out[i] = x;else out.push(x);
  });
  return out;
};
const dbSaveFinanzasMerge = function (prev, now) {
  if (!_db) return;
  _db.ref("gadigital/appdata/finanzas").transaction(function (cur) {
    cur = cur || {};
    var res = Object.assign({}, cur);
    ["cuentas", "movimientos", "cierres", "gastos", "cierresGanancia", "parametros"].forEach(function (k) {
      res[k] = mergeById(cur[k], prev && prev[k], now && now[k]);
    });
    return dbClean(res);
  });
};
const dbSaveFinanzas = function (data) {
  if (!_db) return;
  _db.ref("gadigital/appdata/finanzas").set(data || {});
};
const dbSaveConfig = function (cfg) {
  if (!_db) return Promise.resolve();
  return _db.ref("gadigital/appdata/config").set(cfg || {});
};
const dbListenConfig = function (cb) {
  if (!_db) return function () {};
  var r = _db.ref("gadigital/appdata/config");
  r.on("value", function (s) {
    cb(s.val());
  });
  return function () {
    r.off("value");
  };
};
const dbListenFinanzas = function (cb) {
  if (!_db) return function () {};
  var r = _db.ref("gadigital/appdata/finanzas");
  r.on("value", function (s) {
    cb(s.val() || {
      cuentas: [],
      movimientos: [],
      cierres: []
    });
  });
  return function () {
    r.off("value");
  };
};
// ── Listeners por colección (child events para máxima granularidad) ────────
const dbListenClients = function (cb) {
  if (!_db) return function () {};
  var r = _db.ref("gadigital/appdata/clients");
  r.on("value", function (s) {
    cb(toArr(s.val()));
  });
  return function () {
    r.off("value");
  };
};
const dbListenOrders = function (cb) {
  if (!_db) return function () {};
  var r = _db.ref("gadigital/appdata/orders");
  r.on("value", function (s) {
    cb(toArr(s.val()));
  });
  return function () {
    r.off("value");
  };
};
const dbListenViajes = function (cb) {
  if (!_db) return function () {};
  var r = _db.ref("gadigital/appdata/viajes");
  r.on("value", function (s) {
    cb(toArr(s.val()));
  });
  return function () {
    r.off("value");
  };
};
const dbListenCatalogo = function (cb) {
  if (!_db) return function () {};
  var r = _db.ref("gadigital/appdata/catalogo");
  r.on("value", function (s) {
    cb(toArr(s.val()));
  });
  return function () {
    r.off("value");
  };
};

// ─── SETUP PASSWORD SCREEN ────────────────────────────────────────────────────
function SetupPasswordScreen({
  onDone
}) {
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const trySetup = async () => {
    if (!password) {
      setError("Elegí una contraseña");
      return;
    }
    if (password.length < 4) {
      setError("Mínimo 4 caracteres");
      return;
    }
    if (password !== password2) {
      setError("Las contraseñas no coinciden");
      return;
    }
    setLoading(true);
    const hash = await hashPassword(password);
    onDone(hash);
  };
  const i2 = {
    width: "100%",
    background: "#1e2235",
    border: "1.5px solid rgba(255,255,255,0.1)",
    borderRadius: 12,
    padding: "13px 16px",
    color: "#e2e8f0",
    fontFamily: "'Sora',sans-serif",
    fontSize: 14,
    outline: "none",
    boxSizing: "border-box",
    marginBottom: 12,
    textAlign: "center",
    letterSpacing: 3
  };
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("input", {
    type: "password",
    value: password,
    onChange: e => setPassword(e.target.value),
    placeholder: "Contraseña",
    style: i2,
    autoFocus: true
  }), /*#__PURE__*/React.createElement("input", {
    type: "password",
    value: password2,
    onChange: e => setPassword2(e.target.value),
    placeholder: "Repetir contraseña",
    style: i2,
    onKeyDown: e => e.key === "Enter" && trySetup()
  }), error && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#f87171",
      marginBottom: 12
    }
  }, error), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#94a3b8",
      marginBottom: 16
    }
  }, "Esta contraseña la van a usar vos y tu socia para entrar desde cualquier dispositivo."), /*#__PURE__*/React.createElement("button", {
    onClick: trySetup,
    disabled: loading,
    style: {
      width: "100%",
      padding: "13px",
      background: "linear-gradient(135deg,#a855f7,#7c3aed)",
      border: "none",
      borderRadius: 12,
      fontFamily: "'Sora',sans-serif",
      fontSize: 14,
      fontWeight: 700,
      color: "#fff",
      cursor: "pointer",
      opacity: loading ? 0.6 : 1
    }
  }, loading ? "Configurando..." : "✓ Crear contraseña y entrar"));
}

// ─── LOGIN SCREEN ─────────────────────────────────────────────────────────────
function LoginScreen({
  onLogin
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const tryLogin = async () => {
    if (!password) {
      setError("Ingresá la contraseña");
      return;
    }
    setLoading(true);
    setError("");
    const storedHash = loadPwHash();
    const hash = await hashPassword(password);
    if (hash === storedHash) {
      saveAuthed();
      onLogin(hash);
    } else {
      setError("Contraseña incorrecta");
      setLoading(false);
    }
  };
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      background: "#1a1d2e",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: "100%",
      maxWidth: 380,
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 44,
      marginBottom: 16
    }
  }, "🔐"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 22,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 6
    }
  }, "USA Imports"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      color: "#94a3b8",
      marginBottom: 32
    }
  }, "Ingresá tu contraseña para continuar"), /*#__PURE__*/React.createElement("input", {
    type: "password",
    value: password,
    onChange: e => setPassword(e.target.value),
    onKeyDown: e => e.key === "Enter" && tryLogin(),
    placeholder: "Contraseña",
    autoFocus: true,
    style: {
      width: "100%",
      background: "#1e2235",
      border: "1.5px solid rgba(255,255,255,0.1)",
      borderRadius: 12,
      padding: "13px 16px",
      color: "#e2e8f0",
      fontFamily: "'Sora',sans-serif",
      fontSize: 14,
      outline: "none",
      boxSizing: "border-box",
      marginBottom: 12,
      textAlign: "center",
      letterSpacing: 4
    }
  }), error && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#f87171",
      marginBottom: 12
    }
  }, error), /*#__PURE__*/React.createElement("button", {
    onClick: tryLogin,
    disabled: loading,
    style: {
      width: "100%",
      padding: "13px",
      background: "linear-gradient(135deg,#3b82f6,#2563eb)",
      border: "none",
      borderRadius: 12,
      ...s,
      fontSize: 14,
      fontWeight: 700,
      color: "#fff",
      cursor: "pointer",
      opacity: loading ? 0.6 : 1
    }
  }, loading ? "Verificando..." : "Entrar →")));
}

// ─── SETUP SCREEN ────────────────────────────────────────────────────────────
function SetupScreen({
  onConnect,
  asModal = false,
  onClose
}) {
  const [cfg, setCfg] = useState({
    apiKey: "",
    authDomain: "",
    databaseURL: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  });
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const fields = [["apiKey", "API Key"], ["authDomain", "Auth Domain"], ["databaseURL", "Database URL ⚠️"], ["projectId", "Project ID"], ["storageBucket", "Storage Bucket"], ["messagingSenderId", "Messaging Sender ID"], ["appId", "App ID"]];
  const tryConnect = async () => {
    if (!cfg.apiKey || !cfg.databaseURL || !cfg.projectId) {
      setError("Completá al menos: API Key, Database URL y Project ID");
      return;
    }
    if (!password) {
      setError("Elegí una contraseña para proteger tu app");
      return;
    }
    if (password !== password2) {
      setError("Las contraseñas no coinciden");
      return;
    }
    if (password.length < 4) {
      setError("La contraseña debe tener al menos 4 caracteres");
      return;
    }
    setLoading(true);
    setError("");
    try {
      // Wait for Firebase modules to be available
      await new Promise((resolve, reject) => {
        let attempts = 0;
        const check = () => {
          if (window._firebaseModules?.initializeApp) {
            resolve();
            return;
          }
          if (attempts++ > 40) {
            reject(new Error("Firebase no cargó. Revisá tu conexión a internet."));
            return;
          }
          setTimeout(check, 200);
        };
        check();
      });
      const pwHash = await hashPassword(password);
      initDb(cfg);
      saveCfg({
        ...cfg,
        pwHash
      });
      saveAuthed();
      onConnect(pwHash);
    } catch (e) {
      setError("Error al conectar: " + e.message);
      setLoading(false);
    }
  };
  const pasteJson = text => {
    try {
      const cleaned = text.replace(/.*?({[\s\S]*})/m, '$1');
      const parsed = JSON.parse(cleaned);
      const mapped = {
        apiKey: parsed.apiKey || "",
        authDomain: parsed.authDomain || "",
        databaseURL: parsed.databaseURL || "",
        projectId: parsed.projectId || "",
        storageBucket: parsed.storageBucket || "",
        messagingSenderId: parsed.messagingSenderId || "",
        appId: parsed.appId || ""
      };
      setCfg(mapped);
    } catch {/* not JSON, ignore */}
  };
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const inp2 = {
    width: "100%",
    background: "#1e2235",
    border: "1.5px solid rgba(255,255,255,0.1)",
    borderRadius: 10,
    padding: "10px 13px",
    color: "#e2e8f0",
    fontFamily: "'Sora',sans-serif",
    fontSize: 12,
    outline: "none",
    boxSizing: "border-box"
  };
  const inner = /*#__PURE__*/React.createElement("div", {
    style: {
      width: "100%",
      maxWidth: 520
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      marginBottom: 32
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 40,
      marginBottom: 12
    }
  }, "🔥"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 24,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 6
    }
  }, "Conectar a Firebase"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      color: "#94a3b8",
      lineHeight: 1.6
    }
  }, "Para sincronizar datos entre dispositivos necesitás conectar tu base de datos de Firebase.")), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "rgba(59,130,246,0.08)",
      border: "1px solid rgba(59,130,246,0.2)",
      borderRadius: 14,
      padding: 20,
      marginBottom: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      fontWeight: 700,
      color: "#60a5fa",
      marginBottom: 12,
      textTransform: "uppercase",
      letterSpacing: 0.8
    }
  }, "📋 Pasos para obtener tu configuración"), [["1", "Entrá a", "console.firebase.google.com", "https://console.firebase.google.com"], ["2", "Creá un proyecto nuevo (o usá uno existente)", "", ""], ["3", "En el proyecto → Realtime Database → Crear base de datos → elegí cualquier región → Modo de prueba", "", ""], ["4", "Volvé al inicio del proyecto → ícono </> (Web) → Registrar app → copiá el objeto firebaseConfig", "", ""]].map(([n, text, link, href]) => /*#__PURE__*/React.createElement("div", {
    key: n,
    style: {
      display: "flex",
      gap: 10,
      marginBottom: 10,
      alignItems: "flex-start"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 22,
      height: 22,
      borderRadius: "50%",
      background: "rgba(59,130,246,0.25)",
      color: "#60a5fa",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      ...s,
      fontSize: 11,
      fontWeight: 800,
      flexShrink: 0,
      marginTop: 1
    }
  }, n), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      lineHeight: 1.5
    }
  }, text, " ", link && /*#__PURE__*/React.createElement("a", {
    href: href,
    target: "_blank",
    style: {
      color: "#60a5fa"
    }
  }, link))))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s,
      fontSize: 11,
      color: "#94a3b8",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginBottom: 6,
      display: "block",
      fontWeight: 600
    }
  }, "Pegá el objeto firebaseConfig completo aquí (o completá campo por campo abajo)"), /*#__PURE__*/React.createElement("textarea", {
    rows: 4,
    placeholder: '{\n  apiKey: "AIza...",\n  databaseURL: "https://tu-proyecto-default-rtdb.firebaseio.com",\n  projectId: "tu-proyecto",\n  ...\n}',
    onChange: e => pasteJson(e.target.value),
    style: {
      ...inp2,
      resize: "vertical",
      fontSize: 11,
      fontFamily: "monospace",
      color: "#a5f3fc"
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 10,
      marginBottom: 20
    }
  }, fields.map(([key, label]) => /*#__PURE__*/React.createElement("div", {
    key: key,
    style: key === "databaseURL" ? {
      gridColumn: "1/-1"
    } : {}
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s,
      fontSize: 10,
      color: "#94a3b8",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginBottom: 4,
      display: "block",
      fontWeight: 600
    }
  }, label), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp2,
      borderColor: key === "databaseURL" ? "rgba(251,191,36,0.4)" : "rgba(255,255,255,0.1)"
    },
    value: cfg[key],
    onChange: e => setCfg(p => ({
      ...p,
      [key]: e.target.value
    })),
    placeholder: key === "databaseURL" ? "https://mi-proyecto-default-rtdb.firebaseio.com" : ""
  })))), error && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#f87171",
      background: "rgba(248,113,113,0.1)",
      border: "1px solid rgba(248,113,113,0.2)",
      borderRadius: 10,
      padding: "10px 14px",
      marginBottom: 16
    }
  }, error), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "rgba(34,197,94,0.06)",
      border: "1px solid rgba(34,197,94,0.2)",
      borderRadius: 14,
      padding: 16,
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      fontWeight: 700,
      color: "#4ade80",
      marginBottom: 12,
      textTransform: "uppercase",
      letterSpacing: 0.8
    }
  }, "🔒 Elegí una contraseña para tu app"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s,
      fontSize: 10,
      color: "#94a3b8",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginBottom: 4,
      display: "block",
      fontWeight: 600
    }
  }, "Contraseña"), /*#__PURE__*/React.createElement("input", {
    type: "password",
    style: inp2,
    value: password,
    onChange: e => setPassword(e.target.value),
    placeholder: "Mínimo 4 caracteres"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: {
      ...s,
      fontSize: 10,
      color: "#94a3b8",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      marginBottom: 4,
      display: "block",
      fontWeight: 600
    }
  }, "Repetir contraseña"), /*#__PURE__*/React.createElement("input", {
    type: "password",
    style: inp2,
    value: password2,
    onChange: e => setPassword2(e.target.value),
    placeholder: "Repetir"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      color: "#94a3b8",
      marginTop: 8
    }
  }, "Esta contraseña la van a necesitar vos y tu socia cada vez que abran la app en un dispositivo nuevo.")), /*#__PURE__*/React.createElement("button", {
    onClick: tryConnect,
    disabled: loading,
    style: {
      width: "100%",
      padding: "14px",
      background: "linear-gradient(135deg,#f59e0b,#d97706)",
      border: "none",
      borderRadius: 12,
      ...s,
      fontSize: 14,
      fontWeight: 800,
      color: "#1c1917",
      cursor: "pointer",
      opacity: loading ? 0.6 : 1
    }
  }, loading ? "Conectando..." : "🔗 Conectar y guardar configuración"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      color: "#94a3b8",
      textAlign: "center",
      marginTop: 12,
      lineHeight: 1.5
    }
  }, "La configuración se guarda en este navegador. La próxima vez que abras el archivo, se conectará automáticamente."));
  if (asModal) return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.8)",
      backdropFilter: "blur(4px)",
      zIndex: 500,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      overflowY: "auto"
    },
    onClick: e => e.target === e.currentTarget && onClose()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 22,
      padding: 28,
      width: "100%",
      maxWidth: 540,
      maxHeight: "90vh",
      overflowY: "auto",
      boxShadow: "0 24px 60px rgba(0,0,0,0.7)",
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      position: "absolute",
      top: 16,
      right: 16,
      background: "rgba(255,255,255,0.07)",
      border: "none",
      borderRadius: 8,
      width: 32,
      height: 32,
      cursor: "pointer",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 18
    }
  }, "✕"), inner));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      background: "#1a1d2e",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20
    }
  }, inner);
}

// ─── ICONS ──────────────────────────────────────────────────────────────────
const Icon = ({
  name,
  size = 16
}) => {
  const icons = {
    plus: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5"
    }, /*#__PURE__*/React.createElement("line", {
      x1: "12",
      y1: "5",
      x2: "12",
      y2: "19"
    }), /*#__PURE__*/React.createElement("line", {
      x1: "5",
      y1: "12",
      x2: "19",
      y2: "12"
    })),
    trash: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("polyline", {
      points: "3,6 5,6 21,6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M19,6l-1,14H6L5,6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10,11v6M14,11v6"
    })),
    edit: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M11,4H4a2,2,0,0,0-2,2v14a2,2,0,0,0,2,2H18a2,2,0,0,0,2-2v-7"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M18.5,2.5a2.121,2.121,0,0,1,3,3L12,15l-4,1,1-4Z"
    })),
    check: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5"
    }, /*#__PURE__*/React.createElement("polyline", {
      points: "20,6 9,17 4,12"
    })),
    x: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5"
    }, /*#__PURE__*/React.createElement("line", {
      x1: "18",
      y1: "6",
      x2: "6",
      y2: "18"
    }), /*#__PURE__*/React.createElement("line", {
      x1: "6",
      y1: "6",
      x2: "18",
      y2: "18"
    })),
    user: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M20,21v-2a4,4,0,0,0-4-4H8a4,4,0,0,0-4,4v2"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "12",
      cy: "7",
      r: "4"
    })),
    bag: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M6,2L3,6v14a2,2,0,0,0,2,2H19a2,2,0,0,0,2-2V6L18,2Z"
    }), /*#__PURE__*/React.createElement("line", {
      x1: "3",
      y1: "6",
      x2: "21",
      y2: "6"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M16,10a4,4,0,0,1-8,0"
    })),
    back: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2.5"
    }, /*#__PURE__*/React.createElement("polyline", {
      points: "15,18 9,12 15,6"
    })),
    search: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("circle", {
      cx: "11",
      cy: "11",
      r: "8"
    }), /*#__PURE__*/React.createElement("line", {
      x1: "21",
      y1: "21",
      x2: "16.65",
      y2: "16.65"
    })),
    dollar: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("line", {
      x1: "12",
      y1: "1",
      x2: "12",
      y2: "23"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M17,5H9.5a3.5,3.5,0,0,0,0,7h5a3.5,3.5,0,0,1,0,7H6"
    })),
    print: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("polyline", {
      points: "6,9 6,2 18,2 18,9"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M6,18H4a2,2,0,0,1-2-2V11a2,2,0,0,1,2-2H20a2,2,0,0,1,2,2v5a2,2,0,0,1-2,2H18"
    }), /*#__PURE__*/React.createElement("rect", {
      x: "6",
      y: "14",
      width: "12",
      height: "8"
    })),
    image: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("rect", {
      x: "3",
      y: "3",
      width: "18",
      height: "18",
      rx: "2"
    }), /*#__PURE__*/React.createElement("circle", {
      cx: "8.5",
      cy: "8.5",
      r: "1.5"
    }), /*#__PURE__*/React.createElement("polyline", {
      points: "21,15 16,10 5,21"
    })),
    link: /*#__PURE__*/React.createElement("svg", {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M10,13a5,5,0,0,0,7.54.54l3-3a5,5,0,0,0-7.07-7.07l-1.72,1.71"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M14,11a5,5,0,0,0-7.54-.54l-3,3a5,5,0,0,0,7.07,7.07l1.71-1.71"
    }))
  };
  return icons[name] || null;
};

// ─── SHARED STYLES ───────────────────────────────────────────────────────────
const inp = {
  width: "100%",
  background: "#1e2235",
  border: "1.5px solid rgba(255,255,255,0.1)",
  borderRadius: 10,
  padding: "11px 13px",
  color: "#e2e8f0",
  fontFamily: "'Sora',sans-serif",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box"
};
const lbl = {
  fontFamily: "'Sora',sans-serif",
  fontSize: 11,
  color: "#94a3b8",
  letterSpacing: 0.9,
  textTransform: "uppercase",
  marginBottom: 5,
  display: "block",
  fontWeight: 600
};
const Btn = ({
  onClick,
  children,
  variant = "primary",
  small = false,
  disabled = false,
  style: sx = {}
}) => {
  const v = {
    primary: {
      background: "linear-gradient(135deg,#3b82f6,#2563eb)",
      color: "#fff",
      border: "none"
    },
    ghost: {
      background: "#1e2235",
      color: "#94a3b8",
      border: "1px solid #2a2d3e"
    },
    danger: {
      background: "rgba(239,68,68,0.12)",
      color: "#f87171",
      border: "1px solid rgba(239,68,68,0.2)"
    },
    success: {
      background: "rgba(34,197,94,0.15)",
      color: "#4ade80",
      border: "1px solid rgba(34,197,94,0.25)"
    },
    amber: {
      background: "linear-gradient(135deg,#f59e0b,#d97706)",
      color: "#1c1917",
      border: "none"
    },
    teal: {
      background: "linear-gradient(135deg,#0d9488,#0f766e)",
      color: "#fff",
      border: "none"
    }
  };
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    disabled: disabled,
    style: {
      ...v[variant],
      borderRadius: 10,
      padding: small ? "7px 14px" : "11px 20px",
      fontFamily: "'Sora',sans-serif",
      fontSize: small ? 12 : 13,
      fontWeight: 700,
      cursor: disabled ? "default" : "pointer",
      opacity: disabled ? 0.4 : 1,
      display: "inline-flex",
      alignItems: "center",
      gap: 6,
      transition: "opacity .15s",
      ...sx
    }
  }, children);
};
const StatCard = ({
  label,
  value,
  color = "#3b82f6",
  icon
}) => /*#__PURE__*/React.createElement("div", {
  style: {
    background: "#1a1d2e",
    borderRadius: 12,
    padding: "12px 14px",
    border: `1px solid ${color}22`
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    marginBottom: 5
  }
}, /*#__PURE__*/React.createElement("div", {
  style: {
    width: 22,
    height: 22,
    borderRadius: 6,
    background: `${color}22`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color
  }
}, icon), /*#__PURE__*/React.createElement("span", {
  style: {
    fontFamily: "'Sora',sans-serif",
    fontSize: 9,
    color: "#94a3b8",
    letterSpacing: 1,
    textTransform: "uppercase",
    fontWeight: 600
  }
}, label)), /*#__PURE__*/React.createElement("div", {
  style: {
    fontFamily: "'Sora',sans-serif",
    fontSize: 16,
    color,
    fontWeight: 800,
    lineHeight: 1.2
  }
}, value));

// ─── TOAST ───────────────────────────────────────────────────────────────────
function Toast({
  msg,
  type = "ok",
  onClose
}) {
  useEffect(() => {
    const t = setTimeout(onClose, 2800);
    return () => clearTimeout(t);
  }, []);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      bottom: 24,
      left: "50%",
      transform: "translateX(-50%)",
      background: type === "ok" ? "#166534" : "#7f1d1d",
      border: `1px solid ${type === "ok" ? "#16a34a" : "#dc2626"}`,
      color: "#fff",
      padding: "11px 22px",
      borderRadius: 40,
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 600,
      boxShadow: "0 8px 28px rgba(0,0,0,0.5)",
      zIndex: 9999,
      whiteSpace: "nowrap"
    }
  }, msg);
}

// ─── MODAL ───────────────────────────────────────────────────────────────────
function Modal({
  title,
  onClose,
  children,
  wide = false,
  lockBackdrop = false
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.75)",
      backdropFilter: "blur(4px)",
      zIndex: 500,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20
    },
    onClick: e => !lockBackdrop && e.target === e.currentTarget && onClose()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 22,
      padding: 28,
      width: "100%",
      maxWidth: wide ? 580 : 460,
      maxHeight: "88vh",
      overflowY: "auto",
      boxShadow: "0 24px 60px rgba(0,0,0,0.6)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 22
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 18,
      color: "#e2e8f0",
      margin: 0,
      fontWeight: 700
    }
  }, title), /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      background: "rgba(255,255,255,0.07)",
      border: "none",
      borderRadius: 8,
      width: 32,
      height: 32,
      cursor: "pointer",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "x",
    size: 15
  }))), children));
}

// ─── REMITO MODAL ────────────────────────────────────────────────────────────
function RemitoModal({
  client,
  orders,
  onClose
}) {
  const [soloLlegados, setSoloLlegados] = useState(false);
  const fmt = n => new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  }).format(n || 0);
  const fmtUSD = n => `U$D ${parseFloat(n || 0).toLocaleString("es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })}`;
  const clientOrders = orders.filter(o => o.clientId === client.id && o.status !== "cancelado");
  const allItems = clientOrders.flatMap(o => o.items.map(i => ({
    ...i,
    date: o.date,
    status: o.status
  })));
  const filteredItems = soloLlegados ? allItems.filter(i => i.llegado || i.mostrarRemito) : allItems;

  // Separate ARS and USD items
  const itemsARS = filteredItems.filter(i => i.priceUSD == null);
  const itemsUSD = filteredItems.filter(i => i.priceUSD != null);
  const hasARS = itemsARS.length > 0;
  const hasUSD = itemsUSD.length > 0;
  const hasMixed = hasARS && hasUSD;

  // ARS totals (items priced in ARS)
  const totalPedidoARS = itemsARS.reduce((a, i) => a + i.price, 0);
  const totalReservaARS = itemsARS.reduce((a, i) => a + i.reserva, 0);
  const totalSaldoARS = itemsARS.reduce((a, i) => a + (i.pagado ? 0 : i.price - i.reserva), 0);

  // USD totals (items priced in USD)
  const totalPedidoUSD = itemsUSD.reduce((a, i) => a + (i.priceUSD || 0), 0);
  const totalReservaUSD = itemsUSD.reduce((a, i) => a + (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD), 0);
  const totalSaldoUSD = itemsUSD.reduce((a, i) => a + (i.pagado ? 0 : (i.priceUSD || 0) - (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD)), 0);

  // Legacy totals for single-currency (all ARS)
  const totalPedido = filteredItems.reduce((a, i) => a + i.price, 0);
  const totalReserva = filteredItems.reduce((a, i) => a + i.reserva, 0);
  const totalSaldo = filteredItems.reduce((a, i) => a + (i.pagado ? 0 : i.price - i.reserva), 0);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.8)",
      backdropFilter: "blur(6px)",
      zIndex: 600,
      display: "flex",
      alignItems: "flex-start",
      justifyContent: "center",
      padding: "20px",
      overflowY: "auto"
    }
  }, /*#__PURE__*/React.createElement("div", {
    id: "remito-print",
    style: {
      background: "#1a1d2e",
      borderRadius: 16,
      padding: "32px 36px",
      width: "100%",
      maxWidth: 720,
      color: "#111",
      fontFamily: "'Segoe UI',Arial,sans-serif",
      fontSize: 13,
      boxShadow: "0 32px 80px rgba(0,0,0,0.5)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 4,
      marginBottom: 24,
      background: "#2a2d3e",
      borderRadius: 10,
      padding: 4
    }
  }, [["📋 Todos los productos", false], ["✈️ En ARG", true]].map(([label, val]) => /*#__PURE__*/React.createElement("button", {
    key: String(val),
    onClick: () => setSoloLlegados(val),
    style: {
      flex: 1,
      padding: "8px 10px",
      borderRadius: 7,
      border: "none",
      cursor: "pointer",
      background: soloLlegados === val ? "#1d4ed8" : "transparent",
      color: soloLlegados === val ? "#fff" : "#6b7280",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      transition: "all .15s"
    }
  }, label))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
      paddingBottom: 16,
      borderBottom: "2px solid #1d4ed8"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 24,
      fontWeight: 800,
      color: "#1d4ed8",
      letterSpacing: "-0.5px"
    }
  }, "Ga", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#a855f7"
    }
  }, "Digital")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "#6b7280",
      letterSpacing: 1,
      textTransform: "uppercase",
      marginTop: 3
    }
  }, "Remito de compra")), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      color: "#6b7280"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 700,
      color: "#111"
    }
  }, "Fecha: ", today()))), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 8,
      padding: "14px 18px",
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 18,
      fontWeight: 800,
      color: "#111"
    }
  }, client.name), client.note && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "#6b7280",
      marginTop: 4
    }
  }, client.note)), filteredItems.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "30px",
      color: "#9ca3af",
      fontSize: 14
    }
  }, soloLlegados ? "Ningún producto marcado como llegado o para mostrar en remito." : "Sin productos para mostrar.") : /*#__PURE__*/React.createElement("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse",
      marginBottom: 22
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Producto", "Fecha", "Precio", "Reserva", "Saldo", "Estado"].map((h, i) => /*#__PURE__*/React.createElement("th", {
    key: h,
    style: {
      background: "#1d4ed8",
      color: "#fff",
      padding: "9px 10px",
      fontSize: 11,
      textAlign: i >= 2 ? "right" : i === 5 ? "center" : "left",
      letterSpacing: 0.5,
      textTransform: "uppercase"
    }
  }, h)))), /*#__PURE__*/React.createElement("tbody", null, filteredItems.map((item, idx) => /*#__PURE__*/React.createElement("tr", {
    key: item.id,
    style: {
      background: idx % 2 === 1 ? "#0f1117" : "#1a1d2e"
    }
  }, /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, item.desc, item.llegado && /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 6,
      fontSize: 10,
      color: "#d97706",
      fontWeight: 700
    }
  }, "✈️")), item.mostrarRemito && !item.llegado && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "#7c3aed",
      fontWeight: 600,
      marginTop: 2
    }
  }, "⏳ Aún no llegó a Argentina")), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      color: "#6b7280"
    }
  }, item.date), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      textAlign: "right"
    }
  }, item.priceUSD != null ? fmtUSD(item.priceUSD) : fmt(item.price)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      textAlign: "right",
      color: "#16a34a",
      fontWeight: 600
    }
  }, item.reservaUSD != null ? fmtUSD(item.reservaUSD) : fmt(item.reserva)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      textAlign: "right",
      color: item.pagado ? "#16a34a" : "#dc2626",
      fontWeight: 700
    }
  }, item.pagado ? "✓ PAGADO" : item.priceUSD != null ? fmtUSD((item.priceUSD || 0) - (item.reservaUSD != null ? item.reservaUSD : item.reserva / ARS_TO_USD)) : fmt(item.price - item.reserva)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 11,
      textAlign: "center",
      color: item.pagado ? "#16a34a" : item.llegado ? "#d97706" : item.mostrarRemito ? "#7c3aed" : "#6b7280",
      fontWeight: 600
    }
  }, item.pagado ? "Pagado" : item.llegado ? "Llegó" : item.mostrarRemito ? "Sin llegar" : "Pend."))))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 24
    }
  }, hasUSD && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#f0fdf4",
      border: "1px solid #bbf7d0",
      borderRadius: 8,
      padding: "14px 18px",
      marginBottom: hasARS ? 10 : 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      fontWeight: 700,
      color: "#15803d",
      letterSpacing: 1,
      textTransform: "uppercase",
      marginBottom: 10
    }
  }, "💵 Totales en dólares"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "flex-end",
      gap: 32
    }
  }, [["Total pedido", fmtUSD(totalPedidoUSD), "#1d4ed8"], ["Total reservado", fmtUSD(totalReservaUSD), "#16a34a"], ["Saldo a pagar", totalSaldoUSD <= 0 ? "✓ AL DÍA" : fmtUSD(totalSaldoUSD), totalSaldoUSD > 0 ? "#dc2626" : "#16a34a"]].map(([label, val, color]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      textAlign: "right"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      color: "#6b7280",
      marginBottom: 4
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 17,
      fontWeight: 800,
      color
    }
  }, val))))), hasARS && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1f35",
      border: "1px solid #bfdbfe",
      borderRadius: 8,
      padding: "14px 18px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      fontWeight: 700,
      color: "#1d4ed8",
      letterSpacing: 1,
      textTransform: "uppercase",
      marginBottom: 10
    }
  }, "🇦🇷 Totales en pesos"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "flex-end",
      gap: 32
    }
  }, [["Total pedido", fmt(totalPedidoARS), "#1d4ed8"], ["Total reservado", fmt(totalReservaARS), "#16a34a"], ["Saldo a pagar", totalSaldoARS <= 0 ? "✓ AL DÍA" : fmt(totalSaldoARS), totalSaldoARS > 0 ? "#dc2626" : "#16a34a"]].map(([label, val, color]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      textAlign: "right"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      textTransform: "uppercase",
      letterSpacing: 0.8,
      color: "#6b7280",
      marginBottom: 4
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 17,
      fontWeight: 800,
      color
    }
  }, val)))))), /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: "1px solid #2a2d3e",
      paddingTop: 14,
      fontSize: 11,
      color: "#9ca3af",
      display: "flex",
      justifyContent: "space-between",
      marginBottom: 24
    }
  }, /*#__PURE__*/React.createElement("span", null, "GaDigital · Productos importados de EE.UU."), /*#__PURE__*/React.createElement("span", null, "Generado: ", new Date().toLocaleString("es-AR"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      justifyContent: "flex-end"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      padding: "10px 20px",
      background: "#1e2235",
      border: "1px solid #2a2d3e",
      borderRadius: 10,
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 600,
      color: "#6b7280",
      cursor: "pointer"
    }
  }, "Cerrar"), /*#__PURE__*/React.createElement("button", {
    onClick: () => window.print(),
    style: {
      padding: "10px 24px",
      background: "linear-gradient(135deg,#1d4ed8,#1e40af)",
      border: "none",
      borderRadius: 10,
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 700,
      color: "#fff",
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      gap: 8
    }
  }, "🖨️ Imprimir / Guardar PDF"))));
}

// ─── NEW CLIENT MODAL ────────────────────────────────────────────────────────
function NewClientModal({
  onSave,
  onClose,
  existing
}) {
  const [name, setName] = useState(existing?.name || "");
  const [phone, setPhone] = useState(existing?.phone || "");
  const [address, setAddress] = useState(existing?.address || "");
  const [note, setNote] = useState(existing?.note || "");
  const ok = name.trim().length > 0;
  return /*#__PURE__*/React.createElement(Modal, {
    title: existing ? "Editar clienta" : "Nueva clienta",
    onClose: onClose
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Nombre *"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: name,
    onChange: e => setName(e.target.value),
    placeholder: "Ej: María García",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "WhatsApp ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#94a3b8",
      fontWeight: 400,
      fontSize: 10,
      textTransform: "none",
      letterSpacing: 0
    }
  }, "(con código de país, sin espacios)")), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: phone,
    onChange: e => setPhone(e.target.value),
    placeholder: "Ej: 5491155551234"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Dirección"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: address,
    onChange: e => setAddress(e.target.value),
    placeholder: "Ej: Av. Corrientes 1234, CABA"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 22
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Nota interna"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: note,
    onChange: e => setNote(e.target.value),
    placeholder: "Ej: paga siempre a tiempo"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: onClose,
    style: {
      flex: 1,
      justifyContent: "center"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement(Btn, {
    variant: "primary",
    disabled: !ok,
    onClick: () => ok && onSave({
      name: name.trim(),
      phone,
      address,
      note
    }),
    style: {
      flex: 2,
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), existing ? "Guardar cambios" : "Crear clienta")));
}

// ─── NEW ORDER MODAL ─────────────────────────────────────────────────────────
// Botones "+x50" / "+x60": suman al precio (en USD) el peso por 50 o por 60
function PesoExtraBtns({
  price,
  priceUSD,
  peso,
  onApply
}) {
  const p = parseFloat(peso);
  if (!(p > 0)) return null;
  const base = priceUSD ? parseFloat(price) || 0 : (parseFloat(price) || 0) / ARS_TO_USD;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 5,
      marginTop: 6
    }
  }, [[50, "#0d9488"], [60, "#7c3aed"]].map(([rate, color]) => {
    const newVal = (base + p * rate).toFixed(0);
    return /*#__PURE__*/React.createElement("button", {
      key: rate,
      type: "button",
      onClick: () => onApply(newVal),
      style: {
        flex: 1,
        padding: "5px 6px",
        borderRadius: 8,
        border: `1px solid ${color}44`,
        background: `${color}11`,
        color,
        fontFamily: "'Sora',sans-serif",
        fontSize: 10,
        fontWeight: 700,
        cursor: "pointer",
        lineHeight: 1.3
      }
    }, "+x", rate, /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 9,
        opacity: 0.85
      }
    }, "U$D ", newVal));
  }));
}
function NewOrderModal({
  clientName,
  onSave,
  onClose,
  catalogo = [],
  finanzas = {}
}) {
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [priceUSD, setPriceUSD] = useState(false);
  const [reserva, setReserva] = useState("");
  const [reservaUSD, setReservaUSD] = useState(false);
  const [cuentaReservaId, setCuentaReservaId] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [peso, setPeso] = useState("");
  const [costo, setCosto] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [notaPedido, setNotaPedido] = useState("");
  const [notaProducto, setNotaProducto] = useState("");
  const [medioEnvio, setMedioEnvio] = useState(""); // "avion" | "barco" | ""
  const [items, setItems] = useState([]);
  const [showCatalog, setShowCatalog] = useState(false);
  const descRef = useRef();
  const pickFromCatalog = prod => {
    setDesc(prod.name);
    setPriceUSD(prod.priceUSD != null);
    setPrice(prod.priceUSD != null ? prod.priceUSD : prod.price || "");
    setCosto(prod.costo || "");
    setPeso(prod.peso || "");
    setPhotoUrl(prod.photoUrl || "");
    setShowCatalog(false);
    setTimeout(() => descRef.current?.focus(), 100);
  };
  const addItem = () => {
    if (!desc.trim() || !price) return;
    const priceARS = priceUSD ? parseFloat(price) * ARS_TO_USD : parseFloat(price);
    const reservaVal = reserva ? reservaUSD ? parseFloat(reserva) * ARS_TO_USD : parseFloat(reserva) : 0;
    const reservaUSDVal = reservaUSD && reserva ? parseFloat(reserva) : null;
    const qty = parseInt(cantidad) || 1;
    setItems(p => [...p, {
      id: uid(),
      desc: desc.trim(),
      cantidad: qty,
      price: priceARS * qty,
      priceUSD: priceUSD ? parseFloat(price) * qty : null,
      reserva: reservaVal,
      reservaUSD: reservaUSDVal ? reservaUSDVal : null,
      pagado: false,
      photoUrl: photoUrl.trim(),
      peso: peso ? parseFloat(peso) * qty : null,
      costo: costo ? parseFloat(costo) * qty : null,
      cuentaReservaId: cuentaReservaId || null,
      nota: notaProducto.trim() || null,
      medioEnvio: medioEnvio || null
    }]);
    setMedioEnvio("");
    setNotaProducto("");
    setCuentaReservaId("");
    setDesc("");
    setPrice("");
    setReserva("");
    setPhotoUrl("");
    setPeso("");
    setCosto("");
    setCantidad("1");
    descRef.current?.focus();
  };
  const removeItem = id => setItems(p => p.filter(i => i.id !== id));
  const tp = items.reduce((a, i) => a + i.price, 0);
  const tr = items.reduce((a, i) => a + i.reserva, 0);
  const CurrencyToggle = ({
    isUSD,
    onToggle
  }) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      background: "#1e2235",
      borderRadius: 8,
      padding: 2,
      gap: 2,
      flexShrink: 0
    }
  }, [["ARS", "$"], ["USD", "U$D"]].map(([cur, sym]) => /*#__PURE__*/React.createElement("button", {
    key: cur,
    onClick: () => onToggle(cur === "USD"),
    style: {
      padding: "3px 10px",
      borderRadius: 6,
      border: "none",
      cursor: "pointer",
      background: isUSD === (cur === "USD") ? cur === "USD" ? "#16a34a" : "#2563eb" : "transparent",
      color: isUSD === (cur === "USD") ? "#fff" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      transition: "all .15s"
    }
  }, sym, " ", cur)));
  return /*#__PURE__*/React.createElement(Modal, {
    title: `Nuevo pedido — ${clientName}`,
    onClose: onClose,
    wide: true,
    lockBackdrop: true
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      borderRadius: 14,
      padding: 16,
      marginBottom: 16,
      border: "1px solid #2a2d3e"
    }
  }, catalogo.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowCatalog(p => !p),
    style: {
      width: "100%",
      padding: "9px",
      background: "rgba(96,165,250,0.1)",
      border: "1px solid rgba(96,165,250,0.25)",
      borderRadius: 10,
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      color: "#60a5fa",
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 6
    }
  }, "🛍️ ", showCatalog ? "Ocultar catálogo" : `Elegir del catálogo (${catalogo.length} productos)`), showCatalog && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8,
      background: "rgba(0,0,0,0.3)",
      borderRadius: 10,
      border: "1px solid rgba(96,165,250,0.15)",
      maxHeight: 220,
      overflowY: "auto"
    }
  }, catalogo.map(prod => /*#__PURE__*/React.createElement("div", {
    key: prod.id,
    onClick: () => pickFromCatalog(prod),
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "10px 12px",
      borderBottom: "1px solid rgba(255,255,255,0.04)",
      cursor: "pointer",
      transition: "background .1s"
    },
    onMouseEnter: e => e.currentTarget.style.background = "rgba(96,165,250,0.1)",
    onMouseLeave: e => e.currentTarget.style.background = "transparent"
  }, prod.photoUrl && /*#__PURE__*/React.createElement("img", {
    src: prod.photoUrl.includes("gyazo.com") && !prod.photoUrl.includes("i.gyazo") ? `https://i.gyazo.com/${prod.photoUrl.split("/").pop()}.png` : prod.photoUrl,
    style: {
      width: 36,
      height: 36,
      borderRadius: 6,
      objectFit: "cover",
      flexShrink: 0
    },
    onError: e => e.target.style.display = "none"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color: "#e2e8f0",
      fontWeight: 600,
      fontWeight: 600,
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    }
  }, prod.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", null, prod.priceUSD != null ? `U$D ${prod.priceUSD}` : ars(prod.price || 0)), prod.costo && /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#fb923c"
    }
  }, "Costo: U$D ", prod.costo), prod.peso && /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#60a5fa"
    }
  }, prod.peso, "kg"))), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#60a5fa",
      fontWeight: 600,
      flexShrink: 0
    }
  }, "Usar →"))))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Descripción del producto"), /*#__PURE__*/React.createElement("input", {
    ref: descRef,
    style: inp,
    value: desc,
    onChange: e => setDesc(e.target.value),
    placeholder: "Ej: Remera Nike blanca talle M",
    onKeyDown: e => e.key === "Enter" && addItem()
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Link de la foto ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#94a3b8",
      fontWeight: 400,
      textTransform: "none",
      letterSpacing: 0,
      fontSize: 10
    }
  }, "(opcional)")), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "link",
    size: 13
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 32
    },
    value: photoUrl,
    onChange: e => setPhotoUrl(e.target.value),
    placeholder: "https://drive.google.com/... o cualquier link de foto"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 5
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 0
    }
  }, "Precio venta"), /*#__PURE__*/React.createElement(CurrencyToggle, {
    isUSD: priceUSD,
    onToggle: setPriceUSD
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      pointerEvents: "none"
    }
  }, priceUSD ? "U$D" : "$"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    type: "number",
    value: price,
    onChange: e => setPrice(e.target.value),
    placeholder: priceUSD ? "0.00" : "80000",
    onKeyDown: e => e.key === "Enter" && addItem()
  })), priceUSD && price && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      marginTop: 4
    }
  }, "= ", ars(parseFloat(price) * ARS_TO_USD), " (a $", ARS_TO_USD, "/U$D)")), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 5
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 0
    }
  }, "Reserva"), /*#__PURE__*/React.createElement(CurrencyToggle, {
    isUSD: reservaUSD,
    onToggle: setReservaUSD
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      pointerEvents: "none"
    }
  }, reservaUSD ? "U$D" : "$"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    type: "number",
    value: reserva,
    onChange: e => setReserva(e.target.value),
    placeholder: reservaUSD ? "0.00" : "20000",
    onKeyDown: e => e.key === "Enter" && addItem()
  })), reservaUSD && reserva && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      marginTop: 4
    }
  }, "= ", ars(parseFloat(reserva) * ARS_TO_USD), " (a $", ARS_TO_USD, "/U$D)")), function () {
    var cuentas = (finanzas.cuentas || []).filter(function (c) {
      return c.moneda === (reservaUSD ? "USD" : "ARS") || c.moneda === "AMBAS";
    });
    return reserva && parseFloat(reserva) > 0 && cuentas.length > 0 ? /*#__PURE__*/React.createElement("div", {
      style: {
        marginBottom: 10
      }
    }, /*#__PURE__*/React.createElement("label", {
      style: {
        ...lbl,
        marginBottom: 6,
        display: "block"
      }
    }, "Cuenta destino de la reserva ", /*#__PURE__*/React.createElement("span", {
      style: {
        color: "#94a3b8",
        fontWeight: 400,
        textTransform: "none",
        fontSize: 10
      }
    }, "(si no la sabés, la ponés después en Cobros)")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 6,
        flexWrap: "wrap"
      }
    }, cuentas.map(function (c) {
      return /*#__PURE__*/React.createElement("button", {
        key: c.id,
        onClick: function () {
          setCuentaReservaId(cuentaReservaId === c.id ? "" : c.id);
        },
        style: {
          padding: "5px 12px",
          borderRadius: 8,
          cursor: "pointer",
          fontFamily: "'Sora',sans-serif",
          fontSize: 11,
          fontWeight: 700,
          background: cuentaReservaId === c.id ? "#6366f1" : "#1e2235",
          border: cuentaReservaId === c.id ? "1px solid #6366f1" : "1px solid #2a2d3e",
          color: cuentaReservaId === c.id ? "#fff" : "#94a3b8"
        }
      }, "🏦 ", c.nombre);
    }))) : null;
  }(), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr 1fr",
      gap: 10,
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Cantidad"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    min: "1",
    value: cantidad,
    onChange: e => setCantidad(e.target.value),
    placeholder: "1"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Costo (USD) ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#94a3b8",
      fontWeight: 400,
      textTransform: "none",
      letterSpacing: 0,
      fontSize: 10
    }
  }, "(opcional)")), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: costo,
    onChange: e => setCosto(e.target.value),
    placeholder: "0.00"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Peso (kg) ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#94a3b8",
      fontWeight: 400,
      textTransform: "none",
      letterSpacing: 0,
      fontSize: 10
    }
  }, "(opcional)")), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: peso,
    onChange: e => setPeso(e.target.value),
    placeholder: "0.5"
  }), /*#__PURE__*/React.createElement(PesoExtraBtns, {
    price: price,
    priceUSD: priceUSD,
    peso: peso,
    onApply: v => {
      setPriceUSD(true);
      setPrice(v);
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 6,
      display: "block"
    }
  }, "Debe viajar en ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#64748b",
      fontWeight: 400,
      textTransform: "none",
      fontSize: 10
    }
  }, "(opcional)")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, [["avion", "✈️ Avión", "#a78bfa"], ["barco", "🚢 Barco", "#6366f1"]].map(([val, label, color]) => /*#__PURE__*/React.createElement("button", {
    key: val,
    onClick: () => setMedioEnvio(medioEnvio === val ? "" : val),
    style: {
      flex: 1,
      padding: "8px",
      borderRadius: 9,
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      background: medioEnvio === val ? "rgba(99,102,241,0.2)" : "#1e2235",
      border: medioEnvio === val ? `1px solid ${color}` : "1px solid #2a2d3e",
      color: medioEnvio === val ? color : "#94a3b8"
    }
  }, label)))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 4,
      display: "block"
    }
  }, "Nota del producto ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#64748b",
      fontWeight: 400,
      textTransform: "none",
      fontSize: 10
    }
  }, "(opcional)")), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: notaProducto,
    onChange: e => setNotaProducto(e.target.value),
    placeholder: "Ej: Talle M, color rojo, entregar el viernes..."
  })), /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: addItem,
    disabled: !desc || !price,
    style: {
      width: "100%",
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), "Agregar producto")), items.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 16
    }
  }, items.map(item => /*#__PURE__*/React.createElement("div", {
    key: item.id,
    style: {
      display: "flex",
      alignItems: "flex-start",
      gap: 10,
      background: "#0f1117",
      borderRadius: 10,
      padding: "12px 14px",
      marginBottom: 6,
      border: "1px solid #cbd5e1"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 14,
      color: "#e2e8f0",
      fontWeight: 800,
      marginBottom: 4,
      wordBreak: "break-word",
      lineHeight: 1.4
    }
  }, item.cantidad > 1 && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "#dbeafe",
      color: "#1d4ed8",
      borderRadius: 6,
      padding: "1px 7px",
      fontSize: 11,
      fontWeight: 700,
      marginRight: 6
    }
  }, "x", item.cantidad), item.desc), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      display: "flex",
      gap: 10,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("span", null, ars(item.price), item.priceUSD != null && /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#86efac",
      marginLeft: 4
    }
  }, "(U$D ", item.priceUSD, ")")), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#4ade80"
    }
  }, "Reserva: ", ars(item.reserva), item.reservaUSD != null && /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#6ee7b7",
      marginLeft: 4
    }
  }, "(U$D ", item.reservaUSD, ")")), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#f87171"
    }
  }, "Saldo: ", ars(item.price - item.reserva)), item.photoUrl && /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#60a5fa"
    }
  }, "📸 foto"))), /*#__PURE__*/React.createElement("button", {
    onClick: () => removeItem(item.id),
    style: {
      background: "none",
      border: "none",
      color: "#94a3b8",
      cursor: "pointer",
      padding: 4
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "trash",
    size: 13
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "rgba(59,130,246,0.08)",
      borderRadius: 10,
      padding: "12px 14px",
      border: "1px solid rgba(59,130,246,0.15)",
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#94a3b8",
      marginBottom: 4
    }
  }, /*#__PURE__*/React.createElement("span", null, "Total"), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#e2e8f0"
    }
  }, ars(tp))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#94a3b8",
      marginBottom: 4
    }
  }, /*#__PURE__*/React.createElement("span", null, "Reserva"), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#4ade80"
    }
  }, ars(tr))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 700,
      paddingTop: 8,
      borderTop: "1px solid rgba(255,255,255,0.06)"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#94a3b8"
    }
  }, "Saldo"), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#f87171"
    }
  }, ars(tp - tr))))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Nota del pedido ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#94a3b8",
      fontWeight: 400,
      textTransform: "none",
      letterSpacing: 0,
      fontSize: 10
    }
  }, "(opcional)")), /*#__PURE__*/React.createElement("textarea", {
    value: notaPedido,
    onChange: e => setNotaPedido(e.target.value),
    placeholder: "Ej: La clienta prefiere envío a domicilio, paga el viernes...",
    style: {
      ...inp,
      height: 70,
      resize: "vertical",
      paddingTop: 10,
      fontFamily: "'Sora',sans-serif"
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: onClose,
    style: {
      flex: 1,
      justifyContent: "center"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement(Btn, {
    variant: "amber",
    disabled: items.length === 0,
    onClick: () => items.length > 0 && onSave(items, notaPedido),
    style: {
      flex: 2,
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), "Guardar pedido")));
}

// ─── EDIT PHOTO MODAL ────────────────────────────────────────────────────────
function EditPhotoModal({
  item,
  onSave,
  onClose
}) {
  const [url, setUrl] = useState(item.photoUrl || "");
  return /*#__PURE__*/React.createElement(Modal, {
    title: "Link de la foto del producto",
    onClose: onClose
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color: "#94a3b8",
      marginBottom: 16,
      marginTop: -10,
      fontStyle: "italic"
    }
  }, "\"", item.desc, "\""), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "URL de la foto"), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "link",
    size: 13
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 32
    },
    value: url,
    onChange: e => setUrl(e.target.value),
    placeholder: "https://...",
    autoFocus: true
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      marginBottom: 20
    }
  }, "Podés pegar cualquier link: Google Drive, WhatsApp Web, Dropbox, etc."), url && /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("a", {
    href: url,
    target: "_blank",
    rel: "noopener noreferrer",
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#60a5fa",
      display: "inline-flex",
      alignItems: "center",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "image",
    size: 12
  }), "Probar link →")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: onClose,
    style: {
      flex: 1,
      justifyContent: "center"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement(Btn, {
    variant: "teal",
    onClick: () => onSave(url.trim()),
    style: {
      flex: 2,
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), "Guardar link")));
}

// ─── EDIT ITEM MODAL ─────────────────────────────────────────────────────────
function EditItemModal({
  item,
  orderId,
  onSave,
  onClose,
  finanzas = {}
}) {
  const [desc, setDesc] = useState(item.desc || "");
  const [priceUSD, setPriceUSD] = useState(item.priceUSD != null);
  const [price, setPrice] = useState(item.priceUSD != null ? item.priceUSD : item.price || 0);
  const [reservaUSD, setReservaUSD] = useState(item.reservaUSD != null);
  const [reserva, setReserva] = useState(item.reservaUSD != null ? item.reservaUSD : item.reserva || 0);
  const [costo, setCosto] = useState(item.costo != null ? item.costo : "");
  const [peso, setPeso] = useState(item.peso != null ? item.peso : "");
  const [photoUrl, setPhotoUrl] = useState(item.photoUrl || "");
  const [nota, setNota] = useState(item.nota || "");
  const [cantidad, setCantidad] = useState(item.cantidad || 1);
  const [sinFlete, setSinFlete] = useState(!!item.sinFlete);
  const CurrencyToggle = ({
    isUSD,
    onToggle
  }) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      background: "#1e2235",
      borderRadius: 8,
      padding: 2,
      gap: 2
    }
  }, [["ARS", "$"], ["USD", "U$D"]].map(([cur, sym]) => /*#__PURE__*/React.createElement("button", {
    key: cur,
    onClick: () => onToggle(cur === "USD"),
    style: {
      padding: "3px 10px",
      borderRadius: 6,
      border: "none",
      cursor: "pointer",
      background: isUSD === (cur === "USD") ? cur === "USD" ? "#16a34a" : "#2563eb" : "transparent",
      color: isUSD === (cur === "USD") ? "#fff" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700
    }
  }, sym, " ", cur)));
  const handleSave = () => {
    const priceARS = priceUSD ? parseFloat(price) * ARS_TO_USD : parseFloat(price) || 0;
    const reservaARS = reservaUSD ? parseFloat(reserva) * ARS_TO_USD : parseFloat(reserva) || 0;
    onSave(orderId, item.id, {
      desc: desc.trim(),
      cantidad: Math.max(1, parseInt(cantidad) || 1),
      price: priceARS,
      priceUSD: priceUSD ? parseFloat(price) : null,
      reserva: reservaARS,
      reservaUSD: reservaUSD ? parseFloat(reserva) : null,
      costo: costo !== "" ? parseFloat(costo) : null,
      peso: peso !== "" ? parseFloat(peso) : null,
      photoUrl: photoUrl.trim(),
      nota: nota.trim() || null,
      sinFlete: sinFlete || null
    });
  };
  return /*#__PURE__*/React.createElement(Modal, {
    title: "Editar producto",
    onClose: onClose,
    wide: true,
    lockBackdrop: true
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Descripción"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: desc,
    onChange: e => setDesc(e.target.value),
    placeholder: "Nombre del producto",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 5
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 0
    }
  }, "Precio venta"), /*#__PURE__*/React.createElement(CurrencyToggle, {
    isUSD: priceUSD,
    onToggle: setPriceUSD
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      pointerEvents: "none"
    }
  }, priceUSD ? "U$D" : "$"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    type: "number",
    value: price,
    onChange: e => setPrice(e.target.value)
  })), priceUSD && price && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      marginTop: 4
    }
  }, "= ", ars(parseFloat(price) * ARS_TO_USD), " (a $", ARS_TO_USD, "/U$D)")), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 5
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 0
    }
  }, "Reserva"), /*#__PURE__*/React.createElement(CurrencyToggle, {
    isUSD: reservaUSD,
    onToggle: setReservaUSD
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      pointerEvents: "none"
    }
  }, reservaUSD ? "U$D" : "$"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    type: "number",
    value: reserva,
    onChange: e => setReserva(e.target.value)
  })), reservaUSD && reserva && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      marginTop: 4
    }
  }, "= ", ars(parseFloat(reserva) * ARS_TO_USD), " (a $", ARS_TO_USD, "/U$D)")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr 1fr",
      gap: 10,
      marginBottom: 4
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Cantidad"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    min: "1",
    value: cantidad,
    onChange: e => setCantidad(e.target.value),
    placeholder: "1"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Costo (USD)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: costo,
    onChange: e => setCosto(e.target.value),
    placeholder: "0.00"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Peso (kg)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: peso,
    onChange: e => setPeso(e.target.value),
    placeholder: "0.5"
  }), peso && parseFloat(peso) > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 5,
      marginTop: 6
    }
  }, [[50, "#0d9488"], [60, "#7c3aed"]].map(([rate, color]) => {
    const base = priceUSD ? parseFloat(price) || 0 : (parseFloat(price) || 0) / ARS_TO_USD;
    const added = parseFloat(peso) * rate;
    const newVal = (base + added).toFixed(0);
    return /*#__PURE__*/React.createElement("button", {
      key: rate,
      onClick: () => {
        setPriceUSD(true);
        setPrice(newVal);
      },
      style: {
        flex: 1,
        padding: "5px 6px",
        borderRadius: 8,
        border: `1px solid ${color}44`,
        background: `${color}11`,
        color,
        fontFamily: "'Sora',sans-serif",
        fontSize: 10,
        fontWeight: 700,
        cursor: "pointer",
        lineHeight: 1.3
      }
    }, "+x", rate, /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 9,
        opacity: 0.85
      }
    }, "U$D ", newVal));
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      color: "#64748b",
      fontWeight: 600,
      marginBottom: 12
    }
  }, "La cantidad solo cambia el contador: el precio, costo y peso son los totales del producto y no se modifican."), /*#__PURE__*/React.createElement("label", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#e2e8f0",
      display: "flex",
      alignItems: "center",
      gap: 8,
      cursor: "pointer",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: sinFlete,
    onChange: e => setSinFlete(e.target.checked)
  }), "Lo trae Norman, sin costo de flete"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Nota del producto"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: nota,
    onChange: e => setNota(e.target.value),
    placeholder: "Ej: Talle M, entregar el viernes..."
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Link de la foto"), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "link",
    size: 13
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 32
    },
    value: photoUrl,
    onChange: e => setPhotoUrl(e.target.value),
    placeholder: "https://gyazo.com/..."
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: onClose,
    style: {
      flex: 1,
      justifyContent: "center"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement(Btn, {
    variant: "primary",
    onClick: handleSave,
    style: {
      flex: 2,
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), "Guardar cambios")));
}

// ─── ADD ITEM TO ORDER MODAL ─────────────────────────────────────────────────
function AddItemToOrderModal({
  orderId,
  catalogo,
  onSave,
  onClose
}) {
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [priceUSD, setPriceUSD] = useState(false);
  const [reserva, setReserva] = useState("");
  const [reservaUSD, setReservaUSD] = useState(false);
  const [costo, setCosto] = useState("");
  const [peso, setPeso] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const CurrencyToggle = ({
    isUSD,
    onToggle
  }) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      background: "#1e2235",
      borderRadius: 8,
      padding: 2,
      gap: 2
    }
  }, [["ARS", "$"], ["USD", "U$D"]].map(([cur, sym]) => /*#__PURE__*/React.createElement("button", {
    key: cur,
    onClick: () => onToggle(cur === "USD"),
    style: {
      padding: "3px 10px",
      borderRadius: 6,
      border: "none",
      cursor: "pointer",
      background: isUSD === (cur === "USD") ? cur === "USD" ? "#16a34a" : "#2563eb" : "transparent",
      color: isUSD === (cur === "USD") ? "#fff" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700
    }
  }, sym, " ", cur)));
  const handleSave = () => {
    if (!desc.trim() || !price) return;
    const qty = parseInt(cantidad) || 1;
    const priceARS = priceUSD ? parseFloat(price) * ARS_TO_USD : parseFloat(price);
    const reservaVal = reserva ? reservaUSD ? parseFloat(reserva) * ARS_TO_USD : parseFloat(reserva) : 0;
    onSave(orderId, {
      desc: desc.trim(),
      cantidad: qty,
      price: priceARS * qty,
      priceUSD: priceUSD ? parseFloat(price) * qty : null,
      reserva: reservaVal,
      reservaUSD: reservaUSD && reserva ? parseFloat(reserva) : null,
      costo: costo ? parseFloat(costo) * qty : null,
      peso: peso ? parseFloat(peso) * qty : null,
      photoUrl: photoUrl.trim(),
      pagado: false
    });
  };
  return /*#__PURE__*/React.createElement(Modal, {
    title: "Agregar producto al pedido",
    onClose: onClose,
    wide: true,
    lockBackdrop: true
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Descripción *"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: desc,
    onChange: e => setDesc(e.target.value),
    placeholder: "Nombre del producto",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 5
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 0
    }
  }, "Precio venta"), /*#__PURE__*/React.createElement(CurrencyToggle, {
    isUSD: priceUSD,
    onToggle: setPriceUSD
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      pointerEvents: "none"
    }
  }, priceUSD ? "U$D" : "$"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    type: "number",
    value: price,
    onChange: e => setPrice(e.target.value),
    placeholder: priceUSD ? "0.00" : "80000"
  })), priceUSD && price && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      marginTop: 4
    }
  }, "= ", ars(parseFloat(price) * ARS_TO_USD))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 5
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 0
    }
  }, "Reserva"), /*#__PURE__*/React.createElement(CurrencyToggle, {
    isUSD: reservaUSD,
    onToggle: setReservaUSD
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      pointerEvents: "none"
    }
  }, reservaUSD ? "U$D" : "$"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    type: "number",
    value: reserva,
    onChange: e => setReserva(e.target.value),
    placeholder: reservaUSD ? "0.00" : "20000"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr 1fr",
      gap: 10,
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Cantidad"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    min: "1",
    value: cantidad,
    onChange: e => setCantidad(e.target.value),
    placeholder: "1"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Costo (USD)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: costo,
    onChange: e => setCosto(e.target.value),
    placeholder: "0.00"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Peso (kg)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: peso,
    onChange: e => setPeso(e.target.value),
    placeholder: "0.5"
  }), /*#__PURE__*/React.createElement(PesoExtraBtns, {
    price: price,
    priceUSD: priceUSD,
    peso: peso,
    onApply: v => {
      setPriceUSD(true);
      setPrice(v);
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Link de la foto"), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "link",
    size: 13
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 32
    },
    value: photoUrl,
    onChange: e => setPhotoUrl(e.target.value),
    placeholder: "https://gyazo.com/..."
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: onClose,
    style: {
      flex: 1,
      justifyContent: "center"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement(Btn, {
    variant: "primary",
    disabled: !desc || !price,
    onClick: handleSave,
    style: {
      flex: 2,
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), "Agregar al pedido")));
}

// ─── CLIENT DETAIL ───────────────────────────────────────────────────────────
function ClientDetail({
  client,
  orders = [],
  notify,
  onPago,
  onBack,
  onAddOrder,
  onUpdateOrder,
  onDeleteOrder,
  onPrint
}) {
  const [editPhoto, setEditPhoto] = useState(null);
  const [editItem, setEditItem] = useState(null);
  const [ocultarPagados, setOcultarPagados] = useState(true);
  const [showEntregados, setShowEntregados] = useState(false);
  const [activeTab, setActiveTab] = useState("pedidos"); // "pedidos" | "cuenta"
  const [showPago, setShowPago] = useState(false);
  const saveEditedItem = (orderId, itemId, patch) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      ...patch
    } : i);
    const tp = updatedItems.reduce((a, i) => a + (i.price || 0), 0);
    const tr = updatedItems.reduce((a, i) => a + (i.reserva || 0), 0);
    const ts = updatedItems.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
    onUpdateOrder(orderId, {
      items: updatedItems,
      totalPrice: tp,
      totalReserva: tr,
      totalSaldo: ts
    });
    setEditItem(null);
  };
  const clientOrders = orders.filter(o => o.clientId === client.id);
  const totalPedido = clientOrders.reduce((a, o) => a + o.totalPrice, 0);
  const totalReservado = clientOrders.reduce((a, o) => a + o.totalReserva, 0);
  const totalSaldo = clientOrders.reduce((a, o) => a + o.totalSaldo, 0);

  // Separate ARS and USD items for accurate totals
  const allClientItems = clientOrders.flatMap(o => o.items || []);
  const itemsEnUSD = allClientItems.filter(i => i.priceUSD != null);
  const itemsEnARS = allClientItems.filter(i => i.priceUSD == null);
  const totalPedidoUSD = itemsEnUSD.reduce((a, i) => a + (i.priceUSD || 0), 0);
  const totalPedidoARS2 = itemsEnARS.reduce((a, i) => a + (i.price || 0), 0);
  // Reserva: only count in ARS if reservaUSD is null, only in USD if reservaUSD is set
  const totalReservaARS2 = allClientItems.filter(i => i.reservaUSD == null).reduce((a, i) => a + (i.reserva || 0), 0);
  const totalReservaUSD = allClientItems.filter(i => i.reservaUSD != null).reduce((a, i) => a + (i.reservaUSD || 0), 0);
  const totalSaldoARS2 = itemsEnARS.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
  const totalSaldoUSD = itemsEnUSD.reduce((a, i) => a + (i.pagado ? 0 : (i.priceUSD || 0) - (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD)), 0);
  const hasMixedCurrency = itemsEnUSD.length > 0 && itemsEnARS.length > 0;
  const hasOnlyUSD = itemsEnUSD.length > 0 && itemsEnARS.length === 0;
  const visibleOrders = clientOrders.filter(o => {
    const items = o.items || [];
    if (showEntregados) return items.some(i => i.entregado); // show only orders with entregado items
    if (ocultarPagados) return items.some(i => !i.pagado && !i.entregado);
    return items.some(i => !i.entregado); // always hide entregado unless showEntregados
  });
  const entregadosCount = clientOrders.reduce((a, o) => (o.items || []).filter(i => i.entregado).length + a, 0);
  const hiddenCount = clientOrders.length - visibleOrders.length;
  const [addingToOrder, setAddingToOrder] = useState(null); // orderId

  const addItemToOrder = (orderId, newItem) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = [...order.items, {
      ...newItem,
      id: uid(),
      fechaVenta: today()
    }];
    const tp = updatedItems.reduce((a, i) => a + (i.price || 0), 0);
    const tr = updatedItems.reduce((a, i) => a + (i.reserva || 0), 0);
    const ts = updatedItems.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
    onUpdateOrder(orderId, {
      items: updatedItems,
      totalPrice: tp,
      totalReserva: tr,
      totalSaldo: ts
    });
    setAddingToOrder(null);
    notify("✓ Producto agregado");
  };
  const toggleCancelado = (orderId, itemId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      cancelado: !i.cancelado,
      llegado: false,
      enMiami: false,
      pedidoOnline: false,
      enBarco: false
    } : i);
    const tp = updatedItems.reduce((a, i) => a + (i.price || 0), 0);
    const tr = updatedItems.reduce((a, i) => a + (i.reserva || 0), 0);
    onUpdateOrder(orderId, {
      items: updatedItems,
      totalPrice: tp,
      totalReserva: tr,
      totalSaldo: tp - tr
    });
  };
  const deleteItem = (orderId, itemId) => {
    if (!window.confirm("¿Eliminar este producto?")) return;
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.filter(i => i.id !== itemId);
    if (updatedItems.length === 0) {
      onDeleteOrder(orderId);
      return;
    }
    const tp = updatedItems.reduce((a, i) => a + (i.price || 0), 0);
    const tr = updatedItems.reduce((a, i) => a + (i.reserva || 0), 0);
    onUpdateOrder(orderId, {
      items: updatedItems,
      totalPrice: tp,
      totalReserva: tr,
      totalSaldo: tp - tr
    });
    notify("Producto eliminado", "err");
  };
  const toggleEntregado = (orderId, itemId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      entregado: !i.entregado,
      fechaEntrega: i.entregado ? null : today()
    } : i);
    const tp = updatedItems.reduce((a, i) => a + (i.price || 0), 0);
    const tr = updatedItems.reduce((a, i) => a + (i.reserva || 0), 0);
    const ts = updatedItems.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
    onUpdateOrder(orderId, {
      items: updatedItems,
      totalPrice: tp,
      totalReserva: tr,
      totalSaldo: ts
    });
  };
  const togglePagado = (orderId, itemId) => onPago(orderId, itemId);
  const toggleLlegado = (orderId, itemId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      llegado: !i.llegado,
      enMiami: false,
      pedidoOnline: false
    } : i);
    onUpdateOrder(orderId, {
      items: updatedItems
    });
  };
  const toggleMostrarRemito = (orderId, itemId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      mostrarRemito: !i.mostrarRemito
    } : i);
    onUpdateOrder(orderId, {
      items: updatedItems
    });
  };
  const toggleMiami = (orderId, itemId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      enMiami: !i.enMiami,
      llegado: false,
      pedidoOnline: false
    } : i);
    onUpdateOrder(orderId, {
      items: updatedItems
    });
  };
  const togglePedidoOnline = (orderId, itemId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      pedidoOnline: !i.pedidoOnline,
      llegado: false,
      enMiami: false,
      enBarco: false
    } : i);
    onUpdateOrder(orderId, {
      items: updatedItems
    });
  };
  const toggleBarco = (orderId, itemId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      enBarco: !i.enBarco,
      llegado: false,
      enMiami: false,
      pedidoOnline: false
    } : i);
    onUpdateOrder(orderId, {
      items: updatedItems
    });
  };
  const savePhotoUrl = (orderId, itemId, url) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    onUpdateOrder(orderId, {
      items: order.items.map(i => i.id === itemId ? {
        ...i,
        photoUrl: url
      } : i)
    });
    setEditPhoto(null);
  };
  const statusColors = {
    pendiente: "#f59e0b",
    confirmado: "#22c55e",
    cancelado: "#ef4444"
  };
  const statusLabels = {
    pendiente: "Pendiente",
    confirmado: "Confirmado",
    cancelado: "Cancelado"
  };
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      marginBottom: 24,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onBack,
    style: {
      background: "#1e2235",
      border: "1px solid #2a2d3e",
      borderRadius: 10,
      padding: "8px 10px",
      cursor: "pointer",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "back",
    size: 16
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 22,
      color: "#e2e8f0",
      margin: 0,
      fontWeight: 800
    }
  }, client.name), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      marginTop: 6,
      flexWrap: "wrap"
    }
  }, client.phone && /*#__PURE__*/React.createElement("a", {
    href: `https://wa.me/${client.phone.replace(/\D/g, "")}`,
    target: "_blank",
    rel: "noopener noreferrer",
    style: {
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      background: "#22c55e",
      borderRadius: 8,
      padding: "4px 12px",
      textDecoration: "none",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      color: "#fff"
    }
  }, "💬 WhatsApp"), client.address && /*#__PURE__*/React.createElement("a", {
    href: `https://maps.google.com/?q=${encodeURIComponent(client.address)}`,
    target: "_blank",
    rel: "noopener noreferrer",
    style: {
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      background: "#3b82f6",
      borderRadius: 8,
      padding: "4px 12px",
      textDecoration: "none",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      color: "#fff"
    }
  }, "📍 ", client.address), client.note && /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#64748b",
      fontStyle: "italic"
    }
  }, client.note))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowEntregados(p => !p),
    style: {
      padding: "6px 12px",
      borderRadius: 8,
      cursor: "pointer",
      fontSize: 11,
      fontWeight: 600,
      fontFamily: "'Sora',sans-serif",
      display: "flex",
      alignItems: "center",
      gap: 5,
      background: showEntregados ? "rgba(99,102,241,0.15)" : "rgba(255,255,255,0.05)",
      border: showEntregados ? "1px solid rgba(99,102,241,0.3)" : "1px solid rgba(255,255,255,0.08)",
      color: showEntregados ? "#6366f1" : "#64748b"
    }
  }, "📦 ", showEntregados ? "Ver activos" : "Histórico entregados", entregadosCount > 0 && !showEntregados && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "#6366f1",
      color: "#fff",
      borderRadius: 20,
      padding: "1px 6px",
      fontSize: 10,
      marginLeft: 2
    }
  }, entregadosCount)), /*#__PURE__*/React.createElement("button", {
    onClick: () => setOcultarPagados(p => !p),
    style: {
      padding: "6px 12px",
      borderRadius: 8,
      cursor: "pointer",
      fontSize: 11,
      fontWeight: 600,
      fontFamily: "'Sora',sans-serif",
      display: "flex",
      alignItems: "center",
      gap: 5,
      background: ocultarPagados ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.05)",
      border: ocultarPagados ? "1px solid rgba(34,197,94,0.3)" : "1px solid rgba(255,255,255,0.08)",
      color: ocultarPagados ? "#4ade80" : "#64748b"
    }
  }, ocultarPagados ? "👁️ Mostrar pagados" : "🙈 Ocultar pagados"), /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    small: true,
    onClick: onPrint
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "print",
    size: 13
  }), "Imprimir remito"), /*#__PURE__*/React.createElement(Btn, {
    variant: "amber",
    small: true,
    onClick: onAddOrder
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 13
  }), "Nuevo pedido"))), clientOrders.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "50px 20px",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 40,
      marginBottom: 12
    }
  }, "📭"), "No hay pedidos todavía.", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("button", {
    onClick: onAddOrder,
    style: {
      marginTop: 14,
      background: "none",
      border: "1px dashed #3a3d4e",
      borderRadius: 10,
      padding: "9px 18px",
      color: "#94a3b8",
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13
    }
  }, "+ Agregar primer pedido")) : /*#__PURE__*/React.createElement(React.Fragment, null, ocultarPagados && hiddenCount > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "rgba(34,197,94,0.07)",
      border: "1px solid rgba(34,197,94,0.15)",
      borderRadius: 10,
      padding: "10px 16px",
      marginBottom: 12,
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#4ade80",
      display: "flex",
      alignItems: "center",
      gap: 8
    }
  }, "✓ ", hiddenCount, " pedido", hiddenCount !== 1 ? "s" : "", " completamente pagado", hiddenCount !== 1 ? "s" : "", " oculto", hiddenCount !== 1 ? "s" : "", /*#__PURE__*/React.createElement("button", {
    onClick: () => setOcultarPagados(false),
    style: {
      background: "none",
      border: "none",
      color: "#4ade80",
      cursor: "pointer",
      textDecoration: "underline",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11
    }
  }, "Mostrar")), [...visibleOrders].reverse().map(order => /*#__PURE__*/React.createElement("div", {
    key: order.id,
    style: {
      background: "#1a1d2e",
      borderRadius: 16,
      padding: 18,
      border: "1px solid #2a2d3e",
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14,
      flexWrap: "wrap",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#94a3b8"
    }
  }, order.date), order.nota && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#7c3aed",
      fontStyle: "italic",
      marginTop: 3,
      background: "#1e1a35",
      padding: "3px 8px",
      borderRadius: 6,
      display: "inline-block"
    }
  }, "📝 ", order.nota)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 5,
      alignItems: "center",
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setAddingToOrder(order.id),
    style: {
      padding: "4px 10px",
      borderRadius: 8,
      border: "1px solid #2a2d3e",
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      fontWeight: 700,
      background: "#0f1117",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center",
      gap: 4
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 10
  }), "Agregar producto"), /*#__PURE__*/React.createElement("button", {
    onClick: () => onDeleteOrder(order.id),
    style: {
      background: "rgba(239,68,68,0.08)",
      border: "1px solid rgba(239,68,68,0.15)",
      borderRadius: 8,
      padding: "4px 8px",
      cursor: "pointer",
      color: "#f87171",
      marginLeft: 2
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "trash",
    size: 12
  })))), order.items.filter(i => showEntregados ? i.entregado : !i.entregado).map(item => /*#__PURE__*/React.createElement("div", {
    key: item.id,
    style: {
      padding: "12px 13px",
      borderRadius: 12,
      marginBottom: 6,
      background: item.cancelado ? "rgba(239,68,68,0.06)" : item.pagado ? "rgba(34,197,94,0.05)" : item.llegado ? "rgba(251,191,36,0.05)" : "rgba(255,255,255,0.02)",
      border: item.cancelado ? "1px solid rgba(239,68,68,0.25)" : item.pagado ? "1px solid rgba(34,197,94,0.15)" : item.llegado ? "1px solid rgba(251,191,36,0.2)" : "1px solid rgba(255,255,255,0.04)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "flex-start",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      marginBottom: 4,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color: item.cancelado ? "#dc2626" : item.pagado ? "#4ade80" : "#e2e8f0",
      fontWeight: 800,
      textDecoration: item.cancelado || item.pagado ? "line-through" : "none",
      opacity: item.cancelado ? 0.5 : item.pagado ? 0.6 : 1
    }
  }, item.cantidad > 1 && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "#dbeafe",
      color: "#1d4ed8",
      borderRadius: 6,
      padding: "1px 7px",
      fontSize: 11,
      fontWeight: 700,
      marginRight: 6
    }
  }, "x", item.cantidad), item.desc, /*#__PURE__*/React.createElement(NoteTooltip, {
    nota: item.nota
  })), item.llegado && !item.pagado && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "rgba(251,191,36,0.15)",
      color: "#fbbf24",
      borderRadius: 20,
      padding: "2px 8px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, "✈️ Llegó a ARG"), item.enMiami && !item.llegado && !item.pagado && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "rgba(251,146,60,0.15)",
      color: "#fb923c",
      borderRadius: 20,
      padding: "2px 8px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, "🌴 En Miami"), item.pedidoOnline && !item.llegado && !item.pagado && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "rgba(96,165,250,0.15)",
      color: "#60a5fa",
      borderRadius: 20,
      padding: "2px 8px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, "🛒 Online"), item.cancelado && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "rgba(239,68,68,0.15)",
      color: "#dc2626",
      borderRadius: 20,
      padding: "2px 8px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, "❌ Cancelado"), item.enBarco && !item.llegado && !item.pagado && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "rgba(99,102,241,0.15)",
      color: "#6366f1",
      borderRadius: 20,
      padding: "2px 8px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, "🚢 En barco"), item.mostrarRemito && !item.llegado && !item.pagado && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "rgba(167,139,250,0.15)",
      color: "#a78bfa",
      borderRadius: 20,
      padding: "2px 8px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, "📋 En remito · aún no llegó")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      display: "flex",
      gap: 12,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#e2e8f0",
      fontWeight: 600
    }
  }, item.priceUSD != null ? `U$D ${item.priceUSD.toLocaleString("es-AR")}` : ars(item.price)), /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#15803d",
      fontWeight: 600
    }
  }, "Reserva: ", item.reservaUSD != null ? `U$D ${item.reservaUSD.toLocaleString("es-AR")}` : ars(item.reserva)), /*#__PURE__*/React.createElement("span", {
    style: {
      color: item.pagado ? "#15803d" : "#dc2626",
      fontWeight: 600
    }
  }, item.pagado ? "✓ SALDO PAGADO" : item.priceUSD != null ? `Saldo: U$D ${((item.priceUSD || 0) - (item.reservaUSD != null ? item.reservaUSD : item.reserva / ARS_TO_USD)).toFixed(0)}` : `Saldo: ${ars((item.price || 0) - (item.reserva || 0))}`))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 5,
      flexShrink: 0,
      alignItems: "center",
      flexWrap: "wrap",
      justifyContent: "flex-end"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => toggleLlegado(order.id, item.id),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      border: "none",
      cursor: "pointer",
      background: item.llegado ? "rgba(251,191,36,0.2)" : "rgba(255,255,255,0.05)",
      color: item.llegado ? "#fbbf24" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.llegado ? "✈️ En ARG" : "✈️ Llegó?"), !item.llegado && /*#__PURE__*/React.createElement("button", {
    onClick: () => toggleMiami(order.id, item.id),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      border: "none",
      cursor: "pointer",
      background: item.enMiami ? "rgba(251,146,60,0.2)" : "rgba(255,255,255,0.05)",
      color: item.enMiami ? "#fb923c" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.enMiami ? "🌴 En Miami" : "🌴 Miami?"), !item.llegado && /*#__PURE__*/React.createElement("button", {
    onClick: () => togglePedidoOnline(order.id, item.id),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      cursor: "pointer",
      background: item.pedidoOnline ? "rgba(96,165,250,0.2)" : "rgba(255,255,255,0.05)",
      border: item.pedidoOnline ? "1px solid rgba(96,165,250,0.35)" : "1px dashed rgba(255,255,255,0.1)",
      color: item.pedidoOnline ? "#60a5fa" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.pedidoOnline ? "🛒 Online" : "🛒 Online?"), !item.llegado && /*#__PURE__*/React.createElement("button", {
    onClick: () => toggleBarco(order.id, item.id),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      cursor: "pointer",
      background: item.enBarco ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.05)",
      border: item.enBarco ? "1px solid rgba(99,102,241,0.35)" : "1px dashed rgba(255,255,255,0.1)",
      color: item.enBarco ? "#6366f1" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.enBarco ? "🚢 En barco" : "🚢 Barco?"), !item.llegado && /*#__PURE__*/React.createElement("button", {
    onClick: () => toggleMostrarRemito(order.id, item.id),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      cursor: "pointer",
      background: item.mostrarRemito ? "rgba(167,139,250,0.2)" : "rgba(255,255,255,0.05)",
      border: item.mostrarRemito ? "1px solid rgba(167,139,250,0.35)" : "1px dashed rgba(255,255,255,0.12)",
      color: item.mostrarRemito ? "#a78bfa" : "#475569",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.mostrarRemito ? "📋 En remito" : "📋 Remito"), item.photoUrl ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    onClick: () => window.open(item.photoUrl, "_blank"),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      border: "1px solid rgba(96,165,250,0.3)",
      cursor: "pointer",
      background: "rgba(96,165,250,0.12)",
      color: "#60a5fa",
      display: "flex",
      alignItems: "center",
      gap: 4,
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "image",
    size: 12
  }), "Ver foto"), /*#__PURE__*/React.createElement("button", {
    onClick: () => setEditPhoto({
      orderId: order.id,
      item
    }),
    style: {
      padding: "5px 7px",
      borderRadius: 9,
      border: "1px solid #2a2d3e",
      cursor: "pointer",
      background: "#1a1d2e",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "edit",
    size: 11
  }))) : /*#__PURE__*/React.createElement("button", {
    onClick: () => setEditPhoto({
      orderId: order.id,
      item
    }),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      border: "1px dashed rgba(255,255,255,0.12)",
      cursor: "pointer",
      background: "transparent",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center",
      gap: 4,
      fontFamily: "'Sora',sans-serif",
      fontSize: 11
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "image",
    size: 12
  }), "+ Foto"), /*#__PURE__*/React.createElement("button", {
    onClick: () => setEditItem({
      orderId: order.id,
      item
    }),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      border: "1px solid rgba(167,139,250,0.3)",
      cursor: "pointer",
      background: "rgba(167,139,250,0.1)",
      color: "#a78bfa",
      display: "flex",
      alignItems: "center",
      gap: 4,
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "edit",
    size: 11
  }), "Editar"), /*#__PURE__*/React.createElement("button", {
    onClick: () => toggleCancelado(order.id, item.id),
    style: {
      padding: "5px 10px",
      borderRadius: 9,
      border: "none",
      cursor: "pointer",
      background: item.cancelado ? "rgba(239,68,68,0.15)" : "rgba(239,68,68,0.08)",
      color: "#dc2626",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.cancelado ? "↩️ Reactivar" : "❌ Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: () => deleteItem(order.id, item.id),
    style: {
      padding: "5px 8px",
      borderRadius: 9,
      border: "1px solid rgba(239,68,68,0.2)",
      cursor: "pointer",
      background: "transparent",
      color: "#f87171",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, "🗑️"), /*#__PURE__*/React.createElement("button", {
    onClick: () => togglePagado(order.id, item.id),
    style: {
      padding: "5px 11px",
      borderRadius: 9,
      border: "none",
      cursor: "pointer",
      background: item.pagado ? "rgba(34,197,94,0.15)" : "rgba(248,113,113,0.12)",
      color: item.pagado ? "#4ade80" : "#f87171",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.pagado ? "✓ Pagado" : "Marcar pagado"), item.pagado && /*#__PURE__*/React.createElement("button", {
    onClick: () => toggleEntregado(order.id, item.id),
    style: {
      padding: "5px 11px",
      borderRadius: 9,
      border: "none",
      cursor: "pointer",
      background: item.entregado ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.08)",
      color: "#6366f1",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, item.entregado ? "📦 Entregado" : "📦 Marcar entregado")))))))), editPhoto && /*#__PURE__*/React.createElement(EditPhotoModal, {
    item: editPhoto.item,
    onSave: url => savePhotoUrl(editPhoto.orderId, editPhoto.item.id, url),
    onClose: () => setEditPhoto(null)
  }), editItem && /*#__PURE__*/React.createElement(EditItemModal, {
    item: editItem.item,
    orderId: editItem.orderId,
    onSave: saveEditedItem,
    onClose: () => setEditItem(null)
  }), addingToOrder && /*#__PURE__*/React.createElement(AddItemToOrderModal, {
    orderId: addingToOrder,
    catalogo: [],
    onSave: addItemToOrder,
    onClose: () => setAddingToOrder(null)
  }));
}

// ─── CLIENTS LIST ────────────────────────────────────────────────────────────
function ClientsList({
  clients,
  orders,
  onSelect,
  onNewClient,
  onDeleteClient
}) {
  const safeClients = Array.isArray(clients) ? clients : [];
  const safeOrders = Array.isArray(orders) ? orders : [];
  const [search, setSearch] = useState("");
  const [searchEn, setSearchEn] = useState("");
  const [filtroARG, setFiltroARG] = useState(false);
  const [sortBy, setSortBy] = useState("az");

  // Clients that have at least one product llegado a ARG
  const clientsConARG = new Set(safeOrders.filter(o => o.items?.some(i => i.llegado && !i.entregado && !i.pagado)).map(o => o.clientId));
  const filtered = safeClients.filter(c => {
    const q = search;
    const matchClient = coincideBusqueda(c.name, q) || coincideBusqueda(c.phone || "", q) || searchEn && coincideBusqueda(c.name, searchEn);
    const matchProduct = safeOrders.filter(o => o.clientId === c.id).flatMap(o => o.items || []).some(i => coincideBusqueda(i.desc || "", q) || coincideBusqueda(c.name + " " + (i.desc || ""), q) || searchEn && (coincideBusqueda(i.desc || "", searchEn) || coincideBusqueda(c.name + " " + (i.desc || ""), searchEn)));
    const matchSearch = matchClient || matchProduct;
    if (!matchSearch) return false;
    if (filtroARG) return clientsConARG.has(c.id);
    return true;
  }).sort((a, b) => {
    if (sortBy === "az") return a.name.localeCompare(b.name, "es");
    if (sortBy === "za") return b.name.localeCompare(a.name, "es");
    const getTotal = c => safeOrders.filter(o => o.clientId === c.id).flatMap(o => o.items || []).reduce((a, i) => a + (i.priceUSD != null ? i.priceUSD : (i.price || 0) / ARS_TO_USD), 0);
    const getSaldo = c => safeOrders.filter(o => o.clientId === c.id).flatMap(o => o.items || []).reduce((a, i) => {
      if (i.pagado) return a;
      var p = i.priceUSD != null ? i.priceUSD : (i.price || 0) / ARS_TO_USD;
      var r = i.reservaUSD != null ? i.reservaUSD : (i.reserva || 0) / ARS_TO_USD;
      return a + Math.max(0, p - r);
    }, 0);
    const getProds = c => safeOrders.filter(o => o.clientId === c.id).reduce((a, o) => a + (o.items?.length || 0), 0);
    if (sortBy === "total") return getTotal(b) - getTotal(a);
    if (sortBy === "saldo") return getSaldo(b) - getSaldo(a);
    if (sortBy === "prods") return getProds(b) - getProds(a);
    return a.name.localeCompare(b.name, "es");
  });
  const totalSaldoGeneral = safeOrders.reduce((a, o) => a + (o.totalSaldo || 0), 0);
  const totalCobrado = safeOrders.reduce((a, o) => a + (o.totalReserva || 0), 0);
  // USD totals across all orders
  const allItems = safeOrders.flatMap(o => o.items || []);
  const totalCobradoUSD = allItems.filter(i => i.reservaUSD != null).reduce((a, i) => a + (i.reservaUSD || 0), 0);
  const totalCobradoARS = allItems.filter(i => i.reservaUSD == null).reduce((a, i) => a + (i.reserva || 0), 0);
  const totalSaldoUSD = allItems.filter(i => i.priceUSD != null).reduce((a, i) => a + (i.pagado ? 0 : (i.priceUSD || 0) - (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD)), 0);
  const totalSaldoARS = allItems.filter(i => i.priceUSD == null).reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 16,
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#94a3b8",
      fontWeight: 600
    }
  }, clients.length, " clientas"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 12,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search",
    size: 14
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    value: search,
    onChange: e => {
      setSearch(e.target.value);
      translateQuery(e.target.value).then(t => setSearchEn(t || ""));
    },
    placeholder: "Buscar clienta..."
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 4,
      flexWrap: "wrap"
    }
  }, [["az", "A→Z"], ["za", "Z→A"], ["total", "Mayor compra"], ["saldo", "Mayor saldo"], ["prods", "Más productos"]].map(([val, label]) => /*#__PURE__*/React.createElement("button", {
    key: val,
    onClick: () => setSortBy(val),
    style: {
      padding: "7px 10px",
      borderRadius: 8,
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: "nowrap",
      background: sortBy === val ? "rgba(99,102,241,0.15)" : "rgba(255,255,255,0.04)",
      border: sortBy === val ? "1px solid rgba(99,102,241,0.4)" : "1px solid #2a2d3e",
      color: sortBy === val ? "#6366f1" : "#64748b"
    }
  }, label))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setFiltroARG(p => !p),
    style: {
      padding: "9px 14px",
      borderRadius: 10,
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      background: filtroARG ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.04)",
      border: filtroARG ? "1px solid rgba(34,197,94,0.4)" : "1px solid #2a2d3e",
      color: filtroARG ? "#15803d" : "#64748b",
      display: "flex",
      alignItems: "center",
      gap: 6,
      whiteSpace: "nowrap"
    }
  }, "✈️ Con producto en ARG ", filtroARG && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "#15803d",
      color: "#fff",
      borderRadius: 20,
      padding: "1px 7px",
      fontSize: 10
    }
  }, clientsConARG.size)), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      var txt = filtered.map(function (c) {
        return c.name;
      }).join("\n");
      var blob = new Blob([txt], {
        type: "text/plain;charset=utf-8;"
      });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      var label = {
        "az": "AZ",
        "za": "ZA",
        "total": "MayorCompra",
        "saldo": "MayorSaldo",
        "prods": "MasProductos"
      }[sortBy] || sortBy;
      a.href = url;
      a.download = "clientas-" + label + ".txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
    style: {
      padding: "9px 12px",
      borderRadius: 10,
      cursor: "pointer",
      background: "rgba(16,185,129,0.08)",
      border: "1px solid rgba(16,185,129,0.25)",
      color: "#10b981",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5,
      whiteSpace: "nowrap"
    }
  }, "📄 Exportar lista"), /*#__PURE__*/React.createElement(Btn, {
    variant: "primary",
    onClick: onNewClient
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), "Nueva clienta")), filtered.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "60px 20px",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 48,
      marginBottom: 14
    }
  }, "👩‍💼"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      marginBottom: 8,
      color: "#94a3b8"
    }
  }, clients.length === 0 ? "Aún no tenés clientas" : "Sin resultados"), clients.length === 0 && /*#__PURE__*/React.createElement("button", {
    onClick: onNewClient,
    style: {
      marginTop: 8,
      background: "none",
      border: "1px dashed #3a3d4e",
      borderRadius: 10,
      padding: "9px 20px",
      color: "#94a3b8",
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13
    }
  }, "+ Crear primera clienta")) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gap: 8
    }
  }, filtered.map(client => {
    const cOrders = orders.filter(o => o.clientId === client.id);
    const saldo = (Array.isArray(cOrders) ? cOrders : []).reduce((a, o) => a + (o.totalSaldo || 0), 0);
    const reservado = (Array.isArray(cOrders) ? cOrders : []).reduce((a, o) => a + (o.totalReserva || 0), 0);
    const pendingCount = cOrders.filter(o => o.status === "pendiente").length;
    return /*#__PURE__*/React.createElement("div", {
      key: client.id,
      onClick: () => onSelect(client),
      style: {
        background: "#1a1d2e",
        borderRadius: 14,
        padding: "16px 18px",
        border: "1px solid #2a2d3e",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: 14,
        transition: "background .15s,border .15s"
      },
      onMouseEnter: e => {
        e.currentTarget.style.background = "rgba(255,255,255,0.06)";
        e.currentTarget.style.border = "1px solid rgba(59,130,246,0.3)";
      },
      onMouseLeave: e => {
        e.currentTarget.style.background = "rgba(255,255,255,0.03)";
        e.currentTarget.style.border = "1px solid rgba(255,255,255,0.06)";
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 42,
        height: 42,
        borderRadius: 12,
        background: "linear-gradient(135deg,#1e3a5f,#1e40af)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Sora',sans-serif",
        fontSize: 16,
        fontWeight: 800,
        color: "#93c5fd",
        flexShrink: 0
      }
    }, client.name[0].toUpperCase()), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 8,
        marginBottom: 3
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 14,
        color: "#e2e8f0",
        fontWeight: 700
      }
    }, client.name)), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 6,
        flexWrap: "wrap",
        marginTop: 2
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 11,
        color: "#94a3b8"
      }
    }, cOrders.length, " pedido", cOrders.length !== 1 ? "s" : "", " · cobrado ", /*#__PURE__*/React.createElement("span", {
      style: {
        color: "#16a34a",
        fontWeight: 700
      }
    }, ars(reservado))), client.phone && /*#__PURE__*/React.createElement("a", {
      href: `https://wa.me/${client.phone.replace(/\D/g, "")}`,
      target: "_blank",
      rel: "noopener noreferrer",
      onClick: e => e.stopPropagation(),
      style: {
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        background: "#22c55e",
        borderRadius: 6,
        padding: "2px 8px",
        textDecoration: "none",
        fontFamily: "'Sora',sans-serif",
        fontSize: 10,
        fontWeight: 700,
        color: "#fff",
        flexShrink: 0
      }
    }, "💬 WA"), client.address && /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 10,
        color: "#64748b"
      }
    }, "📍 ", client.address))), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "right",
        flexShrink: 0
      }
    }, (() => {
      const items = cOrders.flatMap(o => o.items || []);
      const saldoUSD = items.filter(i => i.priceUSD != null).reduce((a, i) => a + (i.pagado ? 0 : (i.priceUSD || 0) - (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD)), 0);
      const saldoARS = items.filter(i => i.priceUSD == null).reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
      const alDia = saldoUSD <= 0 && saldoARS <= 0;
      return alDia ? /*#__PURE__*/React.createElement("div", {
        style: {
          fontFamily: "'Sora',sans-serif",
          fontSize: 13,
          fontWeight: 800,
          color: "#22c55e"
        }
      }, "✓ al día") : /*#__PURE__*/React.createElement(React.Fragment, null, saldoUSD > 0 && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(FmtUSD, {
        n: saldoUSD,
        size: 14,
        color: "#f87171"
      })), saldoARS > 0 && /*#__PURE__*/React.createElement("div", {
        style: {
          fontFamily: "'Sora',sans-serif",
          fontSize: saldoUSD > 0 ? 11 : 14,
          fontWeight: 800,
          color: "#f87171"
        }
      }, ars(saldoARS)), /*#__PURE__*/React.createElement("div", {
        style: {
          fontFamily: "'Sora',sans-serif",
          fontSize: 10,
          color: "#94a3b8"
        }
      }, "saldo pend."));
    })()), /*#__PURE__*/React.createElement("button", {
      onClick: e => {
        e.stopPropagation();
        onDeleteClient(client.id);
      },
      style: {
        background: "none",
        border: "none",
        color: "#94a3b8",
        cursor: "pointer",
        padding: "4px",
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "trash",
      size: 14
    })));
  })));
}

// ─── PHOTO TOOLTIP ───────────────────────────────────────────────────────────
// Convert share links to direct image embed links
const toDirectImg = url => {
  if (!url) return null;
  // Gyazo: https://gyazo.com/HASH → https://i.gyazo.com/HASH.png
  const gyazo = url.match(/gyazo\.com\/([a-zA-Z0-9]+)(?:\?|$)/);
  if (gyazo) return `https://i.gyazo.com/${gyazo[1]}.png`;
  // i.gyazo.com direct link already
  if (url.includes("i.gyazo.com")) return url;
  // Google Drive: /file/d/FILE_ID/
  const driveFile = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFile) return `https://drive.google.com/thumbnail?id=${driveFile[1]}&sz=w400`;
  // Google Drive: ?id=FILE_ID
  const driveOpen = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (driveOpen && url.includes("drive.google.com")) return `https://drive.google.com/thumbnail?id=${driveOpen[1]}&sz=w400`;
  // Dropbox
  if (url.includes("dropbox.com")) return url.replace("dl=0", "raw=1").replace("www.dropbox", "dl.dropboxusercontent");
  // Direct image URLs
  if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(url)) return url;
  return null;
};
function PhotoTooltip({
  url
}) {
  const [show, setShow] = useState(false);
  const [pos, setPos] = useState({
    x: 0,
    y: 0
  });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const directUrl = toDirectImg(url);
  const handleMouseEnter = e => {
    setShow(true);
    setLoaded(false);
    setError(false);
    setPos({
      x: e.clientX,
      y: e.clientY
    });
  };
  const handleMouseMove = e => setPos({
    x: e.clientX,
    y: e.clientY
  });
  const handleMouseLeave = () => setShow(false);
  const tooltipTop = pos.y > 240 ? pos.y - 220 : pos.y + 24;
  const tooltipLeft = Math.min(Math.max(pos.x - 95, 8), window.innerWidth - 210);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    onMouseEnter: handleMouseEnter,
    onMouseMove: handleMouseMove,
    onMouseLeave: handleMouseLeave,
    onClick: () => window.open(url, "_blank"),
    style: {
      background: "rgba(96,165,250,0.15)",
      border: "1px solid rgba(96,165,250,0.3)",
      borderRadius: 6,
      padding: "3px 7px",
      cursor: "pointer",
      color: "#60a5fa",
      fontSize: 11,
      lineHeight: 1,
      flexShrink: 0,
      display: "inline-flex",
      alignItems: "center",
      gap: 3,
      fontFamily: "'Sora',sans-serif",
      fontWeight: 600
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "image",
    size: 11
  }), " 📸"), show && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      left: tooltipLeft,
      top: tooltipTop,
      zIndex: 9000,
      pointerEvents: "none",
      background: "#1a1d2e",
      border: "2px solid rgba(96,165,250,0.35)",
      borderRadius: 12,
      padding: 8,
      boxShadow: "0 16px 48px rgba(0,0,0,0.7)",
      width: 200,
      fontFamily: "'Sora',sans-serif"
    }
  }, directUrl ? /*#__PURE__*/React.createElement(React.Fragment, null, !loaded && !error && /*#__PURE__*/React.createElement("div", {
    style: {
      height: 150,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "#94a3b8",
      fontSize: 11
    }
  }, "Cargando..."), error && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "10px 8px",
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 24,
      marginBottom: 6
    }
  }, "🖼️"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      marginBottom: 8
    }
  }, "Clic para abrir la foto"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 9,
      color: "#94a3b8",
      fontWeight: 700,
      wordBreak: "break-all"
    }
  }, url.slice(0, 50), "...")), /*#__PURE__*/React.createElement("img", {
    src: directUrl,
    alt: "preview",
    onLoad: () => setLoaded(true),
    onError: () => setError(true),
    style: {
      display: loaded ? "block" : "none",
      width: "100%",
      borderRadius: 7,
      maxHeight: 220,
      objectFit: "cover"
    }
  })) : /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "10px 8px",
      textAlign: "center"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 24,
      marginBottom: 6
    }
  }, "🔗"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      marginBottom: 4
    }
  }, "Clic para abrir la foto"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 9,
      color: "#94a3b8",
      fontWeight: 700,
      wordBreak: "break-all",
      lineHeight: 1.4
    }
  }, url.slice(0, 60), url.length > 60 ? "..." : ""), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8,
      fontSize: 10,
      color: "#94a3b8",
      fontWeight: 700,
      background: "#1e2235",
      borderRadius: 6,
      padding: "4px 8px"
    }
  }, "💡 Usá Gyazo, Google Drive o un link directo de imagen para previsualizar"))));
}

// ─── PLANILLA VIEW ───────────────────────────────────────────────────────────
// ─── CONFIGURACIÓN: tipo de cambio y costo por kg (editable en "Opciones") ───
const getConfig = () => {
  try {
    return JSON.parse(localStorage.getItem("gadigital_config") || "{}");
  } catch (e) {
    return {};
  }
};
const USD_POR_KG = parseFloat(getConfig().USD_POR_KG) || 40;
const ARS_TO_USD = parseFloat(getConfig().ARS_TO_USD) || 1550;
const _appStart = Date.now();
// Número de versión de ESTE código. Se sube en 1 con cada actualización que se publica.
const APP_BUILD = 6;

// ─── BÚSQUEDA TOLERANTE ──────────────────────────────────────────────────────
// Ignora mayúsculas, acentos, signos y caracteres especiales, espacios de más
// y el orden de las palabras. Ej: "molecules good" encuentra "Good Molecules - Serum".
const _normCache = new Map();
const normBusqueda = s => {
  s = String(s == null ? "" : s);
  let r = _normCache.get(s);
  if (r !== undefined) return r;
  r = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (_normCache.size > 20000) _normCache.clear();
  _normCache.set(s, r);
  return r;
};
const coincideBusqueda = (texto, consulta) => {
  const q = normBusqueda(consulta);
  if (!q) return true; // búsqueda vacía: muestra todo
  const t = normBusqueda(texto);
  if (!t) return false;
  const palabras = q.split(" ");
  if (palabras.every(p => t.includes(p))) return true; // todas las palabras, en cualquier orden
  return t.replace(/ /g, "").includes(palabras.join("")); // ignora espacios ("goodmolecules")
};

// ─── TRANSLATE SEARCH ────────────────────────────────────────────────────────
// Cache de traducciones para no repetir llamadas
const _translateCache = {};
const translateQuery = async q => {
  if (!q || q.length < 2) return null;
  const key = q.toLowerCase().trim();
  if (_translateCache[key]) return _translateCache[key];
  try {
    const res = await fetch("https://api.mymemory.translated.net/get?q=" + encodeURIComponent(key) + "&langpair=es|en");
    const data = await res.json();
    const tr = data?.responseData?.translatedText?.toLowerCase();
    if (tr && tr !== key && data?.responseStatus === 200) {
      _translateCache[key] = tr;
      return tr;
    }
  } catch (e) {}
  return null;
};

// ─── NOTE TOOLTIP ─────────────────────────────────────────────────────────────
function NoteTooltip({
  nota
}) {
  if (!nota) return null;
  const [show, setShow] = React.useState(false);
  return /*#__PURE__*/React.createElement("span", {
    style: {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      marginLeft: 4,
      cursor: "default",
      flexShrink: 0
    },
    onMouseEnter: () => setShow(true),
    onMouseLeave: () => setShow(false)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 18,
      height: 18,
      borderRadius: 4,
      background: "rgba(251,191,36,0.15)",
      border: "1px solid rgba(251,191,36,0.3)",
      fontSize: 10,
      lineHeight: 1,
      userSelect: "none"
    }
  }, "📝"), show && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      bottom: "calc(100% + 8px)",
      left: "50%",
      transform: "translateX(-50%)",
      background: "#1e2235",
      border: "1px solid #2a2d3e",
      borderRadius: 10,
      padding: "10px 13px",
      minWidth: 180,
      maxWidth: 260,
      zIndex: 9999,
      boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      color: "#fbbf24",
      marginBottom: 5,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "📝 Nota"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#e2e8f0",
      lineHeight: 1.5,
      wordBreak: "break-word"
    }
  }, nota)));
}
function EditableCell({
  value,
  onSave,
  prefix = "",
  suffix = "",
  color = "#e2e8f0"
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value ?? "");
  const ref = useRef();
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);
  const commit = () => {
    setEditing(false);
    const parsed = val === "" ? null : parseFloat(val);
    if (parsed !== value) onSave(parsed);
  };
  if (editing) return /*#__PURE__*/React.createElement("input", {
    ref: ref,
    type: "number",
    value: val,
    onChange: e => setVal(e.target.value),
    onBlur: commit,
    onKeyDown: e => {
      if (e.key === "Enter") commit();
      if (e.key === "Escape") {
        setEditing(false);
        setVal(value ?? "");
      }
    },
    style: {
      width: "100%",
      background: "#0d0f1a",
      border: "2px solid #6366f1",
      borderRadius: 6,
      padding: "4px 6px",
      color: "#e2e8f0",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700,
      outline: "none",
      textAlign: "right",
      minWidth: 65
    }
  });
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => setEditing(true),
    title: "Clic para editar",
    style: {
      cursor: "pointer",
      color,
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      padding: "3px 7px",
      borderRadius: 6,
      transition: "all .1s",
      whiteSpace: "nowrap",
      border: "1.5px dashed transparent",
      background: "transparent"
    },
    onMouseEnter: e => {
      e.currentTarget.style.background = "rgba(167,139,250,0.08)";
      e.currentTarget.style.border = "1.5px dashed rgba(99,102,241,0.4)";
    },
    onMouseLeave: e => {
      e.currentTarget.style.background = "transparent";
      e.currentTarget.style.border = "1.5px dashed transparent";
    }
  }, value != null ? `${prefix}${value.toLocaleString("es-AR")}${suffix}` : /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#4a5568",
      fontSize: 11,
      fontWeight: 500
    }
  }, "— editar"));
}
function ToggleBtn({
  active,
  onToggle,
  label,
  activeColor,
  icon
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      onToggle();
    },
    style: {
      padding: "3px 7px",
      borderRadius: 20,
      border: "none",
      cursor: "pointer",
      fontSize: 10,
      fontWeight: 700,
      background: active ? `${activeColor}22` : "rgba(255,255,255,0.04)",
      color: active ? activeColor : "#334155",
      outline: active ? `1px solid ${activeColor}44` : "none",
      fontFamily: "'Sora',sans-serif",
      whiteSpace: "nowrap",
      transition: "all .15s"
    }
  }, icon, " ", label);
}
function PlanillaView({
  clients = [],
  orders = [],
  onUpdateOrder,
  finanzas = {}
}) {
  const [search, setSearch] = useState("");
  const [searchEn, setSearchEn] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [orden, setOrden] = useState("cliente");
  const [showResumen, setShowResumen] = useState(false);
  const [editItem, setEditItem] = useState(null); // {orderId, item}
  const usd = n => n != null ? `U$D ${parseFloat(n).toFixed(2)}` : "—";
  const rows = clients.flatMap(client => {
    const cOrders = orders.filter(o => o.clientId === client.id && o.status !== "cancelado");
    return cOrders.flatMap(order => order.items.map(item => {
      const costoEnvio = item.sinFlete ? 0 : item.peso != null ? item.peso * USD_POR_KG : null;
      const costoTotal = item.costo != null || costoEnvio != null ? (item.costo || 0) + (costoEnvio || 0) : null;
      // Precio en USD — igual que el Excel: USD directo o ARS/1550
      const priceInUSD = item.priceUSD != null ? item.priceUSD : (item.price || 0) / ARS_TO_USD;
      // Pago en USD — igual que el Excel: USD directo o ARS/1550
      const pagadoInUSD = item.reservaUSD != null ? item.reservaUSD : (item.reserva || 0) / ARS_TO_USD;
      // FALTA COBRAR = precio - pago (si pagado=true, saldo=0)
      const saldoUSD = item.pagado ? 0 : Math.max(0, priceInUSD - pagadoInUSD);
      const ganancia = costoTotal != null ? priceInUSD - costoTotal : null;
      return {
        orderId: order.id,
        itemId: item.id,
        clientName: client.name,
        clientPhone: client.phone || "",
        clientId: client.id,
        desc: item.desc,
        cantidad: item.cantidad || 1,
        nota: item.nota || null,
        price: item.price || 0,
        reserva: item.reserva || 0,
        priceUSD: item.priceUSD ?? null,
        reservaUSD: item.reservaUSD ?? null,
        saldo: item.pagado ? 0 : (item.price || 0) - (item.reserva || 0),
        saldoUSD,
        priceInUSD,
        pagadoInUSD,
        costo: item.costo ?? null,
        peso: item.peso ?? null,
        costoEnvio,
        ganancia,
        photoUrl: item.photoUrl || null,
        pagado: !!item.pagado,
        llegado: !!item.llegado,
        entregado: !!item.entregado,
        cancelado: !!item.cancelado,
        enMiami: !!item.enMiami,
        pedidoOnline: !!item.pedidoOnline,
        enBarco: !!item.enBarco,
        enAvion: !!item.enAvion,
        medioEnvio: item.medioEnvio || null,
        date: order.date
      };
    }));
  });
  const filtered = rows.filter(r => {
    // Hide entregados and fully paid
    if (r.entregado) return false;
    if (r.pagado) return false;
    // Cancelados solo aparecen en "Todos"
    if (r.cancelado && filtro !== "todos") return false;
    const filaTxt = r.clientName + " " + r.desc;
    const ms = coincideBusqueda(filaTxt, search) || searchEn && coincideBusqueda(filaTxt, searchEn);
    if (!ms) return false;
    if (filtro === "con_saldo") return r.saldoUSD > 0;
    if (filtro === "llegados") return r.llegado;
    if (filtro === "miami") return r.enMiami;
    if (filtro === "online") return r.pedidoOnline;
    if (filtro === "falta_comprar") return !r.llegado && !r.enMiami && !r.pedidoOnline && !r.enBarco && !r.pagado && !r.cancelado;
    if (filtro === "barco") return r.enBarco;
    return true;
  }).sort((a, b) => {
    const porCliente = a.clientName.localeCompare(b.clientName, "es");
    const fnum = f => {
      const p = String(f || "").split("/");
      if (p.length === 3) return new Date(parseInt(p[2]), parseInt(p[1]) - 1, parseInt(p[0])).getTime();
      const d = new Date(f).getTime();
      return isNaN(d) ? 0 : d;
    };
    if (orden === "fecha_nuevo") return fnum(b.date) - fnum(a.date) || porCliente;
    if (orden === "fecha_viejo") return fnum(a.date) - fnum(b.date) || porCliente;
    if (orden === "precio_caro") return (b.priceInUSD || 0) - (a.priceInUSD || 0) || porCliente;
    if (orden === "precio_barato") return (a.priceInUSD || 0) - (b.priceInUSD || 0) || porCliente;
    if (orden === "saldo_alto") return (b.saldoUSD || 0) - (a.saldoUSD || 0) || porCliente;
    return porCliente;
  });
  const agruparCliente = orden === "cliente";
  const patchItem = (orderId, itemId, patch) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      ...patch
    } : i);
    const tp = updatedItems.reduce((a, i) => a + (i.price || 0), 0);
    const tr = updatedItems.reduce((a, i) => a + (i.reserva || 0), 0);
    const ts = updatedItems.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
    onUpdateOrder(orderId, {
      items: updatedItems,
      totalPrice: tp,
      totalReserva: tr,
      totalSaldo: ts
    });
  };

  // Totales — solo productos activos (sin pagados, entregados ni cancelados)
  const activos = filtered.filter(r => !r.pagado && !r.cancelado);
  const nCancelados = filtered.length - activos.length;
  const unpaid = activos;
  const totalVentasUSD = unpaid.reduce((a, r) => a + (r.priceInUSD || 0), 0);
  const totalCobradoUSD2 = unpaid.reduce((a, r) => a + (r.pagadoInUSD || 0), 0);
  const totalSaldosUSD = Math.max(0, totalVentasUSD - totalCobradoUSD2);
  const totalVentas = activos.reduce((a, r) => a + r.price, 0);
  const totalCobrado = activos.reduce((a, r) => a + r.reserva, 0);
  const totalSaldos = activos.reduce((a, r) => a + r.saldo, 0);
  const totalCosto = activos.filter(r => r.costo != null).reduce((a, r) => a + r.costo, 0);
  const totalEnvio = activos.filter(r => r.costoEnvio != null).reduce((a, r) => a + r.costoEnvio, 0);
  // Ganancia = Ventas totales − Costo total − Envío total
  const totalGanancia = totalVentasUSD - (totalCosto || 0) - (totalEnvio || 0);
  const totalPeso = activos.filter(r => r.peso != null).reduce((a, r) => a + r.peso, 0);
  const totalUnidades = activos.reduce((a, r) => a + (r.cantidad || 1), 0);
  const clientSummary = {};
  activos.forEach(r => {
    if (!clientSummary[r.clientId]) clientSummary[r.clientId] = {
      name: r.clientName,
      total: 0,
      cobrado: 0,
      saldo: 0,
      items: 0
    };
    clientSummary[r.clientId].total += r.price;
    clientSummary[r.clientId].cobrado += r.reserva;
    clientSummary[r.clientId].saldo += r.saldo;
    clientSummary[r.clientId].items++;
  });
  const th = (label, align = "left", minW = 0) => /*#__PURE__*/React.createElement("th", {
    style: {
      background: "#4f46e5",
      color: "#1e1b4b",
      padding: "9px 10px",
      fontSize: 10,
      textAlign: align,
      letterSpacing: 0.7,
      textTransform: "uppercase",
      fontFamily: "'Sora',sans-serif",
      fontWeight: 700,
      whiteSpace: "nowrap",
      borderBottom: "2px solid rgba(167,139,250,0.3)",
      minWidth: minW || "auto"
    }
  }, label);
  const exportCSV = () => {
    try {
      var q = String.fromCharCode(34);
      var nl = String.fromCharCode(10);
      var wrap = function (s) {
        s = s == null ? "" : String(s);
        return s.indexOf(",") >= 0 || s.indexOf(nl) >= 0 || s.indexOf(q) >= 0 ? q + s.split(q).join(q + q) + q : s;
      };
      var cols = ["Cliente", "Producto", "Fecha", "Precio ARS", "Precio USD", "Reserva ARS", "Reserva USD", "Saldo USD", "Costo USD", "Peso KG", "Envio x40 USD", "Ganancia USD", "Estado"];
      var lines = [cols.join(",")];
      var allItems = [];
      clients.forEach(function (client) {
        orders.filter(function (o) {
          return o.clientId === client.id && o.status !== "cancelado";
        }).forEach(function (order) {
          order.items.forEach(function (item) {
            var prUSD = item.priceUSD != null ? item.priceUSD : (item.price || 0) / ARS_TO_USD;
            var resUSD = item.reservaUSD != null ? item.reservaUSD : (item.reserva || 0) / ARS_TO_USD;
            var salUSD = item.pagado ? 0 : Math.max(0, prUSD - resUSD);
            var envUSD = item.sinFlete ? 0 : item.peso != null ? +(item.peso * USD_POR_KG).toFixed(2) : null;
            var gan = item.costo != null ? +(prUSD - item.costo - (envUSD || 0)).toFixed(2) : null;
            var estado = item.pagado ? "Pagado" : [item.llegado ? "ARG" : "", item.enMiami ? "Miami" : "", item.pedidoOnline ? "Online" : "", item.enBarco ? "Barco" : ""].filter(Boolean).join(" / ") || "Pendiente";
            allItems.push([wrap(client.name), wrap(item.desc), wrap(order.date || ""), item.priceUSD == null ? item.price || 0 : "", item.priceUSD != null ? item.priceUSD : prUSD.toFixed(2), item.reservaUSD == null ? item.reserva || 0 : "", item.reservaUSD != null ? item.reservaUSD : resUSD.toFixed(2), salUSD.toFixed(2), item.costo != null ? item.costo : "", item.peso != null ? item.peso : "", envUSD != null ? envUSD : "", gan != null ? gan : "", estado].join(","));
          });
        });
      });
      allItems.sort(function (a, b) {
        return a.split(",")[0].localeCompare(b.split(",")[0], "es");
      });
      lines = lines.concat(allItems);
      var bom = String.fromCharCode(0xFEFF);
      var blob = new Blob([bom + lines.join(nl)], {
        type: "text/csv;charset=utf-8;"
      });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "gadigital-planilla-" + new Date().toLocaleDateString("es-AR").split("/").join("-") + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("Error al exportar: " + e.message);
    }
  };
  const exportMasVendidos = () => {
    try {
      // Agrupar TODOS los productos del sistema (no solo los visibles)
      var grupos = {};
      clients.forEach(function (client) {
        orders.forEach(function (order) {
          if (order.clientId !== client.id) return;
          (order.items || []).forEach(function (item) {
            var nombre = (item.desc || "").trim();
            if (!nombre) return;
            var primera = nombre.split(/[ \-–—]/)[0];
            var marca = primera.charAt(0).toUpperCase() + primera.slice(1).toLowerCase();
            if (!marca) return;
            var key = marca + "|||" + nombre;
            if (!grupos[key]) grupos[key] = {
              marca,
              producto: nombre,
              cantidad: 0,
              totalUSD: 0
            };
            grupos[key].cantidad++;
            var prUSD = item.priceUSD != null ? item.priceUSD : (item.price || 0) / ARS_TO_USD;
            grupos[key].totalUSD += prUSD;
          });
        });
      });
      // Ordenar por marca A-Z, luego por cantidad desc
      var rows = Object.values(grupos).sort(function (a, b) {
        var mc = a.marca.localeCompare(b.marca, "es");
        return mc !== 0 ? mc : b.cantidad - a.cantidad;
      });
      var nl = String.fromCharCode(10);
      var q = String.fromCharCode(34);
      var esc = function (v) {
        var s = String(v || "");
        return s.indexOf(",") >= 0 || s.indexOf(nl) >= 0 || s.indexOf(q) >= 0 ? q + s.split(q).join(q + q) + q : s;
      };
      var lines = ["Marca,Producto,Cantidad,Total USD"];
      rows.forEach(function (r) {
        lines.push([esc(r.marca), esc(r.producto), r.cantidad, r.totalUSD.toFixed(2)].join(","));
      });
      var bom = String.fromCharCode(0xFEFF);
      var blob = new Blob([bom + lines.join(nl)], {
        type: "text/csv;charset=utf-8;"
      });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "mas-vendidos-" + new Date().toLocaleDateString("es-AR").split("/").join("-") + ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("Error: " + e.message);
    }
  };
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 16,
      marginBottom: 12,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 18,
      color: "#e2e8f0",
      margin: 0,
      fontWeight: 800
    }
  }, "Planilla general"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700
    }
  }, activos.length, " productos · ", totalUnidades, " unidades · ", Object.keys(clientSummary).length, " clientas", nCancelados > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#f87171"
    }
  }, " · ", nCancelados, " cancelado", nCancelados !== 1 ? "s" : "", " (no suma", nCancelados !== 1 ? "n" : "", ")"), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 8,
      color: "rgba(167,139,250,0.5)"
    }
  }, "· Tocá precio, reserva, costo o peso para editar")))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 16,
      flexWrap: "wrap"
    }
  }, [{
    label: "Ventas",
    val: /*#__PURE__*/React.createElement("span", {
      style: {
        color: "#a78bfa",
        fontWeight: 700
      }
    }, "$", (() => {
      const {
        whole,
        dec
      } = fmtUSDParts(totalVentasUSD);
      return `U$D ${whole}.${dec}`;
    })()),
    color: "#a78bfa"
  }, {
    label: "Cobrado",
    val: /*#__PURE__*/React.createElement("span", null, "U$D ", totalCobradoUSD2.toFixed(0)),
    color: "#22c55e"
  }, {
    label: "Saldo",
    val: /*#__PURE__*/React.createElement("span", null, "U$D ", totalSaldosUSD.toFixed(0)),
    color: "#f87171"
  }, {
    label: "Costo",
    val: usd(totalCosto || null),
    color: "#fb923c"
  }, {
    label: `Envío x${USD_POR_KG}`,
    val: usd(totalEnvio || null),
    color: "#f59e0b"
  }, {
    label: "Ganancia",
    val: totalGanancia > 0 ? `U$D ${totalGanancia.toFixed(0)}` : "—",
    color: "#34d399"
  }, {
    label: "Peso",
    val: totalPeso > 0 ? `${totalPeso.toFixed(2)} kg` : "—",
    color: "#60a5fa"
  }, {
    label: "Unidades",
    val: totalUnidades > 0 ? String(totalUnidades) : "—",
    color: "#e2e8f0"
  }].map(({
    label,
    val,
    color
  }) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      background: "#1a1d2e",
      border: `1px solid ${color}22`,
      borderRadius: 10,
      padding: "9px 18px",
      display: "flex",
      alignItems: "center",
      gap: 10,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: 0.7,
      fontWeight: 600,
      whiteSpace: "nowrap"
    }
  }, label), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 15,
      color,
      fontWeight: 800,
      whiteSpace: "nowrap"
    }
  }, val)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 16,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative",
      flex: 1,
      minWidth: 180
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search",
    size: 14
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      width: "100%",
      background: "#1e2235",
      border: "1.5px solid rgba(255,255,255,0.1)",
      borderRadius: 10,
      padding: "9px 13px 9px 33px",
      color: "#e2e8f0",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 600,
      outline: "none",
      boxSizing: "border-box"
    },
    value: search,
    onChange: e => {
      setSearch(e.target.value);
      translateQuery(e.target.value).then(t => setSearchEn(t || ""));
    },
    placeholder: "Buscar clienta o producto..."
  })), /*#__PURE__*/React.createElement("select", {
    value: orden,
    onChange: e => setOrden(e.target.value),
    title: "Ordenar la planilla",
    style: {
      padding: "9px 10px",
      borderRadius: 10,
      cursor: "pointer",
      background: orden !== "cliente" ? "rgba(96,165,250,0.15)" : "rgba(255,255,255,0.04)",
      border: orden !== "cliente" ? "1px solid rgba(96,165,250,0.4)" : "1px solid rgba(255,255,255,0.08)",
      color: orden !== "cliente" ? "#60a5fa" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      outline: "none"
    }
  }, /*#__PURE__*/React.createElement("option", {
    value: "cliente",
    style: {
      background: "#1a1d2e"
    }
  }, "↕ Clienta A→Z"), /*#__PURE__*/React.createElement("option", {
    value: "fecha_nuevo",
    style: {
      background: "#1a1d2e"
    }
  }, "📅 Fecha: más nuevo primero"), /*#__PURE__*/React.createElement("option", {
    value: "fecha_viejo",
    style: {
      background: "#1a1d2e"
    }
  }, "📅 Fecha: más viejo primero"), /*#__PURE__*/React.createElement("option", {
    value: "precio_caro",
    style: {
      background: "#1a1d2e"
    }
  }, "💲 Precio: más caro primero"), /*#__PURE__*/React.createElement("option", {
    value: "precio_barato",
    style: {
      background: "#1a1d2e"
    }
  }, "💲 Precio: más barato primero"), /*#__PURE__*/React.createElement("option", {
    value: "saldo_alto",
    style: {
      background: "#1a1d2e"
    }
  }, "⚠️ Saldo: mayor primero")), [["todos", "Todos"], ["con_saldo", "Con saldo"], ["llegados", "✈️ ARG"], ["miami", "🌴 Miami"], ["online", "🛒 Online"], ["barco", "🚢 Barco"], ["falta_comprar", "🛍️ Falta comprar"]].map(([val, label]) => /*#__PURE__*/React.createElement("button", {
    key: val,
    onClick: () => setFiltro(val),
    style: {
      padding: "9px 12px",
      borderRadius: 10,
      cursor: "pointer",
      background: filtro === val ? "rgba(167,139,250,0.2)" : "rgba(255,255,255,0.04)",
      border: filtro === val ? "1px solid rgba(167,139,250,0.4)" : "1px solid rgba(255,255,255,0.08)",
      color: filtro === val ? "#a78bfa" : "#64748b",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600
    }
  }, label)), /*#__PURE__*/React.createElement("button", {
    onClick: exportCSV,
    style: {
      padding: "9px 14px",
      borderRadius: 10,
      cursor: "pointer",
      background: "rgba(34,197,94,0.08)",
      border: "1px solid rgba(34,197,94,0.25)",
      color: "#16a34a",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 6
    }
  }, "📥 Exportar Excel"), /*#__PURE__*/React.createElement("button", {
    onClick: exportMasVendidos,
    style: {
      padding: "9px 14px",
      borderRadius: 10,
      cursor: "pointer",
      background: "rgba(167,139,250,0.08)",
      border: "1px solid rgba(167,139,250,0.25)",
      color: "#a78bfa",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 6
    }
  }, "🏆 Más vendidos"), /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowResumen(p => !p),
    style: {
      padding: "9px 14px",
      borderRadius: 10,
      cursor: "pointer",
      background: showResumen ? "rgba(96,165,250,0.2)" : "rgba(255,255,255,0.04)",
      border: showResumen ? "1px solid rgba(96,165,250,0.4)" : "1px solid rgba(255,255,255,0.08)",
      color: showResumen ? "#60a5fa" : "#64748b",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 6
    }
  }, "👥 Resumen por clienta")), filtered.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "50px",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 36,
      marginBottom: 10
    }
  }, "📭"), "No hay productos que coincidan.") : /*#__PURE__*/React.createElement("div", {
    style: {
      borderRadius: 14,
      border: "1px solid #2a2d3e",
      marginBottom: 28
    }
  }, /*#__PURE__*/React.createElement("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse"
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, th("Clienta", "left"), th("Producto", "left"), th("Precio $", "right"), th("Precio U$D", "right"), th("Reserva $", "right"), th("Reserva U$D", "right"), th("Saldo", "right"), th("Costo USD ✏️", "right"), th("Peso kg ✏️", "right"), th(`Envío x${USD_POR_KG}`, "right"), th("Ganancia", "right"), th("Estado", "center"))), /*#__PURE__*/React.createElement("tbody", null, filtered.map((row, idx) => {
    const isFirstOfClient = !agruparCliente || idx === 0 || filtered[idx - 1].clientId !== row.clientId;
    const clientRowCount = agruparCliente ? filtered.filter(r => r.clientId === row.clientId).length : 1;
    // Row background by state — dark mode
    const bg = row.cancelado ? "rgba(239,68,68,0.05)" : row.llegado ? "rgba(34,197,94,0.08)" : row.enMiami ? "rgba(251,146,60,0.08)" : row.pedidoOnline ? "rgba(234,179,8,0.08)" : row.enBarco ? "rgba(99,102,241,0.08)" : row.pagado ? "rgba(34,197,94,0.05)" : idx % 2 === 0 ? "#0f1117" : "#1a1d2e";
    const borderLeft = row.llegado ? "3px solid #22c55e" : row.enMiami ? "3px solid #fb923c" : row.pedidoOnline ? "3px solid #eab308" : row.enBarco ? "3px solid #6366f1" : row.pagado ? "3px solid #22c55e" : "3px solid transparent";
    const prodBg = "transparent";
    const prodColor = row.cancelado ? "#ef4444" : row.llegado ? "#4ade80" : row.enMiami ? "#fb923c" : row.pedidoOnline ? "#fbbf24" : row.enBarco ? "#818cf8" : "#e2e8f0";
    const prodStyle = row.cancelado ? {
      textDecoration: "line-through",
      opacity: 0.6
    } : {};
    const fmtPrice = row.priceUSD != null ? /*#__PURE__*/React.createElement("span", null, "U$D ", row.priceUSD.toLocaleString("es-AR"), /*#__PURE__*/React.createElement("span", {
      style: {
        display: "block",
        fontSize: 10,
        color: "#15803d",
        fontWeight: 700
      }
    }, ars(row.price))) : /*#__PURE__*/React.createElement("span", {
      style: {
        color: "#15803d",
        fontWeight: 700
      }
    }, ars(row.price));
    const fmtReserva = row.reservaUSD != null ? /*#__PURE__*/React.createElement("span", null, "U$D ", row.reservaUSD.toLocaleString("es-AR"), /*#__PURE__*/React.createElement("span", {
      style: {
        display: "block",
        fontSize: 10,
        color: "#15803d",
        fontWeight: 700
      }
    }, ars(row.reserva))) : /*#__PURE__*/React.createElement("span", {
      style: {
        color: "#15803d",
        fontWeight: 700
      }
    }, ars(row.reserva));
    return /*#__PURE__*/React.createElement("tr", {
      key: `${row.orderId}-${row.itemId}`,
      style: {
        background: bg,
        borderBottom: "1px solid #2a2d3e",
        borderLeft,
        borderTop: agruparCliente && isFirstOfClient && idx > 0 ? "2px solid #c7d2fe" : "none"
      }
    }, isFirstOfClient && /*#__PURE__*/React.createElement("td", {
      rowSpan: clientRowCount,
      style: {
        padding: "12px 12px",
        fontFamily: "'Sora',sans-serif",
        fontSize: 14,
        color: "#e2e8f0",
        fontWeight: 800,
        whiteSpace: "nowrap",
        verticalAlign: "top",
        borderRight: "1px solid rgba(255,255,255,0.06)"
      }
    }, row.clientName, row.clientPhone && /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 11,
        color: "#94a3b8",
        fontWeight: 700,
        fontWeight: 400,
        marginTop: 2
      }
    }, row.clientPhone)), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "12px 10px",
        maxWidth: 240,
        background: prodBg,
        borderRadius: 4
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("div", {
      onClick: () => {
        const order = orders.find(o => o.id === row.orderId);
        if (!order) return;
        const item = order.items.find(i => i.id === row.itemId);
        if (item) setEditItem({
          orderId: row.orderId,
          item
        });
      },
      style: {
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        fontFamily: "'Sora',sans-serif",
        fontSize: 13,
        color: prodColor,
        fontWeight: row.llegado || row.enMiami || row.pedidoOnline ? 700 : 500,
        flex: 1,
        cursor: row.cancelado ? "default" : "pointer",
        ...prodStyle
      },
      title: row.desc + ' — clic para editar'
    }, row.desc), row.cantidad > 1 && /*#__PURE__*/React.createElement("span", {
      title: row.cantidad + " unidades",
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 10,
        fontWeight: 800,
        color: "#60a5fa",
        background: "rgba(96,165,250,0.12)",
        border: "1px solid rgba(96,165,250,0.3)",
        borderRadius: 4,
        padding: "1px 6px",
        whiteSpace: "nowrap",
        flexShrink: 0
      }
    }, "x", row.cantidad), row.nota && /*#__PURE__*/React.createElement(NoteTooltip, {
      nota: row.nota
    }), row.photoUrl && /*#__PURE__*/React.createElement(PhotoTooltip, {
      url: row.photoUrl
    }), row.medioEnvio === "avion" && /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 9,
        fontWeight: 700,
        color: "#a78bfa",
        background: "rgba(167,139,250,0.12)",
        border: "1px solid rgba(167,139,250,0.25)",
        borderRadius: 4,
        padding: "1px 5px",
        whiteSpace: "nowrap",
        marginLeft: 2
      }
    }, "✈️ Avión"), row.medioEnvio === "barco" && /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 9,
        fontWeight: 700,
        color: "#6366f1",
        background: "rgba(99,102,241,0.12)",
        border: "1px solid rgba(99,102,241,0.25)",
        borderRadius: 4,
        padding: "1px 5px",
        whiteSpace: "nowrap",
        marginLeft: 2
      }
    }, "🚢 Barco")), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 10,
        color: "#64748b",
        fontWeight: 600,
        marginTop: 2
      }
    }, row.date)), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        textAlign: "right"
      }
    }, row.priceUSD == null ? /*#__PURE__*/React.createElement(EditableCell, {
      value: row.price,
      color: "#15803d",
      prefix: "$ ",
      onSave: v => patchItem(row.orderId, row.itemId, {
        price: v || 0,
        priceUSD: null
      })
    }) : /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 12,
        color: "#94a3b8"
      }
    }, "—")), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        textAlign: "right"
      }
    }, row.priceUSD != null ? /*#__PURE__*/React.createElement(EditableCell, {
      value: row.priceUSD,
      color: "#6366f1",
      prefix: "U$D ",
      onSave: v => patchItem(row.orderId, row.itemId, {
        priceUSD: v || 0,
        price: (v || 0) * ARS_TO_USD
      })
    }) : /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 12,
        color: "#94a3b8"
      }
    }, "—")), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        textAlign: "right"
      }
    }, row.reservaUSD == null ? /*#__PURE__*/React.createElement(EditableCell, {
      value: row.reserva,
      color: "#10b981",
      prefix: "$ ",
      onSave: v => patchItem(row.orderId, row.itemId, {
        reserva: v || 0,
        reservaUSD: null
      })
    }) : /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 12,
        color: "#94a3b8"
      }
    }, "—")), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        textAlign: "right"
      }
    }, row.reservaUSD != null ? /*#__PURE__*/React.createElement(EditableCell, {
      value: row.reservaUSD,
      color: "#10b981",
      prefix: "U$D ",
      onSave: v => patchItem(row.orderId, row.itemId, {
        reservaUSD: v || 0,
        reserva: (v || 0) * ARS_TO_USD
      })
    }) : /*#__PURE__*/React.createElement("span", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: 12,
        color: "#94a3b8"
      }
    }, "—")), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        fontFamily: "'Sora',sans-serif",
        fontSize: 12,
        color: row.pagado ? "#4ade80" : "#f87171",
        fontWeight: 700,
        textAlign: "right",
        whiteSpace: "nowrap"
      }
    }, row.pagado ? "✓" : /*#__PURE__*/React.createElement("span", null, "U$D ", (row.saldo / ARS_TO_USD).toFixed(0), /*#__PURE__*/React.createElement("span", {
      style: {
        display: "block",
        fontSize: 10,
        color: "#94a3b8",
        fontWeight: 700,
        fontWeight: 400
      }
    }, ars(row.saldo)))), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        textAlign: "right"
      }
    }, /*#__PURE__*/React.createElement(EditableCell, {
      value: row.costo,
      color: "#c2410c",
      prefix: "U$D ",
      onSave: v => patchItem(row.orderId, row.itemId, {
        costo: v
      })
    })), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        textAlign: "right"
      }
    }, /*#__PURE__*/React.createElement(EditableCell, {
      value: row.peso,
      color: "#1d4ed8",
      suffix: " kg",
      onSave: v => patchItem(row.orderId, row.itemId, {
        peso: v
      })
    })), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        fontFamily: "'Sora',sans-serif",
        fontSize: 12,
        color: "#f59e0b",
        textAlign: "right",
        whiteSpace: "nowrap"
      }
    }, row.costoEnvio != null ? `U$D ${row.costoEnvio.toFixed(2)}` : "—"), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "8px 10px",
        fontFamily: "'Sora',sans-serif",
        fontSize: 12,
        textAlign: "right",
        whiteSpace: "nowrap",
        color: row.ganancia != null ? row.ganancia > 0 ? "#34d399" : "#f87171" : "#475569",
        fontWeight: row.ganancia != null ? 700 : 400
      }
    }, row.ganancia != null ? /*#__PURE__*/React.createElement("span", null, "U$D ", row.ganancia.toFixed(0)) : "—"), /*#__PURE__*/React.createElement("td", {
      style: {
        padding: "6px 8px",
        textAlign: "center"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 4,
        flexWrap: "wrap",
        justifyContent: "center"
      }
    }, /*#__PURE__*/React.createElement(ToggleBtn, {
      active: row.enAvion,
      activeColor: "#a78bfa",
      label: "Avión",
      icon: "✈️",
      onToggle: () => patchItem(row.orderId, row.itemId, {
        enAvion: !row.enAvion,
        llegado: false,
        enMiami: false,
        pedidoOnline: false,
        enBarco: false
      })
    }), /*#__PURE__*/React.createElement(ToggleBtn, {
      active: row.llegado,
      activeColor: "#fbbf24",
      label: "ARG",
      icon: "🛬",
      onToggle: () => patchItem(row.orderId, row.itemId, {
        llegado: !row.llegado,
        enMiami: false,
        pedidoOnline: false,
        enAvion: false
      })
    }), /*#__PURE__*/React.createElement(ToggleBtn, {
      active: row.enMiami,
      activeColor: "#fb923c",
      label: "Miami",
      icon: "🌴",
      onToggle: () => patchItem(row.orderId, row.itemId, {
        enMiami: !row.enMiami,
        llegado: false,
        pedidoOnline: false,
        enAvion: false
      })
    }), /*#__PURE__*/React.createElement(ToggleBtn, {
      active: row.pedidoOnline,
      activeColor: "#60a5fa",
      label: "Online",
      icon: "🛒",
      onToggle: () => patchItem(row.orderId, row.itemId, {
        pedidoOnline: !row.pedidoOnline,
        llegado: false,
        enMiami: false,
        enBarco: false,
        enAvion: false
      })
    }), /*#__PURE__*/React.createElement(ToggleBtn, {
      active: row.enBarco,
      activeColor: "#6366f1",
      label: "Barco",
      icon: "🚢",
      onToggle: () => patchItem(row.orderId, row.itemId, {
        enBarco: !row.enBarco,
        llegado: false,
        enMiami: false,
        pedidoOnline: false,
        enAvion: false
      })
    }), !row.cancelado ? /*#__PURE__*/React.createElement("button", {
      onClick: () => patchItem(row.orderId, row.itemId, {
        cancelado: true,
        llegado: false,
        enMiami: false,
        pedidoOnline: false,
        enBarco: false,
        enAvion: false
      }),
      style: {
        padding: "3px 8px",
        borderRadius: 7,
        border: "1px solid rgba(239,68,68,0.3)",
        cursor: "pointer",
        background: "rgba(239,68,68,0.08)",
        color: "#f87171",
        fontFamily: "'Sora',sans-serif",
        fontSize: 10,
        fontWeight: 700,
        whiteSpace: "nowrap"
      }
    }, "✕") : /*#__PURE__*/React.createElement("button", {
      onClick: () => patchItem(row.orderId, row.itemId, {
        cancelado: false
      }),
      style: {
        padding: "3px 8px",
        borderRadius: 7,
        border: "1px solid rgba(34,197,94,0.3)",
        cursor: "pointer",
        background: "rgba(34,197,94,0.08)",
        color: "#4ade80",
        fontFamily: "'Sora',sans-serif",
        fontSize: 10,
        fontWeight: 700,
        whiteSpace: "nowrap"
      }
    }, "↩"))));
  })), /*#__PURE__*/React.createElement("tfoot", null, /*#__PURE__*/React.createElement("tr", {
    style: {
      background: "rgba(167,139,250,0.08)",
      borderTop: "2px solid rgba(167,139,250,0.2)"
    }
  }, /*#__PURE__*/React.createElement("td", {
    colSpan: 2,
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#a78bfa",
      fontWeight: 700
    }
  }, "TOTALES (", activos.length, " · ", totalUnidades, " un.)"), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#15803d",
      fontWeight: 700,
      textAlign: "right"
    }
  }, ars(activos.filter(r => r.priceUSD == null).reduce((a, r) => a + r.price, 0))), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#6366f1",
      fontWeight: 700,
      textAlign: "right"
    }
  }, (() => {
    const v = activos.filter(r => r.priceUSD != null).reduce((a, r) => a + r.priceUSD, 0);
    return v > 0 ? "U$D " + v.toFixed(0) : "—";
  })()), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#10b981",
      fontWeight: 700,
      textAlign: "right"
    }
  }, ars(activos.filter(r => r.reservaUSD == null).reduce((a, r) => a + r.reserva, 0))), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#10b981",
      fontWeight: 700,
      textAlign: "right"
    }
  }, (() => {
    const v = activos.filter(r => r.reservaUSD != null).reduce((a, r) => a + r.reservaUSD, 0);
    return v > 0 ? "U$D " + v.toFixed(0) : "—";
  })()), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#dc2626",
      fontWeight: 700,
      textAlign: "right"
    }
  }, "U$D ", totalSaldosUSD.toFixed(0)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#fb923c",
      fontWeight: 700,
      textAlign: "right"
    }
  }, usd(totalCosto || null)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#60a5fa",
      fontWeight: 700,
      textAlign: "right"
    }
  }, totalPeso > 0 ? `${totalPeso.toFixed(2)} kg` : "—"), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#f59e0b",
      fontWeight: 700,
      textAlign: "right"
    }
  }, usd(totalEnvio || null)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "10px",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#34d399",
      fontWeight: 700,
      textAlign: "right"
    }
  }, totalGanancia > 0 ? `U$D ${totalGanancia.toFixed(0)}` : "—"), /*#__PURE__*/React.createElement("td", null))))), showResumen && Object.keys(clientSummary).length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 24
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 16,
      color: "#e2e8f0",
      fontWeight: 700,
      marginBottom: 14
    }
  }, "👥 Resumen por clienta"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))",
      gap: 8
    }
  }, Object.values(clientSummary).sort((a, b) => b.saldo - a.saldo).map((c, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      background: "#1a1d2e",
      borderRadius: 12,
      padding: "12px 16px",
      border: "1px solid #2a2d3e",
      display: "flex",
      alignItems: "center",
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 34,
      height: 34,
      borderRadius: 10,
      background: "linear-gradient(135deg,#1e1b4b,#3730a3)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Sora',sans-serif",
      fontSize: 14,
      fontWeight: 800,
      color: "#a78bfa",
      flexShrink: 0
    }
  }, c.name[0].toUpperCase()), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 80
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color: "#e2e8f0",
      fontWeight: 600,
      fontWeight: 700
    }
  }, c.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700
    }
  }, c.items, " producto", c.items !== 1 ? "s" : "")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 16
    }
  }, [["Total", ars(c.total), "#e2e8f0"], ["Cobrado", ars(c.cobrado), "#4ade80"], ["Saldo", c.saldo > 0 ? ars(c.saldo) : "✓ Al día", c.saldo > 0 ? "#f87171" : "#4ade80"]].map(([label, val, color]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      textAlign: "right"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      color: "#94a3b8",
      fontWeight: 700,
      letterSpacing: 0.5,
      textTransform: "uppercase"
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color,
      fontWeight: 700
    }
  }, val)))))))), editItem && /*#__PURE__*/React.createElement(EditItemModal, {
    item: editItem.item,
    orderId: editItem.orderId,
    finanzas: finanzas || {},
    onSave: (orderId, itemId, patch) => {
      const order = orders.find(o => o.id === orderId);
      if (!order) return;
      const updatedItems = order.items.map(i => i.id === itemId ? {
        ...i,
        ...patch
      } : i);
      const tp = updatedItems.reduce((a, i) => a + (i.price || 0), 0);
      const tr = updatedItems.reduce((a, i) => a + (i.reserva || 0), 0);
      const ts = updatedItems.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
      onUpdateOrder(orderId, {
        items: updatedItems,
        totalPrice: tp,
        totalReserva: tr,
        totalSaldo: ts
      });
      setEditItem(null);
    },
    onClose: () => setEditItem(null)
  }));
}

// ─── NUMEROS VIEW ────────────────────────────────────────────────────────────
function NumerosView({
  clients = [],
  orders = []
}) {
  const ARS = n => n != null ? "$" + Math.round(n).toLocaleString("es-AR") : "—";
  const USD = n => n != null ? "U$D " + parseFloat(n).toFixed(2) : "—";

  // Calcular por item
  var itemsAll = [];
  clients.forEach(function (client) {
    orders.filter(function (o) {
      return o.status !== "cancelado";
    }).filter(function (o) {
      return o.clientId === client.id;
    }).forEach(function (order) {
      order.items.forEach(function (item) {
        itemsAll.push({
          priceARS: item.priceUSD == null ? item.price || 0 : null,
          priceUSD: item.priceUSD != null ? item.priceUSD : null,
          reservaARS: item.reservaUSD == null ? item.reserva || 0 : null,
          reservaUSD: item.reservaUSD != null ? item.reservaUSD : null,
          costo: item.costo != null ? item.costo : null,
          peso: item.peso != null ? item.peso : null,
          envio: item.sinFlete ? 0 : item.peso != null ? item.peso * USD_POR_KG : null,
          pagado: !!item.pagado,
          llegado: !!item.llegado,
          enMiami: !!item.enMiami,
          pedidoOnline: !!item.pedidoOnline,
          enBarco: !!item.enBarco,
          cancelado: !!item.cancelado
        });
      });
    });
  });

  // Filtros según lógica pedida:
  // Miami + Online + Falta Comprar: sus totales y reservas completos
  // ARG: solo los que no están cobrados (pagado=false)
  var filtraMiami = itemsAll.filter(function (i) {
    return i.enMiami && !i.pagado;
  });
  var filtraOnline = itemsAll.filter(function (i) {
    return i.pedidoOnline && !i.pagado;
  });
  var filtraFaltaComprar = itemsAll.filter(function (i) {
    return !i.llegado && !i.enMiami && !i.pedidoOnline && !i.enBarco && !i.pagado && !i.cancelado;
  });
  var filtraArg = itemsAll.filter(function (i) {
    return i.llegado && !i.pagado;
  });
  // Total general: cada item cuenta UNA SOLA VEZ — mismo criterio que filtro GABY
  var filtraAll = itemsAll.filter(function (i) {
    if (i.pagado) return false;
    return i.enMiami || i.pedidoOnline || i.llegado || !i.llegado && !i.enMiami && !i.pedidoOnline && !i.enBarco && !i.cancelado;
  });
  var sum = function (arr, fn) {
    return arr.reduce(function (a, i) {
      var v = fn(i);
      return a + (v != null ? v : 0);
    }, 0);
  };
  var grupos = [{
    label: "🌴 Miami",
    items: filtraMiami
  }, {
    label: "🛒 Online",
    items: filtraOnline
  }, {
    label: "🛍️ Falta Comprar",
    items: filtraFaltaComprar
  }, {
    label: "✈️ ARG (sin cobrar)",
    items: filtraArg
  }];
  var totalItems = filtraAll;
  var s = {
    label: "TOTAL GENERAL",
    items: totalItems
  };
  var Card = function (props) {
    var g = props.g;
    var ventaARS = sum(g.items, function (i) {
      return i.priceARS;
    });
    var ventaUSD = sum(g.items, function (i) {
      return i.priceUSD;
    });
    var resARS = sum(g.items, function (i) {
      return i.reservaARS;
    });
    var resUSD = sum(g.items, function (i) {
      return i.reservaUSD;
    });
    var costo = sum(g.items, function (i) {
      return i.costo;
    });
    var peso = sum(g.items, function (i) {
      return i.peso;
    });
    var envio = sum(g.items, function (i) {
      return i.envio;
    });
    var ganancia = sum(g.items, function (i) {
      return i.costo != null && i.envio != null && (i.priceUSD != null || i.priceARS != null) ? (i.priceUSD != null ? i.priceUSD : 0) - i.costo - i.envio : null;
    });
    var isTotal = props.isTotal;
    return /*#__PURE__*/React.createElement("div", {
      style: {
        background: isTotal ? "#1e1b4b" : "#0f1117",
        border: isTotal ? "2px solid #6366f1" : "1px solid #2a2d3e",
        borderRadius: 14,
        padding: "20px 24px",
        marginBottom: 16
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: "'Sora',sans-serif",
        fontSize: isTotal ? 16 : 14,
        fontWeight: 800,
        color: isTotal ? "#a5b4fc" : "#e2e8f0",
        marginBottom: 14
      }
    }, g.label, " ", /*#__PURE__*/React.createElement("span", {
      style: {
        fontWeight: 400,
        fontSize: 11,
        color: isTotal ? "#6366f1" : "#94a3b8"
      }
    }, "(", g.items.length, " productos)")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))",
        gap: 10
      }
    }, [["Ventas ARS", ventaARS > 0 ? ARS(ventaARS) : "—", "#8b5cf6"], ["Ventas USD", ventaUSD > 0 ? USD(ventaUSD) : "—", "#6366f1"], ["Reservas ARS", resARS > 0 ? ARS(resARS) : "—", "#10b981"], ["Reservas USD", resUSD > 0 ? USD(resUSD) : "—", "#059669"], ["Costo USD", costo > 0 ? USD(costo) : "—", "#f59e0b"], ["Envío x" + USD_POR_KG, envio > 0 ? USD(envio) : "—", "#f97316"], ["Peso total", peso > 0 ? peso.toFixed(3) + " kg" : "—", "#60a5fa"], ["Ganancia USD", ganancia > 0 ? USD(ganancia) : "—", "#34d399"]].map(function (row) {
      return /*#__PURE__*/React.createElement("div", {
        key: row[0],
        style: {
          background: isTotal ? "rgba(99,102,241,0.1)" : "white",
          borderRadius: 10,
          padding: "10px 14px",
          border: isTotal ? "1px solid rgba(99,102,241,0.2)" : "1px solid #1a1d2e"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontFamily: "'Sora',sans-serif",
          fontSize: 10,
          color: isTotal ? "#818cf8" : "#64748b",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 0.5,
          marginBottom: 4
        }
      }, row[0]), /*#__PURE__*/React.createElement("div", {
        style: {
          fontFamily: "'Sora',sans-serif",
          fontSize: 15,
          color: row[2],
          fontWeight: 800
        }
      }, row[1]));
    })));
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1200,
      margin: "0 auto"
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 20,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 4
    }
  }, "🔢 Números"), /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#64748b",
      marginBottom: 24
    }
  }, "Miami, Online y Falta Comprar: todos los pendientes. ARG: solo sin cobrar. ARS y USD se muestran por separado."), grupos.map(function (g) {
    return /*#__PURE__*/React.createElement(Card, {
      key: g.label,
      g: g,
      isTotal: false
    });
  }), /*#__PURE__*/React.createElement(Card, {
    g: {
      label: "TOTAL GENERAL",
      items: totalItems
    },
    isTotal: true
  }));
}

// ─── CUENTA CORRIENTE ─────────────────────────────────────────────────────────
function CuentaCorriente({
  client,
  orders = [],
  onUpdateOrder,
  showPago,
  onClosePago
}) {
  const [montoPago, setMontoPago] = React.useState("");
  const [monedaPago, setMonedaPago] = React.useState("ARS");
  const [descPago, setDescPago] = React.useState("");
  const ARS_TC = ARS_TO_USD;

  // Calcular deuda total por moneda
  const allItems = orders.flatMap(o => o.items || []);
  const deudaARS = allItems.filter(i => !i.pagado && i.priceUSD == null).reduce((a, i) => a + Math.max(0, (i.price || 0) - (i.reserva || 0)), 0);
  const deudaUSD = allItems.filter(i => !i.pagado && i.priceUSD != null).reduce((a, i) => a + Math.max(0, (i.priceUSD || 0) - (i.reservaUSD != null ? i.reservaUSD : (i.reserva || 0) / ARS_TC)), 0);

  // Historial de pagos del cliente
  const pagos = (client.pagos || []).slice().reverse();
  const registrarPago = () => {
    const monto = parseFloat(montoPago);
    if (!monto || monto <= 0) return;
    const nuevoPago = {
      id: Date.now().toString(),
      fecha: new Date().toLocaleDateString("es-AR"),
      monto,
      moneda: monedaPago,
      desc: descPago || "Pago recibido"
    };

    // Aplicar pago a productos pendientes (del más antiguo al más nuevo)
    var montoRestante = monedaPago === "ARS" ? monto : monto;
    var updatedOrders = [];

    // Ordenar pedidos por fecha (más antiguos primero)
    var pedidosOrdenados = orders.slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    pedidosOrdenados.forEach(order => {
      var itemsActualizados = (order.items || []).map(item => {
        if (item.pagado || montoRestante <= 0) return item;
        // Solo aplicar pago de la moneda correcta
        if (monedaPago === "ARS" && item.priceUSD != null) return item;
        if (monedaPago === "USD" && item.priceUSD == null) return item;
        var saldoItem = monedaPago === "ARS" ? Math.max(0, (item.price || 0) - (item.reserva || 0)) : Math.max(0, (item.priceUSD || 0) - (item.reservaUSD != null ? item.reservaUSD : (item.reserva || 0) / ARS_TC));
        if (saldoItem <= 0) return item;
        if (montoRestante >= saldoItem) {
          montoRestante -= saldoItem;
          return {
            ...item,
            pagado: true,
            fechaPago: today()
          };
        }
        return item;
      });
      var cambio = itemsActualizados.some((it, idx) => it.pagado !== (order.items[idx] || {}).pagado);
      if (cambio) {
        var tp = itemsActualizados.reduce((a, i) => a + (i.price || 0), 0);
        var tr = itemsActualizados.reduce((a, i) => a + (i.reserva || 0), 0);
        var ts = itemsActualizados.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
        onUpdateOrder(order.id, {
          items: itemsActualizados,
          totalPrice: tp,
          totalReserva: tr,
          totalSaldo: ts
        });
      }
    });

    // Guardar pago en historial del cliente
    // Usamos onUpdateOrder con un patch especial para el cliente
    // Como no tenemos onUpdateClient aquí, guardamos en localStorage temporalmente
    // y lo manejamos via client.pagos
    var pagosActuales = client.pagos || [];
    onUpdateOrder("__client_pago__" + client.id, {
      clientId: client.id,
      pago: nuevoPago,
      pagosActuales
    });
    setMontoPago("");
    setDescPago("");
    onClosePago();
  };
  const inp = {
    fontFamily: "'Sora',sans-serif",
    fontSize: 14,
    border: "1.5px solid #e2e8f0",
    borderRadius: 10,
    padding: "10px 12px",
    width: "100%",
    boxSizing: "border-box",
    outline: "none"
  };
  const lbl = {
    fontFamily: "'Sora',sans-serif",
    fontSize: 11,
    fontWeight: 700,
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 5,
    display: "block"
  };
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 12,
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1.5px solid #fee2e2",
      borderRadius: 14,
      padding: "18px 20px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      color: "#ef4444",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 6
    }
  }, "Deuda en ARS"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 24,
      fontWeight: 800,
      color: deudaARS > 0 ? "#ef4444" : "#22c55e"
    }
  }, deudaARS > 0 ? "$ " + deudaARS.toLocaleString("es-AR") : "✓ Al día")), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1.5px solid #fee2e2",
      borderRadius: 14,
      padding: "18px 20px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      color: "#ef4444",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 6
    }
  }, "Deuda en USD"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 24,
      fontWeight: 800,
      color: deudaUSD > 0 ? "#ef4444" : "#22c55e"
    }
  }, deudaUSD > 0 ? "U$D " + deudaUSD.toFixed(2) : "✓ Al día"))), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 14,
      overflow: "hidden",
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "14px 18px",
      borderBottom: "1px solid #1a1d2e",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 700,
      color: "#e2e8f0"
    }
  }, "💳 Historial de pagos"), pagos.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "32px",
      textAlign: "center",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color: "#94a3b8"
    }
  }, "Sin pagos registrados aún") : pagos.map(p => /*#__PURE__*/React.createElement("div", {
    key: p.id,
    style: {
      padding: "12px 18px",
      borderBottom: "1px solid #0f1117",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 600,
      color: "#e2e8f0"
    }
  }, p.desc), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#94a3b8",
      marginTop: 2
    }
  }, p.fecha)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 15,
      fontWeight: 800,
      color: "#22c55e"
    }
  }, p.moneda === "ARS" ? "$ " + p.monto.toLocaleString("es-AR") : "U$D " + p.monto.toFixed(2))))), showPago && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.5)",
      zIndex: 1000,
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    },
    onClick: onClosePago
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      borderRadius: 18,
      padding: "28px",
      width: 380,
      boxShadow: "0 20px 60px rgba(0,0,0,0.2)"
    },
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 16,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 20
    }
  }, "💳 Registrar pago — ", client.name), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Moneda"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, ["ARS", "USD"].map(m => /*#__PURE__*/React.createElement("button", {
    key: m,
    onClick: () => setMonedaPago(m),
    style: {
      flex: 1,
      padding: "10px",
      borderRadius: 10,
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 700,
      background: monedaPago === m ? "#6366f1" : "#0f1117",
      border: monedaPago === m ? "1px solid #6366f1" : "1px solid #2a2d3e",
      color: monedaPago === m ? "#fff" : "#64748b"
    }
  }, m)))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Monto ", monedaPago === "ARS" ? "($)" : "(U$D)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: montoPago,
    onChange: e => setMontoPago(e.target.value),
    placeholder: monedaPago === "ARS" ? "150000" : "100",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Descripción (opcional)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "text",
    value: descPago,
    onChange: e => setDescPago(e.target.value),
    placeholder: "Pago parcial, transferencia, etc."
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClosePago,
    style: {
      flex: 1,
      padding: "12px",
      borderRadius: 12,
      border: "1px solid #2a2d3e",
      background: "#0f1117",
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 600,
      color: "#64748b"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: registrarPago,
    style: {
      flex: 2,
      padding: "12px",
      borderRadius: 12,
      border: "none",
      background: "linear-gradient(135deg,#22c55e,#16a34a)",
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 700,
      color: "#fff"
    }
  }, "✓ Confirmar pago")))));
}

// ─── CUENTAS CORRIENTES VIEW ─────────────────────────────────────────────────
function CuentasView({
  clients = [],
  orders = [],
  onUpdateOrder,
  onUpdateClient
}) {
  const [selected, setSelected] = React.useState(null); // client seleccionado
  const [showPago, setShowPago] = React.useState(false);
  const [montoPago, setMontoPago] = React.useState("");
  const [monedaPago, setMonedaPago] = React.useState("ARS");
  const [descPago, setDescPago] = React.useState("");
  const [search, setSearch] = React.useState("");
  const ARS_TC = ARS_TO_USD;
  const getDeuda = client => {
    const cOrders = orders.filter(o => o.clientId === client.id && o.status !== "cancelado");
    const items = cOrders.flatMap(o => o.items || []);
    const deudaARS = items.filter(i => !i.pagado && i.priceUSD == null).reduce((a, i) => a + Math.max(0, (i.price || 0) - (i.reserva || 0)), 0);
    const deudaUSD = items.filter(i => !i.pagado && i.priceUSD != null).reduce((a, i) => a + Math.max(0, (i.priceUSD || 0) - (i.reservaUSD != null ? i.reservaUSD : (i.reserva || 0) / ARS_TC)), 0);
    return {
      deudaARS,
      deudaUSD
    };
  };
  const registrarPago = () => {
    if (!selected) return;
    const monto = parseFloat(montoPago);
    if (!monto || monto <= 0) return;
    const nuevoPago = {
      id: Date.now().toString(),
      fecha: new Date().toLocaleDateString("es-AR"),
      monto,
      moneda: monedaPago,
      desc: descPago || "Pago recibido"
    };

    // Aplicar pago a productos pendientes del más antiguo al más nuevo
    var montoRestante = monto;
    var pedidosOrdenados = orders.filter(o => o.clientId === selected.id && o.status !== "cancelado").slice().sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    pedidosOrdenados.forEach(order => {
      var itemsActualizados = (order.items || []).map(item => {
        if (item.pagado || montoRestante <= 0) return item;
        if (monedaPago === "ARS" && item.priceUSD != null) return item;
        if (monedaPago === "USD" && item.priceUSD == null) return item;
        var saldoItem = monedaPago === "ARS" ? Math.max(0, (item.price || 0) - (item.reserva || 0)) : Math.max(0, (item.priceUSD || 0) - (item.reservaUSD != null ? item.reservaUSD : (item.reserva || 0) / ARS_TC));
        if (saldoItem <= 0) return item;
        if (montoRestante >= saldoItem) {
          montoRestante -= saldoItem;
          return {
            ...item,
            pagado: true,
            fechaPago: today()
          };
        }
        return item;
      });
      var cambio = itemsActualizados.some((it, idx) => it.pagado !== (order.items[idx] || {}).pagado);
      if (cambio) {
        var tp = itemsActualizados.reduce((a, i) => a + (i.price || 0), 0);
        var tr = itemsActualizados.reduce((a, i) => a + (i.reserva || 0), 0);
        var ts = itemsActualizados.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0);
        onUpdateOrder(order.id, {
          items: itemsActualizados,
          totalPrice: tp,
          totalReserva: tr,
          totalSaldo: ts
        });
      }
    });

    // Guardar pago en historial del cliente
    var pagosActuales = selected.pagos || [];
    onUpdateClient(selected.id, {
      pagos: [...pagosActuales, nuevoPago]
    });
    setSelected(prev => ({
      ...prev,
      pagos: [...pagosActuales, nuevoPago]
    }));
    setMontoPago("");
    setDescPago("");
    setShowPago(false);
  };
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const inp = {
    ...s,
    fontSize: 14,
    border: "1.5px solid #2a2d3e",
    borderRadius: 10,
    padding: "10px 12px",
    width: "100%",
    boxSizing: "border-box",
    outline: "none",
    background: "#1e2235",
    color: "#e2e8f0"
  };
  const lbl = {
    ...s,
    fontSize: 11,
    fontWeight: 700,
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 5,
    display: "block"
  };

  // Vista detalle de una clienta
  if (selected) {
    const {
      deudaARS,
      deudaUSD
    } = getDeuda(selected);
    const pagos = (selected.pagos || []).slice().reverse();
    return /*#__PURE__*/React.createElement("div", {
      style: {
        maxWidth: 700,
        margin: "0 auto"
      }
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => setSelected(null),
      style: {
        ...s,
        background: "none",
        border: "none",
        color: "#94a3b8",
        cursor: "pointer",
        fontSize: 13,
        marginBottom: 20,
        display: "flex",
        alignItems: "center",
        gap: 6
      }
    }, "← Volver"), /*#__PURE__*/React.createElement("h2", {
      style: {
        ...s,
        fontSize: 20,
        fontWeight: 800,
        color: "#e2e8f0",
        marginBottom: 4
      }
    }, "💳 ", selected.name), /*#__PURE__*/React.createElement("p", {
      style: {
        ...s,
        fontSize: 12,
        color: "#64748b",
        marginBottom: 24
      }
    }, "Cuenta corriente"), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 12,
        marginBottom: 20
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        background: "#1a1d2e",
        border: "1.5px solid rgba(239,68,68,0.2)",
        borderRadius: 14,
        padding: "18px 20px"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 11,
        fontWeight: 700,
        color: "#f87171",
        textTransform: "uppercase",
        letterSpacing: 0.5,
        marginBottom: 6
      }
    }, "Deuda en ARS"), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 22,
        fontWeight: 800,
        color: deudaARS > 0 ? "#f87171" : "#4ade80"
      }
    }, deudaARS > 0 ? "$ " + deudaARS.toLocaleString("es-AR") : "✓ Al día")), /*#__PURE__*/React.createElement("div", {
      style: {
        background: "#1a1d2e",
        border: "1.5px solid rgba(239,68,68,0.2)",
        borderRadius: 14,
        padding: "18px 20px"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 11,
        fontWeight: 700,
        color: "#f87171",
        textTransform: "uppercase",
        letterSpacing: 0.5,
        marginBottom: 6
      }
    }, "Deuda en USD"), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 22,
        fontWeight: 800,
        color: deudaUSD > 0 ? "#f87171" : "#4ade80"
      }
    }, deudaUSD > 0 ? "U$D " + deudaUSD.toFixed(2) : "✓ Al día"))), /*#__PURE__*/React.createElement("button", {
      onClick: () => setShowPago(true),
      style: {
        ...s,
        width: "100%",
        padding: "12px",
        borderRadius: 12,
        border: "none",
        cursor: "pointer",
        background: "linear-gradient(135deg,#22c55e,#16a34a)",
        color: "#fff",
        fontSize: 13,
        fontWeight: 700,
        marginBottom: 20
      }
    }, "+ Registrar pago"), /*#__PURE__*/React.createElement("div", {
      style: {
        background: "#1a1d2e",
        border: "1px solid #2a2d3e",
        borderRadius: 14,
        overflow: "hidden"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        padding: "14px 18px",
        borderBottom: "1px solid #2a2d3e",
        ...s,
        fontSize: 13,
        fontWeight: 700,
        color: "#e2e8f0"
      }
    }, "Historial de pagos"), pagos.length === 0 ? /*#__PURE__*/React.createElement("div", {
      style: {
        padding: "32px",
        textAlign: "center",
        ...s,
        fontSize: 13,
        color: "#4a5568"
      }
    }, "Sin pagos registrados aún") : pagos.map(p => /*#__PURE__*/React.createElement("div", {
      key: p.id,
      style: {
        padding: "12px 18px",
        borderBottom: "1px solid #1e2235",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between"
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 13,
        fontWeight: 600,
        color: "#e2e8f0"
      }
    }, p.desc), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 11,
        color: "#64748b",
        marginTop: 2
      }
    }, p.fecha)), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 15,
        fontWeight: 800,
        color: "#4ade80"
      }
    }, p.moneda === "ARS" ? "$ " + p.monto.toLocaleString("es-AR") : "U$D " + p.monto.toFixed(2))))), showPago && /*#__PURE__*/React.createElement("div", {
      style: {
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.7)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      },
      onClick: () => setShowPago(false)
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        background: "#1a1d2e",
        borderRadius: 18,
        padding: "28px",
        width: 380,
        border: "1px solid #2a2d3e"
      },
      onClick: e => e.stopPropagation()
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 16,
        fontWeight: 800,
        color: "#e2e8f0",
        marginBottom: 20
      }
    }, "💳 Registrar pago — ", selected.name), /*#__PURE__*/React.createElement("div", {
      style: {
        marginBottom: 14
      }
    }, /*#__PURE__*/React.createElement("label", {
      style: lbl
    }, "Moneda"), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 8
      }
    }, ["ARS", "USD"].map(m => /*#__PURE__*/React.createElement("button", {
      key: m,
      onClick: () => setMonedaPago(m),
      style: {
        flex: 1,
        padding: "10px",
        ...s,
        fontSize: 13,
        fontWeight: 700,
        borderRadius: 10,
        cursor: "pointer",
        background: monedaPago === m ? "#6366f1" : "#1e2235",
        border: monedaPago === m ? "1px solid #6366f1" : "1px solid #2a2d3e",
        color: monedaPago === m ? "#fff" : "#94a3b8"
      }
    }, m)))), /*#__PURE__*/React.createElement("div", {
      style: {
        marginBottom: 14
      }
    }, /*#__PURE__*/React.createElement("label", {
      style: lbl
    }, "Monto ", monedaPago === "ARS" ? "($)" : "(U$D)"), /*#__PURE__*/React.createElement("input", {
      style: inp,
      type: "number",
      value: montoPago,
      onChange: e => setMontoPago(e.target.value),
      placeholder: monedaPago === "ARS" ? "150000" : "100",
      autoFocus: true
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        marginBottom: 20
      }
    }, /*#__PURE__*/React.createElement("label", {
      style: lbl
    }, "Descripción (opcional)"), /*#__PURE__*/React.createElement("input", {
      style: inp,
      type: "text",
      value: descPago,
      onChange: e => setDescPago(e.target.value),
      placeholder: "Transferencia, efectivo, etc."
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 10
      }
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => setShowPago(false),
      style: {
        flex: 1,
        padding: "12px",
        borderRadius: 12,
        border: "1px solid #2a2d3e",
        background: "#1e2235",
        cursor: "pointer",
        ...s,
        fontSize: 13,
        fontWeight: 600,
        color: "#94a3b8"
      }
    }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
      onClick: registrarPago,
      style: {
        flex: 2,
        padding: "12px",
        borderRadius: 12,
        border: "none",
        background: "linear-gradient(135deg,#22c55e,#16a34a)",
        cursor: "pointer",
        ...s,
        fontSize: 13,
        fontWeight: 700,
        color: "#fff"
      }
    }, "✓ Confirmar pago")))));
  }

  // Vista lista de clientas con deuda
  const filtered = clients.filter(c => coincideBusqueda(c.name, search)).map(c => ({
    ...c,
    ...getDeuda(c)
  })).sort((a, b) => b.deudaARS + b.deudaUSD * ARS_TC - (a.deudaARS + a.deudaUSD * ARS_TC));
  const totalDeudaARS = filtered.reduce((a, c) => a + c.deudaARS, 0);
  const totalDeudaUSD = filtered.reduce((a, c) => a + c.deudaUSD, 0);
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 20,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 4
    }
  }, "💳 Cuentas Corrientes"), /*#__PURE__*/React.createElement("p", {
    style: {
      ...s,
      fontSize: 12,
      color: "#64748b",
      marginBottom: 20
    }
  }, "Clientas ordenadas por mayor deuda. Hacé clic para ver el detalle y registrar pagos."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 12,
      marginBottom: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 12,
      padding: "16px 20px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      fontWeight: 700,
      color: "#f87171",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 4
    }
  }, "Total deuda ARS"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 20,
      fontWeight: 800,
      color: "#f87171"
    }
  }, totalDeudaARS > 0 ? "$ " + totalDeudaARS.toLocaleString("es-AR") : "✓ Todo al día")), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 12,
      padding: "16px 20px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      fontWeight: 700,
      color: "#f87171",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 4
    }
  }, "Total deuda USD"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 20,
      fontWeight: 800,
      color: "#f87171"
    }
  }, totalDeudaUSD > 0 ? "U$D " + totalDeudaUSD.toFixed(2) : "✓ Todo al día"))), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      marginBottom: 16,
      fontSize: 13
    },
    value: search,
    onChange: e => setSearch(e.target.value),
    placeholder: "Buscar clienta..."
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      gap: 8
    }
  }, filtered.map(c => {
    const sinDeuda = c.deudaARS === 0 && c.deudaUSD === 0;
    return /*#__PURE__*/React.createElement("div", {
      key: c.id,
      onClick: () => setSelected(c),
      style: {
        background: "#1a1d2e",
        border: `1px solid ${sinDeuda ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}`,
        borderRadius: 12,
        padding: "14px 18px",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        transition: "border .15s,background .15s"
      },
      onMouseEnter: e => e.currentTarget.style.background = "#1e2235",
      onMouseLeave: e => e.currentTarget.style.background = "#1a1d2e"
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 14,
        fontWeight: 700,
        color: "#e2e8f0"
      }
    }, c.name), /*#__PURE__*/React.createElement("div", {
      style: {
        textAlign: "right"
      }
    }, sinDeuda ? /*#__PURE__*/React.createElement("span", {
      style: {
        ...s,
        fontSize: 13,
        fontWeight: 700,
        color: "#4ade80"
      }
    }, "✓ Al día") : /*#__PURE__*/React.createElement("div", null, c.deudaARS > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 13,
        fontWeight: 700,
        color: "#f87171"
      }
    }, "$ ", c.deudaARS.toLocaleString("es-AR")), c.deudaUSD > 0 && /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 13,
        fontWeight: 700,
        color: "#fb923c"
      }
    }, "U$D ", c.deudaUSD.toFixed(2)))));
  })));
}

// ─── FINANZAS VIEW ────────────────────────────────────────────────────────────
function FinanzasView({
  finanzas,
  onSave,
  clients,
  orders
}) {
  const cuentas = finanzas.cuentas || [];
  const movimientos = finanzas.movimientos || [];
  const cierres = finanzas.cierres || [];
  const [vista, setVista] = React.useState("resumen"); // resumen | cuenta | nueva-cuenta | cierre

  // Totales de planilla (filtro Todos, sin pagados)
  const ARS_TC = ARS_TO_USD;
  const allItems = (orders || []).filter(o => o.status !== "cancelado").flatMap(o => o.items || []).filter(i => !i.pagado);
  const planVentas = allItems.reduce((a, i) => a + (i.priceUSD != null ? i.priceUSD : (i.price || 0) / ARS_TC), 0);
  const planCobrado = allItems.reduce((a, i) => a + (i.reservaUSD != null ? i.reservaUSD : (i.reserva || 0) / ARS_TC), 0);
  const planSaldo = Math.max(0, planVentas - planCobrado);
  const planCosto = allItems.filter(i => i.costo != null).reduce((a, i) => a + i.costo, 0);
  const [cuentaId, setCuentaId] = React.useState(null);
  const [showMov, setShowMov] = React.useState(false);
  const [showNuevaCuenta, setShowNuevaCuenta] = React.useState(false);
  const [showCierre, setShowCierre] = React.useState(false);

  // Form nueva cuenta
  const [ncNombre, setNcNombre] = React.useState("");
  const [ncMoneda, setNcMoneda] = React.useState("ARS"); // ARS | USD | AMBAS

  // Form movimiento
  const [movCuentaId, setMovCuentaId] = React.useState("");
  const [movTipo, setMovTipo] = React.useState("entrada"); // entrada | salida
  const [movMonto, setMovMonto] = React.useState("");
  const [movMoneda, setMovMoneda] = React.useState("ARS");
  const [movDesc, setMovDesc] = React.useState("");
  const [movFecha, setMovFecha] = React.useState(new Date().toLocaleDateString("es-AR"));
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const inp = {
    ...s,
    fontSize: 13,
    border: "1.5px solid #2a2d3e",
    borderRadius: 10,
    padding: "9px 12px",
    width: "100%",
    boxSizing: "border-box",
    outline: "none",
    background: "#1e2235",
    color: "#e2e8f0"
  };
  const lbl = {
    ...s,
    fontSize: 10,
    fontWeight: 700,
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
    display: "block"
  };
  const mesActual = () => {
    const d = new Date();
    return d.getMonth() + 1 + "/" + d.getFullYear();
  };
  const formatMes = m => {
    const [mes, año] = m.split("/");
    const nombres = ["", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    return (nombres[parseInt(mes)] || mes) + " " + año;
  };
  const getSaldoCuenta = (cid, moneda, hastaFecha = null) => {
    const movs = movimientos.filter(m => m.cuentaId === cid && m.moneda === moneda && (!hastaFecha || m.mes <= hastaFecha));
    return movs.reduce((a, m) => a + (m.tipo === "entrada" ? m.recibido && m.recibidoMonto != null ? m.recibidoMonto : m.monto : -m.monto), 0);
  };
  const guardarCuenta = () => {
    if (!ncNombre.trim()) return;
    const nueva = {
      id: Date.now().toString(),
      nombre: ncNombre.trim(),
      moneda: ncMoneda,
      createdAt: new Date().toLocaleDateString("es-AR")
    };
    onSave({
      ...finanzas,
      cuentas: [...cuentas, nueva]
    });
    setNcNombre("");
    setNcMoneda("ARS");
    setShowNuevaCuenta(false);
  };
  const eliminarCuenta = id => {
    if (!confirm("¿Eliminar esta cuenta?")) return;
    onSave({
      ...finanzas,
      cuentas: cuentas.filter(c => c.id !== id),
      movimientos: movimientos.filter(m => m.cuentaId !== id)
    });
  };
  const guardarMovimiento = () => {
    const monto = parseFloat(movMonto);
    if (!movCuentaId || !monto || monto <= 0) return;
    const nuevo = {
      id: Date.now().toString(),
      cuentaId: movCuentaId,
      tipo: movTipo,
      monto,
      moneda: movMoneda,
      desc: movDesc || (movTipo === "entrada" ? "Ingreso" : "Egreso"),
      fecha: movFecha,
      mes: mesActual()
    };
    onSave({
      ...finanzas,
      movimientos: [...movimientos, nuevo]
    });
    setMovMonto("");
    setMovDesc("");
    setShowMov(false);
  };
  const hacerCierre = () => {
    const mes = mesActual();
    if (cierres.find(c => c.mes === mes)) {
      alert("Ya hay un cierre para " + formatMes(mes));
      return;
    }
    const snapshot = cuentas.map(c => {
      const monedas = c.moneda === "AMBAS" ? ["ARS", "USD"] : [c.moneda];
      return {
        cuentaId: c.id,
        nombre: c.nombre,
        saldos: monedas.map(mon => ({
          moneda: mon,
          saldo: getSaldoCuenta(c.id, mon)
        }))
      };
    });
    const cierre = {
      id: Date.now().toString(),
      mes,
      fecha: new Date().toLocaleDateString("es-AR"),
      snapshot
    };
    onSave({
      ...finanzas,
      cierres: [...cierres, cierre]
    });
    alert("✓ Cierre de " + formatMes(mes) + " guardado");
  };
  const ars = n => "$ " + Math.round(n).toLocaleString("es-AR");
  const usd = n => "U$D " + parseFloat(n).toFixed(2);

  // ── Vista detalle de una cuenta ───────────────────────────────────────────
  const cuentaActual = cuentas.find(c => c.id === cuentaId);
  if (vista === "cuenta" && cuentaActual) {
    const movsCuenta = movimientos.filter(m => m.cuentaId === cuentaId).slice().reverse();
    const monedas = cuentaActual.moneda === "AMBAS" ? ["ARS", "USD"] : [cuentaActual.moneda];
    return /*#__PURE__*/React.createElement("div", {
      style: {
        maxWidth: 700,
        margin: "0 auto"
      }
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => setVista("resumen"),
      style: {
        ...s,
        background: "none",
        border: "none",
        color: "#94a3b8",
        cursor: "pointer",
        fontSize: 13,
        marginBottom: 20
      }
    }, "← Volver"), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 20
      }
    }, /*#__PURE__*/React.createElement("h2", {
      style: {
        ...s,
        fontSize: 20,
        fontWeight: 800,
        color: "#e2e8f0",
        margin: 0
      }
    }, "🏦 ", cuentaActual.nombre), /*#__PURE__*/React.createElement("button", {
      onClick: () => {
        setMovCuentaId(cuentaId);
        setMovMoneda(cuentaActual.moneda === "AMBAS" ? "ARS" : cuentaActual.moneda);
        setShowMov(true);
      },
      style: {
        ...s,
        padding: "8px 16px",
        borderRadius: 10,
        border: "none",
        cursor: "pointer",
        background: "#6366f1",
        color: "#fff",
        fontSize: 12,
        fontWeight: 700
      }
    }, "+ Movimiento")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "grid",
        gridTemplateColumns: monedas.length > 1 ? "1fr 1fr" : "1fr",
        gap: 12,
        marginBottom: 20
      }
    }, monedas.map(mon => {
      const saldo = getSaldoCuenta(cuentaId, mon);
      return /*#__PURE__*/React.createElement("div", {
        key: mon,
        style: {
          background: "#1a1d2e",
          border: "1px solid #2a2d3e",
          borderRadius: 12,
          padding: "16px 20px"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          ...s,
          fontSize: 10,
          fontWeight: 700,
          color: "#64748b",
          textTransform: "uppercase",
          marginBottom: 4
        }
      }, "Saldo ", mon), /*#__PURE__*/React.createElement("div", {
        style: {
          ...s,
          fontSize: 22,
          fontWeight: 800,
          color: saldo >= 0 ? "#4ade80" : "#f87171"
        }
      }, mon === "ARS" ? ars(saldo) : usd(saldo)));
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        background: "#1a1d2e",
        border: "1px solid #2a2d3e",
        borderRadius: 14,
        overflow: "hidden"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        padding: "12px 18px",
        borderBottom: "1px solid #2a2d3e",
        ...s,
        fontSize: 13,
        fontWeight: 700,
        color: "#e2e8f0"
      }
    }, "Historial de movimientos"), movsCuenta.length === 0 ? /*#__PURE__*/React.createElement("div", {
      style: {
        padding: "28px",
        textAlign: "center",
        ...s,
        fontSize: 13,
        color: "#4a5568"
      }
    }, "Sin movimientos aún") : movsCuenta.map(m => /*#__PURE__*/React.createElement("div", {
      key: m.id,
      style: {
        padding: "11px 18px",
        borderBottom: "1px solid #1e2235",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 13,
        fontWeight: 600,
        color: "#e2e8f0"
      }
    }, m.tipo === "entrada" ? "↓" : "↑", " ", m.desc), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 11,
        color: "#94a3b8",
        marginTop: 2
      }
    }, m.fecha, m.recibido ? " · Recibido" + (Math.abs(m.recibidoMonto - m.monto) > margenPlata(m.moneda) ? ": " + mostrarPlata(m.recibidoMonto, m.moneda) : "") : "")), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexShrink: 0
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 14,
        fontWeight: 800,
        color: m.tipo === "entrada" ? "#4ade80" : "#f87171"
      }
    }, m.tipo === "salida" ? "-" : "+", "  ", m.moneda === "ARS" ? ars(m.monto) : usd(m.monto)), /*#__PURE__*/React.createElement("button", {
      onClick: () => {
        if (window.confirm("¿Eliminar este movimiento?")) onSave({
          ...finanzas,
          movimientos: movimientos.filter(x => x.id !== m.id)
        });
      },
      style: {
        background: "rgba(239,68,68,0.1)",
        border: "1px solid rgba(239,68,68,0.2)",
        borderRadius: 6,
        padding: "3px 8px",
        cursor: "pointer",
        color: "#f87171",
        ...s,
        fontSize: 11,
        fontWeight: 700,
        flexShrink: 0
      }
    }, "🗑"))))));
  }

  // ── Vista resumen ─────────────────────────────────────────────────────────
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 20,
      flexWrap: "wrap",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 20,
      fontWeight: 800,
      color: "#e2e8f0",
      margin: 0
    }
  }, "💰 Cuentas y saldos"), /*#__PURE__*/React.createElement("p", {
    style: {
      ...s,
      fontSize: 12,
      color: "#64748b",
      marginTop: 4,
      marginBottom: 0
    }
  }, "Saldos y movimientos por cuenta")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowNuevaCuenta(true),
    style: {
      ...s,
      padding: "8px 14px",
      borderRadius: 10,
      border: "1px solid #2a2d3e",
      cursor: "pointer",
      background: "#1e2235",
      color: "#94a3b8",
      fontSize: 12,
      fontWeight: 600
    }
  }, "+ Nueva cuenta"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      setMovCuentaId(cuentas[0]?.id || "");
      setShowMov(true);
    },
    style: {
      ...s,
      padding: "8px 14px",
      borderRadius: 10,
      border: "none",
      cursor: "pointer",
      background: "#6366f1",
      color: "#fff",
      fontSize: 12,
      fontWeight: 700
    }
  }, "+ Movimiento"), /*#__PURE__*/React.createElement("button", {
    onClick: hacerCierre,
    style: {
      ...s,
      padding: "8px 14px",
      borderRadius: 10,
      border: "1px solid rgba(251,191,36,0.3)",
      cursor: "pointer",
      background: "rgba(251,191,36,0.08)",
      color: "#fbbf24",
      fontSize: 12,
      fontWeight: 700
    }
  }, "📌 Guardar saldos del mes"))), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 14,
      padding: "18px 22px",
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      fontWeight: 700,
      color: "#64748b",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 14
    }
  }, "📊 Resumen planilla general (productos sin cobrar)"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))",
      gap: 10
    }
  }, [["Ventas totales", "U$D " + planVentas.toFixed(0), "#a78bfa"], ["Cobrado", "U$D " + planCobrado.toFixed(0), "#4ade80"], ["Saldo a cobrar", "U$D " + planSaldo.toFixed(0), "#f87171"], ["Costo total", "U$D " + planCosto.toFixed(0), "#fb923c"]].map(([label, val, color]) => /*#__PURE__*/React.createElement("div", {
    key: label,
    style: {
      background: "#1e2235",
      borderRadius: 10,
      padding: "12px 14px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 10,
      fontWeight: 700,
      color: "#64748b",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      marginBottom: 4
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 18,
      fontWeight: 800,
      color
    }
  }, val))))), cuentas.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "60px 20px",
      ...s,
      fontSize: 14,
      color: "#4a5568"
    }
  }, "No hay cuentas creadas.", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowNuevaCuenta(true),
    style: {
      marginTop: 14,
      ...s,
      background: "none",
      border: "1px dashed #3a3d4e",
      borderRadius: 10,
      padding: "9px 18px",
      color: "#64748b",
      cursor: "pointer",
      fontSize: 13
    }
  }, "+ Crear primera cuenta")) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))",
      gap: 12,
      marginBottom: 28
    }
  }, cuentas.map(c => {
    const monedas = c.moneda === "AMBAS" ? ["ARS", "USD"] : [c.moneda];
    return /*#__PURE__*/React.createElement("div", {
      key: c.id,
      onClick: () => {
        setCuentaId(c.id);
        setVista("cuenta");
      },
      style: {
        background: "#1a1d2e",
        border: "1px solid #2a2d3e",
        borderRadius: 14,
        padding: "18px 20px",
        cursor: "pointer",
        position: "relative",
        transition: "border .15s"
      },
      onMouseEnter: e => e.currentTarget.style.border = "1px solid #6366f1",
      onMouseLeave: e => e.currentTarget.style.border = "1px solid #2a2d3e"
    }, /*#__PURE__*/React.createElement("button", {
      onClick: e => {
        e.stopPropagation();
        eliminarCuenta(c.id);
      },
      style: {
        position: "absolute",
        top: 10,
        right: 10,
        background: "none",
        border: "none",
        color: "#4a5568",
        cursor: "pointer",
        fontSize: 14
      }
    }, "🗑"), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 14,
        fontWeight: 800,
        color: "#e2e8f0",
        marginBottom: 12
      }
    }, "🏦 ", c.nombre), monedas.map(mon => {
      const saldo = getSaldoCuenta(c.id, mon);
      return /*#__PURE__*/React.createElement("div", {
        key: mon,
        style: {
          marginBottom: 4
        }
      }, /*#__PURE__*/React.createElement("span", {
        style: {
          ...s,
          fontSize: 11,
          color: "#64748b"
        }
      }, mon, ": "), /*#__PURE__*/React.createElement("span", {
        style: {
          ...s,
          fontSize: 16,
          fontWeight: 800,
          color: saldo >= 0 ? "#4ade80" : "#f87171"
        }
      }, mon === "ARS" ? ars(saldo) : usd(saldo)));
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 10,
        color: "#4a5568",
        marginTop: 8
      }
    }, movimientos.filter(m => m.cuentaId === c.id).length, " movimientos · clic para ver detalle"));
  })), cierres.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 14,
      overflow: "hidden"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "12px 18px",
      borderBottom: "1px solid #2a2d3e",
      ...s,
      fontSize: 13,
      fontWeight: 700,
      color: "#e2e8f0"
    }
  }, "📌 Saldos guardados por mes"), [...cierres].reverse().map(c => /*#__PURE__*/React.createElement("div", {
    key: c.id,
    style: {
      padding: "12px 18px",
      borderBottom: "1px solid #1e2235"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      fontWeight: 700,
      color: "#fbbf24"
    }
  }, formatMes(c.mes), " — ", c.fecha), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      if (window.confirm("⚠️ ¿Eliminar el cierre de " + formatMes(c.mes) + "? Esta acción no se puede deshacer.")) onSave({
        ...finanzas,
        cierres: cierres.filter(x => x.id !== c.id)
      });
    },
    style: {
      background: "rgba(239,68,68,0.1)",
      border: "1px solid rgba(239,68,68,0.25)",
      borderRadius: 8,
      padding: "4px 10px",
      cursor: "pointer",
      color: "#f87171",
      ...s,
      fontSize: 11,
      fontWeight: 700
    }
  }, "🗑 Borrar")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 12,
      flexWrap: "wrap"
    }
  }, (c.snapshot || []).map(snap => /*#__PURE__*/React.createElement("div", {
    key: snap.cuentaId,
    style: {
      background: "#1e2235",
      borderRadius: 8,
      padding: "8px 12px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      fontWeight: 700,
      color: "#94a3b8"
    }
  }, snap.nombre), (snap.saldos || []).map(sl => /*#__PURE__*/React.createElement("div", {
    key: sl.moneda,
    style: {
      ...s,
      fontSize: 13,
      fontWeight: 700,
      color: sl.saldo >= 0 ? "#4ade80" : "#f87171"
    }
  }, sl.moneda, ": ", sl.moneda === "ARS" ? ars(sl.saldo) : usd(sl.saldo))))))))), showNuevaCuenta && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.7)",
      zIndex: 1000,
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    },
    onClick: () => setShowNuevaCuenta(false)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      borderRadius: 18,
      padding: "28px",
      width: 360,
      border: "1px solid #2a2d3e"
    },
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 16,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 20
    }
  }, "🏦 Nueva cuenta"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Nombre"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: ncNombre,
    onChange: e => setNcNombre(e.target.value),
    placeholder: "Ej: Cuenta Norman",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Moneda"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, [["ARS", "Pesos"], ["USD", "Dólares"], ["AMBAS", "Ambas"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => setNcMoneda(v),
    style: {
      flex: 1,
      padding: "9px 6px",
      ...s,
      fontSize: 11,
      fontWeight: 700,
      borderRadius: 10,
      cursor: "pointer",
      background: ncMoneda === v ? "#6366f1" : "#1e2235",
      border: ncMoneda === v ? "1px solid #6366f1" : "1px solid #2a2d3e",
      color: ncMoneda === v ? "#fff" : "#94a3b8"
    }
  }, l)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowNuevaCuenta(false),
    style: {
      flex: 1,
      padding: "11px",
      ...s,
      fontSize: 13,
      fontWeight: 600,
      borderRadius: 12,
      border: "1px solid #2a2d3e",
      background: "#1e2235",
      cursor: "pointer",
      color: "#94a3b8"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: guardarCuenta,
    style: {
      flex: 2,
      padding: "11px",
      ...s,
      fontSize: 13,
      fontWeight: 700,
      borderRadius: 12,
      border: "none",
      background: "#6366f1",
      cursor: "pointer",
      color: "#fff"
    }
  }, "✓ Crear cuenta")))), showMov && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.7)",
      zIndex: 1000,
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    },
    onClick: () => setShowMov(false)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      borderRadius: 18,
      padding: "28px",
      width: 380,
      border: "1px solid #2a2d3e"
    },
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 16,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 20
    }
  }, "💸 Nuevo movimiento"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Tipo"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, [["entrada", "↓ Entrada"], ["salida", "↑ Salida"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => setMovTipo(v),
    style: {
      flex: 1,
      padding: "9px",
      ...s,
      fontSize: 12,
      fontWeight: 700,
      borderRadius: 10,
      cursor: "pointer",
      background: movTipo === v ? v === "entrada" ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)" : "#1e2235",
      border: movTipo === v ? v === "entrada" ? "1px solid #22c55e" : "1px solid #ef4444" : "1px solid #2a2d3e",
      color: movTipo === v ? v === "entrada" ? "#4ade80" : "#f87171" : "#94a3b8"
    }
  }, l)))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Cuenta"), /*#__PURE__*/React.createElement("select", {
    style: {
      ...inp
    },
    value: movCuentaId,
    onChange: e => setMovCuentaId(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "— Elegir cuenta —"), cuentas.map(c => /*#__PURE__*/React.createElement("option", {
    key: c.id,
    value: c.id
  }, c.nombre)))), movCuentaId && (() => {
    const c = cuentas.find(x => x.id === movCuentaId);
    const monedas = c?.moneda === "AMBAS" ? ["ARS", "USD"] : [c?.moneda || "ARS"];
    return monedas.length > 1 ? /*#__PURE__*/React.createElement("div", {
      style: {
        marginBottom: 12
      }
    }, /*#__PURE__*/React.createElement("label", {
      style: lbl
    }, "Moneda"), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        gap: 8
      }
    }, monedas.map(m => /*#__PURE__*/React.createElement("button", {
      key: m,
      onClick: () => setMovMoneda(m),
      style: {
        flex: 1,
        padding: "8px",
        ...s,
        fontSize: 12,
        fontWeight: 700,
        borderRadius: 10,
        cursor: "pointer",
        background: movMoneda === m ? "#6366f1" : "#1e2235",
        border: movMoneda === m ? "1px solid #6366f1" : "1px solid #2a2d3e",
        color: movMoneda === m ? "#fff" : "#94a3b8"
      }
    }, m)))) : null;
  })(), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Monto"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: movMonto,
    onChange: e => setMovMonto(e.target.value),
    placeholder: "0"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Descripción"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: movDesc,
    onChange: e => setMovDesc(e.target.value),
    placeholder: "Ej: Pago Adriana Mariot"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Fecha"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: movFecha,
    onChange: e => setMovFecha(e.target.value),
    placeholder: "dd/mm/aaaa"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowMov(false),
    style: {
      flex: 1,
      padding: "11px",
      ...s,
      fontSize: 13,
      fontWeight: 600,
      borderRadius: 12,
      border: "1px solid #2a2d3e",
      background: "#1e2235",
      cursor: "pointer",
      color: "#94a3b8"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    onClick: guardarMovimiento,
    style: {
      flex: 2,
      padding: "11px",
      ...s,
      fontSize: 13,
      fontWeight: 700,
      borderRadius: 12,
      border: "none",
      background: movTipo === "entrada" ? "#16a34a" : "#dc2626",
      cursor: "pointer",
      color: "#fff"
    }
  }, "✓ Confirmar")))));
}

// ─── LISTA ENVIOS VIEW ────────────────────────────────────────────────────────
function ListaEnviosView({
  clients = [],
  orders = [],
  onUpdateOrder,
  onPago
}) {
  const s = {
    fontFamily: "'Sora',sans-serif"
  };

  // Recolectar todos los items con medioEnvio definido y no cancelados/entregados
  const allItems = [];
  clients.forEach(client => {
    orders.filter(o => o.status !== "cancelado" && o.clientId === client.id).forEach(order => {
      (order.items || []).forEach(item => {
        if (!item.medioEnvio || item.cancelado || item.entregado) return;
        allItems.push({
          client,
          order,
          item
        });
      });
    });
  });
  const avion = allItems.filter(x => x.item.medioEnvio === "avion");
  const barco = allItems.filter(x => x.item.medioEnvio === "barco");
  const toggleLlegado = (orderId, itemId, val) => {
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const it = o.items.map(i => i.id === itemId ? {
      ...i,
      llegado: val,
      enMiami: false,
      pedidoOnline: false,
      enAvion: false
    } : i);
    onUpdateOrder(orderId, {
      items: it
    });
  };
  const toggleMiami = (orderId, itemId, val) => {
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const it = o.items.map(i => i.id === itemId ? {
      ...i,
      enMiami: val,
      llegado: false,
      pedidoOnline: false
    } : i);
    onUpdateOrder(orderId, {
      items: it
    });
  };
  const toggleOnline = (orderId, itemId, val) => {
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const it = o.items.map(i => i.id === itemId ? {
      ...i,
      pedidoOnline: val,
      llegado: false,
      enMiami: false,
      enBarco: false,
      enAvion: false
    } : i);
    onUpdateOrder(orderId, {
      items: it
    });
  };
  const toggleBarco = (orderId, itemId, val) => {
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const it = o.items.map(i => i.id === itemId ? {
      ...i,
      enBarco: val,
      llegado: false,
      enMiami: false,
      pedidoOnline: false,
      enAvion: false
    } : i);
    onUpdateOrder(orderId, {
      items: it
    });
  };
  const toggleAvion = (orderId, itemId, val) => {
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const it = o.items.map(i => i.id === itemId ? {
      ...i,
      enAvion: val,
      llegado: false,
      enMiami: false,
      pedidoOnline: false,
      enBarco: false
    } : i);
    onUpdateOrder(orderId, {
      items: it
    });
  };
  const togglePagado = (orderId, itemId) => onPago(orderId, itemId);
  const Btn = ({
    active,
    color,
    label,
    icon,
    onClick
  }) => /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      padding: "3px 8px",
      borderRadius: 7,
      border: `1px solid ${active ? color + "66" : color + "22"}`,
      cursor: "pointer",
      background: active ? color + "22" : "transparent",
      color: active ? color : "#64748b",
      ...s,
      fontSize: 10,
      fontWeight: 700,
      whiteSpace: "nowrap"
    }
  }, icon, " ", label);
  const ItemRow = ({
    client,
    order,
    item
  }) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "10px 14px",
      borderBottom: "1px solid #1e2235",
      gap: 8,
      flexWrap: "wrap",
      background: item.pagado ? "rgba(34,197,94,0.05)" : item.llegado ? "rgba(251,191,36,0.05)" : "transparent"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      fontWeight: 700,
      color: "#94a3b8",
      marginBottom: 2
    }
  }, client.name), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      fontWeight: 600,
      color: item.pagado ? "#4ade80" : "#e2e8f0",
      textDecoration: item.pagado ? "line-through" : "none",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    }
  }, item.desc)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 4,
      flexWrap: "wrap",
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    active: item.enAvion,
    color: "#a78bfa",
    label: "Avión",
    icon: "✈️",
    onClick: () => toggleAvion(order.id, item.id, !item.enAvion)
  }), /*#__PURE__*/React.createElement(Btn, {
    active: item.llegado,
    color: "#fbbf24",
    label: "ARG",
    icon: "🛬",
    onClick: () => toggleLlegado(order.id, item.id, !item.llegado)
  }), /*#__PURE__*/React.createElement(Btn, {
    active: item.enMiami,
    color: "#fb923c",
    label: "Miami",
    icon: "🌴",
    onClick: () => toggleMiami(order.id, item.id, !item.enMiami)
  }), /*#__PURE__*/React.createElement(Btn, {
    active: item.pedidoOnline,
    color: "#60a5fa",
    label: "Online",
    icon: "🛒",
    onClick: () => toggleOnline(order.id, item.id, !item.pedidoOnline)
  }), /*#__PURE__*/React.createElement(Btn, {
    active: item.enBarco,
    color: "#6366f1",
    label: "Barco",
    icon: "🚢",
    onClick: () => toggleBarco(order.id, item.id, !item.enBarco)
  }), /*#__PURE__*/React.createElement(Btn, {
    active: item.pagado,
    color: "#22c55e",
    label: item.pagado ? "Pagado" : "Marcar pago",
    icon: item.pagado ? "✓" : "",
    onClick: () => togglePagado(order.id, item.id, !item.pagado)
  })));
  const Col = ({
    titulo,
    items,
    color,
    icon
  }) => /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 300,
      background: "#1a1d2e",
      border: `1px solid ${color}33`,
      borderRadius: 14,
      overflow: "hidden"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "14px 18px",
      borderBottom: `1px solid ${color}22`,
      display: "flex",
      alignItems: "center",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 18
    }
  }, icon), /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 15,
      fontWeight: 800,
      color
    }
  }, titulo), /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 11,
      color: "#64748b",
      marginLeft: "auto"
    }
  }, items.length, " productos")), items.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      padding: "32px",
      textAlign: "center",
      ...s,
      fontSize: 13,
      color: "#4a5568"
    }
  }, "Sin productos asignados") : items.map(({
    client,
    order,
    item
  }) => /*#__PURE__*/React.createElement(ItemRow, {
    key: item.id,
    client: client,
    order: order,
    item: item
  })));
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 20,
      fontWeight: 800,
      color: "#e2e8f0",
      marginBottom: 4
    }
  }, "📦 Lista de envíos"), /*#__PURE__*/React.createElement("p", {
    style: {
      ...s,
      fontSize: 12,
      color: "#64748b",
      marginBottom: 20
    }
  }, "Productos organizados por medio de envío. Asignás el medio al cargar el producto."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 16,
      alignItems: "flex-start",
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement(Col, {
    titulo: "Avión",
    items: avion,
    color: "#a78bfa",
    icon: "✈️"
  }), /*#__PURE__*/React.createElement(Col, {
    titulo: "Barco",
    items: barco,
    color: "#6366f1",
    icon: "🚢"
  })));
}

// ─── CIERRES MENSUALES (ganancia real por mes) ────────────────────────────────
const NOMBRES_MES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const parseFechaAR = f => {
  const m = /^\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})\s*$/.exec(String(f || ""));
  if (!m) return null;
  const dia = +m[1],
    mes = +m[2],
    anio = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  const d = new Date(anio, mes - 1, dia);
  return d.getMonth() === mes - 1 && d.getDate() === dia ? d : null;
};
const mesDeFecha = f => {
  const d = parseFechaAR(f);
  return d ? d.getMonth() + 1 + "/" + d.getFullYear() : null;
};
const mesSiguiente = k => {
  const p = k.split("/");
  return +p[0] === 12 ? "1/" + (+p[1] + 1) : +p[0] + 1 + "/" + p[1];
};
const nombreMes = k => {
  const p = k.split("/");
  return NOMBRES_MES[p[0] - 1] + " " + p[1];
};
const ordenMes = k => {
  const p = k.split("/");
  return p[1] * 12 + +p[0];
};
const fechaAInput = f => {
  const d = parseFechaAR(f);
  return d ? d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") : "";
};
const inputAFecha = v => {
  const p = v.split("-");
  return p.length === 3 ? +p[2] + "/" + +p[1] + "/" + p[0] : null;
};

// Cálculo de una venta: precio completo − costo del producto − envío (peso × valor del kg)
const calcularLinea = (item, kg, tc) => {
  const precio = item.priceUSD != null ? item.priceUSD : (item.price || 0) / tc;
  const reserva = item.reservaUSD != null ? item.reservaUSD : (item.reserva || 0) / tc;
  const envio = item.sinFlete ? 0 : (item.peso || 0) * kg;
  return {
    precio,
    costo: item.costo != null ? item.costo : null,
    peso: item.peso != null ? item.peso : null,
    sinFlete: !!item.sinFlete,
    envio,
    firme: !!item.pagado && !!(item.llegado || item.entregado),
    saldo: item.pagado ? 0 : Math.max(0, precio - reserva),
    ganancia: precio - (item.costo || 0) - envio
  };
};
const gastoEnUSD = (g, tc) => g.moneda === "USD" ? g.monto : g.monto / tc;
const totalesCierre = (lineas, gastos, tc) => {
  const suma = k => lineas.reduce((a, l) => a + (l[k] || 0), 0);
  const ventas = suma("precio"),
    costo = suma("costo"),
    envio = suma("envio");
  const gastosUSD = gastos.reduce((a, g) => a + gastoEnUSD(g, tc), 0);
  return {
    ventas,
    costo,
    envio,
    bruta: ventas - costo - envio,
    gastos: gastosUSD,
    neta: ventas - costo - envio - gastosUSD,
    saldo: suma("saldo"),
    peso: lineas.reduce((a, l) => a + (l.sinFlete ? 0 : l.peso || 0), 0)
  };
};
const faltaDato = l => !l.ajuste && (l.costo == null || l.peso == null && !l.sinFlete);
const porcentaje = (parte, total) => total > 0 ? (parte / total * 100).toLocaleString("es-AR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
}) + "%" : "—";
const CATEGORIAS_GASTO = ["Sueldos y horas extras", "Aguinaldo", "Alquiler, expensas y servicios", "Dany y correo", "Insumos de oficina", "Comisiones de la financiera", "Norman (viaje y traslado)", "Impuestos", "Publicidad", "Otros"];

// Campo numérico que guarda al salir (o con Enter); si el valor no sirve, vuelve al anterior
function ParamCierre({
  label,
  value,
  onSave,
  disabled
}) {
  const [v, setV] = useState(String(value));
  const guardar = () => {
    const n = parseFloat(v);
    if (n > 0) {
      if (n !== value) onSave(n);
    } else setV(String(value));
  };
  return /*#__PURE__*/React.createElement("label", {
    style: {
      display: "block",
      flex: "1 1 180px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, label), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      opacity: disabled ? 0.6 : 1
    },
    type: "number",
    min: "0",
    step: "any",
    disabled: disabled,
    value: v,
    onChange: e => setV(e.target.value),
    onBlur: guardar,
    onKeyDown: e => e.key === "Enter" && e.currentTarget.blur()
  }));
}
function NuevoGasto({
  onAdd
}) {
  const [cat, setCat] = useState(CATEGORIAS_GASTO[0]),
    [desc, setDesc] = useState(""),
    [monto, setMonto] = useState(""),
    [moneda, setMoneda] = useState("ARS"),
    [fijo, setFijo] = useState(false);
  const ok = parseFloat(monto) > 0;
  const agregar = () => {
    if (!ok) return;
    onAdd({
      cat,
      desc: desc.trim() || cat,
      monto: parseFloat(monto),
      moneda,
      fijo
    });
    setDesc("");
    setMonto("");
    setFijo(false);
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap",
      alignItems: "center",
      marginTop: 14
    }
  }, /*#__PURE__*/React.createElement("select", {
    "aria-label": "Categoría del egreso",
    style: {
      ...inp,
      flex: "1 1 200px",
      width: "auto"
    },
    value: cat,
    onChange: e => setCat(e.target.value)
  }, CATEGORIAS_GASTO.map(c => /*#__PURE__*/React.createElement("option", {
    key: c
  }, c))), /*#__PURE__*/React.createElement("input", {
    "aria-label": "Detalle del egreso",
    style: {
      ...inp,
      flex: "2 1 180px",
      width: "auto"
    },
    value: desc,
    onChange: e => setDesc(e.target.value),
    onKeyDown: e => e.key === "Enter" && agregar(),
    placeholder: "Detalle (opcional)"
  }), /*#__PURE__*/React.createElement("input", {
    "aria-label": "Monto del egreso",
    style: {
      ...inp,
      flex: "1 1 100px",
      width: "auto"
    },
    type: "number",
    min: "0",
    value: monto,
    onChange: e => setMonto(e.target.value),
    onKeyDown: e => e.key === "Enter" && agregar(),
    placeholder: "Monto"
  }), /*#__PURE__*/React.createElement("select", {
    "aria-label": "Moneda del egreso",
    style: {
      ...inp,
      flex: "0 0 84px",
      width: "auto"
    },
    value: moneda,
    onChange: e => setMoneda(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "ARS"
  }, "$"), /*#__PURE__*/React.createElement("option", {
    value: "USD"
  }, "U$D")), /*#__PURE__*/React.createElement("label", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#e2e8f0",
      display: "flex",
      alignItems: "center",
      gap: 6,
      cursor: "pointer"
    }
  }, /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    checked: fijo,
    onChange: e => setFijo(e.target.checked)
  }), "Se repite todos los meses"), /*#__PURE__*/React.createElement(Btn, {
    small: true,
    disabled: !ok,
    onClick: agregar
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 12
  }), "Agregar"));
}
function CierresView({
  finanzas,
  onSave,
  clients = [],
  orders = [],
  viajes = [],
  onUpdateOrder
}) {
  const mesHoy = mesDeFecha(inputAFecha(new Date().getFullYear() + "-" + (new Date().getMonth() + 1) + "-" + new Date().getDate()));
  const [tab, setTab] = useState("ganancia"); // ganancia | cuentas
  const [mes, setMes] = useState(mesHoy);
  const gastos = toArr(finanzas.gastos);
  const guardados = toArr(finanzas.cierresGanancia);
  const parametros = toArr(finanzas.parametros);
  const criterio = (parametros.find(p => p.id === "general") || {}).criterio || "venta"; // venta | pago | entrega | llegada
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const usd = n => (n < -0.004 ? "-" : "") + "U$D " + Math.abs(n).toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const paramsMes = k => {
    const p = parametros.find(x => x.id === k) || {};
    return {
      kg: p.kg || USD_POR_KG,
      tc: p.tc || ARS_TO_USD
    };
  };
  const guardarParam = (id, patch) => {
    const existe = parametros.some(p => p.id === id);
    onSave({
      ...finanzas,
      parametros: existe ? parametros.map(p => p.id === id ? {
        ...p,
        ...patch
      } : p) : [...parametros, {
        id,
        ...patch
      }]
    });
  };

  // Una venta ya incluida en un mes cerrado no vuelve a contarse en ningún otro
  const ajustados = new Set(guardados.flatMap(c => toArr(c.lineas).filter(l => l.ajuste).map(l => l.itemId)));
  const yaCerrados = new Set(guardados.flatMap(c => toArr(c.lineas).map(l => l.itemId)).filter(id => !ajustados.has(id)));
  const nombreCliente = {};
  clients.forEach(c => {
    nombreCliente[c.id] = c.name;
  });
  const fechaViaje = {};
  viajes.forEach(v => {
    fechaViaje[v.id] = v.fecha;
  });
  const porMes = {},
    sinFecha = [],
    pendientes = [];
  let aCuenta = 0,
    saldoPend = 0;
  orders.filter(o => o.status !== "cancelado").forEach(o => (o.items || []).forEach(item => {
    if (item.cancelado || yaCerrados.has(item.id)) return;
    const fila = {
      item,
      orderId: o.id,
      cliente: nombreCliente[o.clientId] || "—"
    };
    const fv = fechaViaje[item.viajeId],
      fe = item.fechaEntrega,
      fp = item.fechaPago;
    const llego = !!(item.llegado || item.entregado);
    const cuenta = criterio === "venta" ? true : criterio === "pago" ? !!item.pagado && llego : criterio === "entrega" ? !!item.entregado : llego;
    if (!cuenta) {
      const l = calcularLinea(item, USD_POR_KG, ARS_TO_USD);
      aCuenta += l.precio - l.saldo;
      if (llego) {
        pendientes.push(fila);
        saldoPend += l.saldo;
      }
      return;
    }
    const orden = criterio === "venta" ? [item.fechaVenta, o.date] : criterio === "pago" ? [fp, fe, fv] : criterio === "entrega" ? [fe, fv] : [fv, fe];
    fila.fecha = orden.find(f => parseFechaAR(f)) || null;
    fila.estimada = criterio === "pago" ? !parseFechaAR(fp) : criterio === "entrega" && !parseFechaAR(fe);
    fila.fechaEditable = fila.fecha;
    // Pagó todo antes de que llegara: la venta cuenta recién cuando llega el viaje
    if (criterio === "pago" && fila.fecha && parseFechaAR(fv) && parseFechaAR(fv) > parseFechaAR(fila.fecha)) fila.fecha = fv;
    if (!fila.fecha) {
      sinFecha.push(fila);
      return;
    }
    const k = mesDeFecha(fila.fecha);
    (porMes[k] = porMes[k] || []).push(fila);
  }));
  const vigentes = new Set(orders.filter(o => o.status !== "cancelado").flatMap(o => (o.items || []).filter(i => !i.cancelado).map(i => i.id)));
  // Venta de un mes cerrado que después se canceló: el cierre queda igual y se descuenta en el mes de la cancelación
  const canceladoEl = {};
  orders.forEach(o => (o.items || []).forEach(i => {
    if (i.fechaCancelado) canceladoEl[i.id] = i.fechaCancelado;
  }));
  const ajustes = {};
  guardados.forEach(c => toArr(c.lineas).forEach(l => {
    if (l.ajuste || vigentes.has(l.itemId) || ajustados.has(l.itemId)) return;
    let k = mesDeFecha(canceladoEl[l.itemId]) || mesSiguiente(c.mes);
    if (ordenMes(k) <= ordenMes(c.mes)) k = mesSiguiente(c.mes);
    while (guardados.some(g => g.mes === k)) k = mesSiguiente(k);
    (ajustes[k] = ajustes[k] || []).push({
      ...l,
      ajuste: c.mes,
      precio: -l.precio,
      costo: -(l.costo || 0),
      envio: -l.envio,
      peso: -(l.peso || 0),
      ganancia: -l.ganancia,
      saldo: 0,
      firme: true,
      estimada: false,
      fecha: canceladoEl[l.itemId] || null
    });
  }));
  const datosMes = k => {
    const cerrado = guardados.find(c => c.mes === k);
    if (cerrado) return {
      cerrado,
      kg: cerrado.kg,
      tc: cerrado.tc,
      lineas: toArr(cerrado.lineas),
      gastos: toArr(cerrado.gastos),
      tot: cerrado.totales,
      afuera: (porMes[k] || []).length,
      caidas: toArr(cerrado.lineas).filter(l => !l.ajuste && !vigentes.has(l.itemId))
    };
    const {
      kg,
      tc
    } = paramsMes(k);
    const lineas = (porMes[k] || []).map(f => ({
      ...calcularLinea(f.item, kg, tc),
      itemId: f.item.id,
      orderId: f.orderId,
      cliente: f.cliente,
      desc: f.item.desc || "",
      fecha: f.fecha,
      fechaEditable: f.fechaEditable,
      estimada: f.estimada
    })).concat(ajustes[k] || []).sort((a, b) => a.cliente.localeCompare(b.cliente, "es"));
    const gs = gastos.filter(g => g.mes === k);
    return {
      cerrado: null,
      kg,
      tc,
      lineas,
      gastos: gs,
      tot: totalesCierre(lineas, gs, tc),
      afuera: 0,
      caidas: []
    };
  };
  const meses = Array.from(new Set([mesHoy, mes, ...Object.keys(porMes), ...Object.keys(ajustes), ...gastos.map(g => g.mes), ...guardados.map(c => c.mes)])).sort((a, b) => ordenMes(b) - ordenMes(a));
  const d = datosMes(mes),
    t = d.tot;
  const faltan = d.lineas.filter(faltaDato);
  const estimadas = d.lineas.filter(l => l.estimada).length;
  const invertido = t.costo + t.envio + t.gastos;
  const estimadasLineas = d.lineas.filter(l => l.firme === false);
  const estimado = estimadasLineas.reduce((a, l) => a + l.ganancia, 0);
  // Egresos fijos del último mes anterior que los tenga y que todavía no estén en este
  const mesFijos = Array.from(new Set(gastos.filter(g => g.fijo && ordenMes(g.mes) < ordenMes(mes)).map(g => g.mes))).sort((a, b) => ordenMes(b) - ordenMes(a))[0];
  const claveGasto = g => (g.cat || "") + "|" + normBusqueda(g.desc);
  const yaEstan = new Set(d.gastos.map(claveGasto));
  const fijosPendientes = d.cerrado || !mesFijos ? [] : gastos.filter(g => g.mes === mesFijos && g.fijo && !yaEstan.has(claveGasto(g)));
  const traerFijos = () => onSave({
    ...finanzas,
    gastos: [...gastos, ...fijosPendientes.map(g => ({
      ...g,
      id: uid(),
      mes,
      fecha: today()
    }))]
  });
  const patchItem = (orderId, itemId, patch) => {
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    onUpdateOrder(orderId, {
      items: o.items.map(i => i.id === itemId ? {
        ...i,
        ...patch
      } : i)
    });
  };
  const cerrar = () => {
    const avisos = [];
    if (mes === mesHoy) avisos.push("• El mes todavía no terminó.");
    if (faltan.length) avisos.push("• " + faltan.length + " producto(s) sin costo o sin peso: la ganancia puede estar inflada.");
    if (sinFecha.length) avisos.push("• " + sinFecha.length + " producto(s) sin fecha no entran en ningún mes.");
    if (!window.confirm("¿Cerrar " + nombreMes(mes) + " con una ganancia de " + usd(t.neta) + "?\n\n" + (avisos.length ? avisos.join("\n") + "\n\n" : "") + "Los números quedan fijos aunque después cambies precios, dólar o valor del kg.")) return;
    const lineas = d.lineas.map(({
      orderId,
      estimada,
      fechaEditable,
      ...l
    }) => l);
    onSave({
      ...finanzas,
      cierresGanancia: [...guardados, {
        id: "cierre-" + mes,
        mes,
        fecha: today(),
        criterio,
        kg: d.kg,
        tc: d.tc,
        lineas,
        gastos: d.gastos,
        totales: t
      }]
    });
  };
  const reabrir = () => {
    const mios = new Set(d.lineas.map(l => l.itemId)),
      despues = guardados.find(c => c.mes !== mes && toArr(c.lineas).some(l => l.ajuste === mes && mios.has(l.itemId)));
    if (despues) {
      window.alert("Primero reabrí " + nombreMes(despues.mes) + ": tiene ajustes por cancelaciones de este mes.");
      return;
    }
    if (!window.confirm("¿Reabrir " + nombreMes(mes) + "? Se borran los números guardados y se vuelve a calcular con los datos actuales.")) return;
    onSave({
      ...finanzas,
      cierresGanancia: guardados.filter(c => c.mes !== mes)
    });
  };
  const caja = {
    background: "#1a1d2e",
    border: "1px solid #2a2d3e",
    borderRadius: 14,
    padding: "18px 20px",
    marginBottom: 14
  };
  const titulo = {
    ...s,
    fontSize: 14,
    fontWeight: 700,
    color: "#e2e8f0",
    margin: "0 0 12px"
  };
  const aviso = (color, contenido) => /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      lineHeight: 1.55,
      fontWeight: 600,
      color,
      background: color + "14",
      border: "1px solid " + color + "40",
      borderRadius: 12,
      padding: "11px 15px",
      marginBottom: 10
    }
  }, contenido);
  const campoFecha = criterio === "venta" ? ["fechaVenta", "venta"] : criterio === "pago" ? ["fechaPago", "pago"] : ["fechaEntrega", "entrega"];
  const inputFecha = (orderId, itemId, fecha) => /*#__PURE__*/React.createElement("input", {
    type: "date",
    "aria-label": "Fecha de " + campoFecha[1],
    value: fechaAInput(fecha),
    onChange: e => {
      const f = inputAFecha(e.target.value);
      if (parseFechaAR(f) && e.target.value.slice(0, 2) === "20") patchItem(orderId, itemId, {
        [campoFecha[0]]: f
      });
    },
    style: {
      ...inp,
      width: 135,
      padding: "5px 7px",
      fontSize: 11,
      colorScheme: "dark"
    }
  });
  const td = {
    ...s,
    padding: "9px 11px",
    fontSize: 12,
    color: "#e2e8f0",
    borderBottom: "1px solid #2a2d3e"
  };
  const num = {
    ...td,
    textAlign: "right",
    whiteSpace: "nowrap"
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1150,
      margin: "0 auto"
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 22,
      fontWeight: 800,
      color: "#e2e8f0",
      margin: "0 0 14px"
    }
  }, "📅 Cierres mensuales"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 20,
      flexWrap: "wrap"
    }
  }, [["ganancia", "Ganancia por mes"], ["cuentas", "Cuentas y saldos"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => setTab(v),
    "aria-pressed": tab === v,
    style: {
      ...s,
      padding: "9px 16px",
      borderRadius: 10,
      cursor: "pointer",
      fontSize: 12,
      fontWeight: 700,
      background: tab === v ? "#6366f1" : "#1e2235",
      border: "1px solid " + (tab === v ? "#6366f1" : "#2a2d3e"),
      color: tab === v ? "#fff" : "#94a3b8"
    }
  }, l))), tab === "cuentas" ? /*#__PURE__*/React.createElement(FinanzasView, {
    finanzas: finanzas,
    onSave: onSave,
    clients: clients,
    orders: orders
  }) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      overflowX: "auto",
      paddingBottom: 8,
      marginBottom: 12
    }
  }, meses.map(k => {
    const x = datosMes(k),
      sel = k === mes;
    return /*#__PURE__*/React.createElement("button", {
      key: k,
      onClick: () => setMes(k),
      "aria-pressed": sel,
      style: {
        ...s,
        flexShrink: 0,
        textAlign: "left",
        padding: "10px 14px",
        borderRadius: 12,
        cursor: "pointer",
        background: sel ? "rgba(99,102,241,0.18)" : "#1a1d2e",
        border: "1px solid " + (sel ? "#6366f1" : "#2a2d3e"),
        color: "#e2e8f0"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 12,
        fontWeight: 700
      }
    }, x.cerrado ? "🔒 " : "", nombreMes(k)), /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        fontWeight: 800,
        marginTop: 3,
        color: x.tot.neta < 0 ? "#f87171" : "#34d399"
      }
    }, usd(x.tot.neta)));
  })), d.afuera > 0 && aviso("#fbbf24", "Este mes ya está cerrado y hay " + d.afuera + " venta(s) con fecha de este mes que no entraron. Reabrilo y volvé a cerrarlo para incluirlas."), d.caidas.length > 0 && aviso("#f87171", "Después de cerrar este mes se cancelaron o eliminaron " + d.caidas.length + " venta(s): " + d.caidas.map(l => l.desc).join(", ") + ". Este cierre queda igual: el descuento aparece como ajuste en el mes de la cancelación."), !d.cerrado && faltan.length > 0 && aviso("#f87171", "⚠️ " + faltan.length + " producto(s) sin costo o sin peso. Se cuentan como cero y la ganancia puede estar inflada. Completalos en la tabla de abajo."), !d.cerrado && estimadas > 0 && aviso("#60a5fa", estimadas + " producto(s) no tienen guardada la fecha de " + campoFecha[1] + ". Se usa una aproximada (marcada con ≈), en general la llegada del viaje; podés corregirla en la tabla."), sinFecha.length > 0 && aviso("#fbbf24", /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 8
    }
  }, sinFecha.length, " producto(s) sin fecha: no entran en ningún mes. Poneles la fecha de ", campoFecha[1], "."), /*#__PURE__*/React.createElement("div", {
    style: {
      maxHeight: 220,
      overflowY: "auto"
    }
  }, sinFecha.map(f => /*#__PURE__*/React.createElement("div", {
    key: f.item.id,
    style: {
      display: "flex",
      gap: 10,
      alignItems: "center",
      padding: "4px 0",
      color: "#e2e8f0"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, f.cliente, " · ", f.item.desc), inputFecha(f.orderId, f.item.id, null)))))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 14,
      flexWrap: "wrap",
      alignItems: "stretch"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...caja,
      flex: "1.3 1 340px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      gap: 10,
      alignItems: "center",
      flexWrap: "wrap",
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      ...titulo,
      margin: 0,
      fontSize: 16
    }
  }, nombreMes(mes)), d.cerrado ? /*#__PURE__*/React.createElement(Btn, {
    small: true,
    variant: "ghost",
    onClick: reabrir
  }, "Reabrir mes") : /*#__PURE__*/React.createElement(Btn, {
    small: true,
    variant: "success",
    disabled: !d.lineas.length && !d.gastos.length,
    onClick: cerrar
  }, "🔒 Cerrar mes")), [["Ventas (" + d.lineas.filter(l => !l.ajuste).length + ")", t.ventas, "#e2e8f0"], ["− Costo de los productos", -t.costo, "#fb923c"], ["− Envío (" + t.peso.toFixed(2) + " kg × U$D " + d.kg + ")", -t.envio, "#f59e0b"], ["Ganancia de las ventas", t.bruta, "#e2e8f0", true], ["− Egresos del mes", -t.gastos, "#fb923c"]].map(([l, v, c, sub]) => /*#__PURE__*/React.createElement("div", {
    key: l,
    style: {
      ...s,
      display: "flex",
      justifyContent: "space-between",
      gap: 12,
      padding: "8px 0",
      fontSize: 13,
      fontWeight: sub ? 700 : 600,
      borderTop: sub ? "1px solid #3a3d4e" : "none",
      color: sub ? "#e2e8f0" : "#94a3b8"
    }
  }, /*#__PURE__*/React.createElement("span", null, l), /*#__PURE__*/React.createElement("span", {
    style: {
      color: c,
      whiteSpace: "nowrap"
    }
  }, usd(v)))), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      display: "flex",
      justifyContent: "space-between",
      gap: 12,
      alignItems: "baseline",
      borderTop: "2px solid #6366f1",
      paddingTop: 12,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 800
    }
  }, "GANANCIA DEL MES"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 24,
      fontWeight: 800,
      color: t.neta < 0 ? "#f87171" : "#34d399",
      whiteSpace: "nowrap"
    }
  }, usd(t.neta))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      flexWrap: "wrap",
      marginTop: 14
    }
  }, [["Rentabilidad neta", porcentaje(t.neta, t.ventas), "sobre las ventas"], ["Retorno", porcentaje(t.neta, invertido), "sobre lo invertido"]].map(([l, v, n]) => /*#__PURE__*/React.createElement("div", {
    key: l,
    style: {
      ...s,
      flex: "1 1 130px",
      background: "#1e2235",
      borderRadius: 10,
      padding: "10px 13px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 600
    }
  }, l, " ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 400
    }
  }, n)), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 18,
      fontWeight: 800,
      marginTop: 3,
      color: t.neta < 0 ? "#f87171" : "#e2e8f0"
    }
  }, v)))), estimadasLineas.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      lineHeight: 1.55,
      marginTop: 12
    }
  }, usd(estimado), " de la ganancia de las ventas ", d.cerrado ? "eran" : "es", " ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "#fbbf24"
    }
  }, "estimado"), ": ", estimadasLineas.length, " producto(s) sin llegar o sin terminar de pagar."), d.cerrado && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      color: "#94a3b8",
      marginTop: 10
    }
  }, "Cerrado el ", d.cerrado.fecha, ", por fecha de ", d.cerrado.criterio, ". Estos números ya no cambian.")), /*#__PURE__*/React.createElement("div", {
    style: {
      ...caja,
      flex: "1 1 300px"
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: titulo
  }, "Con qué valores se calcula"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      flexWrap: "wrap",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement(ParamCierre, {
    key: "kg" + mes + d.kg,
    label: "Lo que pagás por kg (U$D)",
    value: d.kg,
    disabled: !!d.cerrado,
    onSave: kg => guardarParam(mes, {
      kg
    })
  }), /*#__PURE__*/React.createElement(ParamCierre, {
    key: "tc" + mes + d.tc,
    label: "Pesos por dólar",
    value: d.tc,
    disabled: !!d.cerrado,
    onSave: tc => guardarParam(mes, {
      tc
    })
  })), /*#__PURE__*/React.createElement("label", {
    style: {
      display: "block",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Contar cada venta en el mes en que"), /*#__PURE__*/React.createElement("select", {
    style: inp,
    value: criterio,
    onChange: e => guardarParam("general", {
      criterio: e.target.value
    })
  }, /*#__PURE__*/React.createElement("option", {
    value: "venta"
  }, "se vendió"), /*#__PURE__*/React.createElement("option", {
    value: "pago"
  }, "quedó pagada (y ya llegó)"), /*#__PURE__*/React.createElement("option", {
    value: "entrega"
  }, "se entregó a la clienta"), /*#__PURE__*/React.createElement("option", {
    value: "llegada"
  }, "llegó el viaje"))), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      lineHeight: 1.8
    }
  }, (d.cerrado ? d.cerrado.criterio : criterio) !== "pago" && /*#__PURE__*/React.createElement("div", null, "Falta cobrar de estas ventas", d.cerrado ? " (al cerrar)" : "", ": ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "#f87171"
    }
  }, usd(t.saldo))), aCuenta > 0.004 && /*#__PURE__*/React.createElement("div", null, "Cobrado de pedidos que hoy no cuentan como venta: ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "#fbbf24"
    }
  }, usd(aCuenta)), " (no es ganancia todavía)"), pendientes.length > 0 && /*#__PURE__*/React.createElement("div", null, "Llegaron y falta marcar ", criterio === "pago" ? "pagados" : "entregados", ": ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "#e2e8f0"
    }
  }, pendientes.length), saldoPend > 0 ? " (falta cobrar " + usd(saldoPend) + ")" : "")))), /*#__PURE__*/React.createElement("div", {
    style: caja
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      gap: 10,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: titulo
  }, "Egresos del mes"), /*#__PURE__*/React.createElement("b", {
    style: {
      ...s,
      fontSize: 14,
      color: "#fb923c"
    }
  }, usd(t.gastos))), fijosPendientes.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    small: true,
    variant: "ghost",
    onClick: traerFijos
  }, "🔁 Traer ", fijosPendientes.length, " egreso(s) fijo(s) de ", nombreMes(mesFijos))), d.gastos.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8"
    }
  }, "Sin egresos cargados. No cargues acá la compra de productos ni las cajas: ya están restados en cada producto."), d.gastos.map(g => /*#__PURE__*/React.createElement("div", {
    key: g.id,
    style: {
      ...s,
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "7px 0",
      fontSize: 13,
      borderBottom: "1px solid #2a2d3e"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      overflowWrap: "anywhere"
    }
  }, g.desc, g.fijo ? " 🔁" : "", g.cat && g.cat !== g.desc && /*#__PURE__*/React.createElement("span", {
    style: {
      display: "block",
      fontSize: 11,
      color: "#94a3b8"
    }
  }, g.cat)), d.cerrado ? /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#fb923c",
      fontWeight: 700
    }
  }, g.moneda === "ARS" ? ars(g.monto) : usd(g.monto)) : /*#__PURE__*/React.createElement(EditableCell, {
    key: "g" + g.monto,
    value: g.monto,
    prefix: g.moneda === "ARS" ? "$ " : "U$D ",
    color: "#fb923c",
    onSave: v => {
      if (v > 0) onSave({
        ...finanzas,
        gastos: gastos.map(x => x.id === g.id ? {
          ...x,
          monto: v
        } : x)
      });
    }
  }), g.moneda === "ARS" && /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#94a3b8",
      fontSize: 12,
      whiteSpace: "nowrap"
    }
  }, "= ", usd(gastoEnUSD(g, d.tc))), !d.cerrado && /*#__PURE__*/React.createElement("button", {
    "aria-label": "Borrar egreso " + g.desc,
    onClick: () => {
      if (window.confirm("¿Borrar el egreso \"" + g.desc + "\"?")) onSave({
        ...finanzas,
        gastos: gastos.filter(x => x.id !== g.id)
      });
    },
    style: {
      background: "none",
      border: "none",
      color: "#f87171",
      cursor: "pointer",
      padding: 6
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "trash",
    size: 13
  })))), !d.cerrado && /*#__PURE__*/React.createElement(NuevoGasto, {
    key: mes,
    onAdd: g => onSave({
      ...finanzas,
      gastos: [...gastos, {
        id: uid(),
        mes,
        fecha: today(),
        ...g
      }]
    })
  })), /*#__PURE__*/React.createElement("div", {
    style: caja
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      ...titulo,
      marginBottom: 4
    }
  }, "Ventas del mes"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      marginBottom: 12
    }
  }, "Si un producto lo trajo Norman sin costo, tocá su envío para marcarlo \"Sin flete\"."), d.lineas.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      color: "#94a3b8",
      padding: "14px 0"
    }
  }, criterio === "venta" ? "No hay ventas en este mes." : criterio === "pago" ? "No hay productos pagados y llegados en este mes. Marcalos con \"Marcar pagado\" dentro del viaje." : criterio === "entrega" ? "No hay productos entregados en este mes. Marcalos con \"📦 Entregar\" dentro del viaje." : "No hay productos llegados en viajes de este mes.") : /*#__PURE__*/React.createElement("div", {
    style: {
      overflowX: "auto"
    }
  }, /*#__PURE__*/React.createElement("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse"
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Clienta", "Producto", "Fecha", "Venta", "Costo", "Peso", "Envío", "Ganancia", "Rinde"].map((h, i) => /*#__PURE__*/React.createElement("th", {
    key: h,
    style: {
      ...s,
      background: "#312e81",
      color: "#e0e7ff",
      padding: "9px 11px",
      fontSize: 10,
      textTransform: "uppercase",
      letterSpacing: 0.6,
      textAlign: i > 2 ? "right" : "left"
    }
  }, h)))), /*#__PURE__*/React.createElement("tbody", null, d.lineas.map(l => {
    const falta = faltaDato(l),
      inv = (l.costo || 0) + l.envio,
      fijo = d.cerrado || l.ajuste;
    return /*#__PURE__*/React.createElement("tr", {
      key: l.itemId + (l.ajuste ? "a" : ""),
      style: {
        background: l.ajuste ? "rgba(251,191,36,0.08)" : falta ? "rgba(248,113,113,0.08)" : "transparent"
      }
    }, /*#__PURE__*/React.createElement("td", {
      style: {
        ...td,
        fontWeight: 700
      }
    }, l.cliente), /*#__PURE__*/React.createElement("td", {
      style: {
        ...td,
        minWidth: 160
      }
    }, l.desc, l.ajuste && /*#__PURE__*/React.createElement("span", {
      style: {
        display: "block",
        fontSize: 11,
        color: "#fbbf24",
        marginTop: 2
      }
    }, "Ajuste: cancelado, vendido en ", nombreMes(l.ajuste))), /*#__PURE__*/React.createElement("td", {
      style: {
        ...td,
        whiteSpace: "nowrap"
      }
    }, fijo || criterio === "llegada" ? l.fecha || "—" : /*#__PURE__*/React.createElement("span", null, inputFecha(l.orderId, l.itemId, l.fechaEditable), l.estimada ? " ≈" : "", l.fecha !== l.fechaEditable && /*#__PURE__*/React.createElement("span", {
      style: {
        display: "block",
        fontSize: 10,
        color: "#94a3b8",
        marginTop: 3
      }
    }, "Cuenta al llegar: ", l.fecha))), /*#__PURE__*/React.createElement("td", {
      style: num
    }, usd(l.precio)), /*#__PURE__*/React.createElement("td", {
      style: num
    }, fijo ? l.costo != null ? usd(l.costo) : "—" : /*#__PURE__*/React.createElement(EditableCell, {
      key: "c" + l.costo,
      value: l.costo,
      prefix: "U$D ",
      color: "#fb923c",
      onSave: v => patchItem(l.orderId, l.itemId, {
        costo: v
      })
    })), /*#__PURE__*/React.createElement("td", {
      style: num
    }, fijo ? l.peso != null ? l.peso + " kg" : "—" : /*#__PURE__*/React.createElement(EditableCell, {
      key: "p" + l.peso,
      value: l.peso,
      suffix: " kg",
      color: "#60a5fa",
      onSave: v => patchItem(l.orderId, l.itemId, {
        peso: v
      })
    })), /*#__PURE__*/React.createElement("td", {
      style: num
    }, fijo ? l.sinFlete ? "Sin flete" : usd(l.envio) : /*#__PURE__*/React.createElement("button", {
      onClick: () => patchItem(l.orderId, l.itemId, {
        sinFlete: !l.sinFlete
      }),
      "aria-pressed": !!l.sinFlete,
      title: l.sinFlete ? "Clic para volver a cobrar el flete por peso" : "Clic si lo trajo Norman sin costo de flete",
      style: {
        ...s,
        fontSize: 12,
        fontWeight: 600,
        cursor: "pointer",
        borderRadius: 8,
        padding: "4px 9px",
        background: l.sinFlete ? "rgba(34,197,94,0.15)" : "transparent",
        border: "1px solid " + (l.sinFlete ? "rgba(34,197,94,0.4)" : "#3a3d4e"),
        color: l.sinFlete ? "#4ade80" : "#e2e8f0"
      }
    }, l.sinFlete ? "Sin flete" : usd(l.envio))), /*#__PURE__*/React.createElement("td", {
      style: {
        ...num,
        fontWeight: 800,
        color: l.ganancia < 0 ? "#f87171" : "#34d399"
      }
    }, usd(l.ganancia)), /*#__PURE__*/React.createElement("td", {
      style: num
    }, falta || l.ajuste ? "—" : porcentaje(l.ganancia, inv)));
  })))))));
}

// ─── OPCIONES VIEW ───────────────────────────────────────────────────────────
function OpcionesView() {
  const cfg = getConfig();
  const [tc, setTc] = React.useState(String(parseFloat(cfg.ARS_TO_USD) || 1550));
  const [kg, setKg] = React.useState(String(parseFloat(cfg.USD_POR_KG) || 40));
  const [estado, setEstado] = React.useState(""); // "" | "guardando" | "ok" | "error"
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const tcNum = parseFloat(tc),
    kgNum = parseFloat(kg);
  const valido = tcNum > 0 && kgNum > 0;
  const guardar = () => {
    if (!valido || estado === "guardando") return;
    const nueva = {
      ARS_TO_USD: tcNum,
      USD_POR_KG: kgNum
    };
    setEstado("guardando");
    var terminado = false;
    // Si en 8 segundos Firebase no confirma, avisamos que no se guardó
    var t = setTimeout(function () {
      if (!terminado) {
        terminado = true;
        setEstado("error");
      }
    }, 8000);
    dbSaveConfig(nueva).then(function () {
      if (terminado) return;
      terminado = true;
      clearTimeout(t);
      try {
        localStorage.setItem("gadigital_config", JSON.stringify(nueva));
      } catch (e) {}
      if (tcNum !== ARS_TO_USD || kgNum !== USD_POR_KG) registrarCambios([{
        tipo: "finanzas",
        detalle: [].concat(tcNum !== ARS_TO_USD ? ["Tipo de cambio general: " + ARS_TO_USD + " → " + tcNum] : [], kgNum !== USD_POR_KG ? ["Valor general del kg: " + USD_POR_KG + " → " + kgNum] : [])
      }]);
      setEstado("ok");
      setTimeout(function () {
        window.location.reload();
      }, 700);
    }).catch(function () {
      if (terminado) return;
      terminado = true;
      clearTimeout(t);
      setEstado("error");
    });
  };
  const inp = {
    ...s,
    fontSize: 22,
    fontWeight: 700,
    color: "#e2e8f0",
    background: "#1e2235",
    border: "2px solid #2a2d3e",
    borderRadius: 12,
    padding: "12px 16px",
    width: "100%",
    outline: "none",
    boxSizing: "border-box"
  };
  const lbl = {
    ...s,
    fontSize: 11,
    fontWeight: 700,
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 8,
    display: "block"
  };
  const nota = {
    ...s,
    fontSize: 12,
    color: "#64748b",
    marginTop: 8,
    lineHeight: 1.5
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 520,
      margin: "30px auto",
      padding: "0 16px"
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 22,
      fontWeight: 800,
      color: "#e2e8f0",
      margin: "0 0 4px"
    }
  }, "⚙️ Opciones"), /*#__PURE__*/React.createElement("p", {
    style: {
      ...s,
      fontSize: 13,
      color: "#64748b",
      margin: "0 0 24px"
    }
  }, "Valores generales del sistema. Se guardan en la nube, así que se aplican igual en todas las PCs."), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 16,
      padding: "22px 24px",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Tipo de cambio (pesos por dólar)"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 18,
      fontWeight: 700,
      color: "#64748b"
    }
  }, "$"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    min: "1",
    value: tc,
    onChange: e => {
      setTc(e.target.value);
      setEstado("");
    },
    placeholder: "1550"
  })), /*#__PURE__*/React.createElement("div", {
    style: nota
  }, tcNum > 0 ? /*#__PURE__*/React.createElement(React.Fragment, null, "Ejemplo: un producto de $155.000 equivale a ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "#a78bfa"
    }
  }, "U$D ", (155000 / tcNum).toFixed(2)), ".") : "Ingresá un valor mayor a 0.", " ", "Se usa para convertir a dólares todo lo cargado en pesos, incluso los pedidos anteriores.")), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 16,
      padding: "22px 24px",
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Valor del kg (U$D por kilo)"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 18,
      fontWeight: 700,
      color: "#64748b"
    }
  }, "U$D"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    min: "0.01",
    step: "0.01",
    value: kg,
    onChange: e => {
      setKg(e.target.value);
      setEstado("");
    },
    placeholder: "40"
  })), /*#__PURE__*/React.createElement("div", {
    style: nota
  }, kgNum > 0 ? /*#__PURE__*/React.createElement(React.Fragment, null, "Ejemplo: un producto de 0,5 kg tiene un envío de ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "#f59e0b"
    }
  }, "U$D ", (0.5 * kgNum).toFixed(2)), ".") : "Ingresá un valor mayor a 0.", " ", "Se usa para calcular el envío y la ganancia de cada producto.")), /*#__PURE__*/React.createElement("button", {
    onClick: guardar,
    disabled: !valido || estado === "guardando",
    style: {
      width: "100%",
      padding: "14px",
      borderRadius: 12,
      border: "none",
      cursor: valido && estado !== "guardando" ? "pointer" : "not-allowed",
      background: estado === "ok" ? "#22c55e" : estado === "error" ? "#ef4444" : "#6366f1",
      color: "#fff",
      opacity: valido ? 1 : 0.5,
      ...s,
      fontSize: 15,
      fontWeight: 700,
      transition: "background .2s"
    }
  }, estado === "guardando" ? "Guardando..." : estado === "ok" ? "✓ Guardado — recargando..." : estado === "error" ? "No se pudo guardar. Revisá la conexión y reintentá" : "Guardar cambios"));
}

// ─── VIAJE EDIT CELL ─────────────────────────────────────────────────────────
function ViajeEditCell({
  value,
  onSave,
  prefix = "",
  suffix = "",
  placeholder = null
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value ?? "");
  const ref = useRef();
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);
  const commit = () => {
    setEditing(false);
    const parsed = val === "" ? null : parseFloat(val);
    if (parsed !== value) onSave(parsed);
  };
  if (editing) return /*#__PURE__*/React.createElement("input", {
    ref: ref,
    type: "number",
    value: val,
    onChange: e => setVal(e.target.value),
    onBlur: commit,
    onKeyDown: e => {
      if (e.key === "Enter") commit();
      if (e.key === "Escape") {
        setEditing(false);
        setVal(value ?? "");
      }
    },
    style: {
      width: 75,
      background: "#1a1d2e",
      border: "2px solid #6366f1",
      borderRadius: 6,
      padding: "3px 6px",
      color: "#e2e8f0",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700,
      outline: "none",
      textAlign: "right"
    }
  });
  const display = value != null ? `${prefix}${value}${suffix}` : placeholder != null ? `${prefix}${placeholder}${suffix}` : "—";
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => {
      setVal(value ?? "");
      setEditing(true);
    },
    title: "Clic para editar",
    style: {
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 600,
      padding: "3px 7px",
      borderRadius: 6,
      border: "1.5px dashed #94a3b8",
      background: "rgba(15,17,23,0.6)",
      display: "inline-block",
      minWidth: 60,
      textAlign: "right",
      whiteSpace: "nowrap"
    },
    onMouseEnter: e => e.currentTarget.style.background = "rgba(99,102,241,0.1)",
    onMouseLeave: e => e.currentTarget.style.background = "rgba(255,255,255,0.6)"
  }, display);
}

// ─── VIAJE REMITO MODAL ──────────────────────────────────────────────────────
function ViajeRemitoModal({
  client,
  items,
  viajeName,
  onClose
}) {
  const fmt = n => new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0
  }).format(n || 0);
  const fmtU = n => `U$D ${parseFloat(n || 0).toFixed(0)}`;
  const itemsARS = items.filter(i => i.priceUSD == null);
  const itemsUSD = items.filter(i => i.priceUSD != null);
  const totARSpedido = itemsARS.reduce((a, i) => a + i.price, 0);
  const totARSreserva = itemsARS.reduce((a, i) => a + i.reserva, 0);
  const totARSsaldo = itemsARS.reduce((a, i) => a + (i.pagado ? 0 : i.price - i.reserva), 0);
  const totUSDpedido = itemsUSD.reduce((a, i) => a + (i.priceUSD || 0), 0);
  const totUSDreserva = itemsUSD.reduce((a, i) => a + (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD), 0);
  const totUSDsaldo = itemsUSD.reduce((a, i) => a + (i.pagado ? 0 : (i.priceUSD || 0) - (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD)), 0);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.8)",
      backdropFilter: "blur(6px)",
      zIndex: 600,
      display: "flex",
      alignItems: "flex-start",
      justifyContent: "center",
      padding: "20px",
      overflowY: "auto"
    }
  }, /*#__PURE__*/React.createElement("div", {
    id: "viaje-remito-print",
    style: {
      background: "#1a1d2e",
      borderRadius: 16,
      padding: "32px 36px",
      width: "100%",
      maxWidth: 720,
      color: "#111",
      fontFamily: "'Segoe UI',Arial,sans-serif",
      fontSize: 13,
      boxShadow: "0 32px 80px rgba(0,0,0,0.5)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 20,
      paddingBottom: 16,
      borderBottom: "2px solid #1d4ed8"
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 24,
      fontWeight: 800,
      color: "#1d4ed8",
      letterSpacing: "-0.5px"
    }
  }, "Ga", /*#__PURE__*/React.createElement("span", {
    style: {
      color: "#a855f7"
    }
  }, "Digital")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "#6b7280",
      letterSpacing: 1,
      textTransform: "uppercase",
      marginTop: 3
    }
  }, "Remito de compra · ", viajeName)), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "right",
      fontSize: 12,
      color: "#6b7280"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 700,
      color: "#111"
    }
  }, "Fecha: ", today()))), /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 8,
      padding: "14px 18px",
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 18,
      fontWeight: 800,
      color: "#e2e8f0"
    }
  }, client.name)), /*#__PURE__*/React.createElement("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse",
      marginBottom: 22
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Producto", "Precio", "Reserva", "Saldo"].map((h, i) => /*#__PURE__*/React.createElement("th", {
    key: h,
    style: {
      background: "#1d4ed8",
      color: "#fff",
      padding: "9px 10px",
      fontSize: 11,
      textAlign: i === 0 ? "left" : "right",
      letterSpacing: 0.5,
      textTransform: "uppercase"
    }
  }, h)))), /*#__PURE__*/React.createElement("tbody", null, items.map((item, idx) => /*#__PURE__*/React.createElement("tr", {
    key: item.id,
    style: {
      background: idx % 2 === 1 ? "#0f1117" : "#1a1d2e"
    }
  }, /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      fontWeight: 600,
      color: "#e2e8f0"
    }
  }, item.desc), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      textAlign: "right",
      color: "#15803d",
      fontWeight: 700
    }
  }, item.priceUSD != null ? fmtU(item.priceUSD) : fmt(item.price)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      textAlign: "right",
      color: "#15803d",
      fontWeight: 600
    }
  }, item.reservaUSD != null ? fmtU(item.reservaUSD) : fmt(item.reserva)), /*#__PURE__*/React.createElement("td", {
    style: {
      padding: "9px 10px",
      borderBottom: "1px solid #1a1d2e",
      fontSize: 12,
      textAlign: "right",
      color: item.pagado ? "#15803d" : "#dc2626",
      fontWeight: 700
    }
  }, item.pagado ? "✓ PAGADO" : item.priceUSD != null ? fmtU((item.priceUSD || 0) - (item.reservaUSD != null ? item.reservaUSD : item.reserva / ARS_TO_USD)) : fmt(item.price - item.reserva)))))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 24
    }
  }, itemsUSD.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a2a1a",
      border: "1px solid #166534",
      borderRadius: 8,
      padding: "14px 18px",
      marginBottom: itemsARS.length > 0 ? 10 : 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      fontWeight: 700,
      color: "#4ade80",
      letterSpacing: 1,
      textTransform: "uppercase",
      marginBottom: 10
    }
  }, "💵 Totales en dólares"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "flex-end",
      gap: 32
    }
  }, [["Total pedido", fmtU(totUSDpedido), "#1d4ed8"], ["Total reservado", fmtU(totUSDreserva), "#15803d"], ["Saldo a pagar", totUSDsaldo <= 0 ? "✓ AL DÍA" : fmtU(totUSDsaldo), totUSDsaldo > 0 ? "#dc2626" : "#15803d"]].map(([l, v, c]) => /*#__PURE__*/React.createElement("div", {
    key: l,
    style: {
      textAlign: "right"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "#6b7280",
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 4
    }
  }, l), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 17,
      fontWeight: 800,
      color: c
    }
  }, v))))), itemsARS.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "#1a1f35",
      border: "1px solid #bfdbfe",
      borderRadius: 8,
      padding: "14px 18px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      fontWeight: 700,
      color: "#1d4ed8",
      letterSpacing: 1,
      textTransform: "uppercase",
      marginBottom: 10
    }
  }, "🇦🇷 Totales en pesos"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "flex-end",
      gap: 32
    }
  }, [["Total pedido", fmt(totARSpedido), "#1d4ed8"], ["Total reservado", fmt(totARSreserva), "#15803d"], ["Saldo a pagar", totARSsaldo <= 0 ? "✓ AL DÍA" : fmt(totARSsaldo), totARSsaldo > 0 ? "#dc2626" : "#15803d"]].map(([l, v, c]) => /*#__PURE__*/React.createElement("div", {
    key: l,
    style: {
      textAlign: "right"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      color: "#6b7280",
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 4
    }
  }, l), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 17,
      fontWeight: 800,
      color: c
    }
  }, v)))))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      flex: 1,
      padding: "12px",
      background: "#1a1d2e",
      border: "1px solid #2a2d3e",
      borderRadius: 12,
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 600,
      color: "#94a3b8"
    }
  }, "Cerrar"), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      var el = document.getElementById("viaje-remito-print");
      if (!el) return;
      var html = el.outerHTML;
      var css = "<style>*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}body{margin:0;padding:20px;font-family:'Segoe UI',Arial,sans-serif;font-size:13px;color:#111;background:#fff;}table{width:100%;border-collapse:collapse;}th{background:#1d4ed8!important;color:#fff!important;padding:9px 10px;font-size:11px;text-align:left;letter-spacing:0.5px;text-transform:uppercase;}td{padding:9px 10px;border-bottom:1px solid #1a1d2e;}#viaje-remito-print{box-shadow:none!important;border-radius:0!important;}</style>";
      var iframe = document.createElement("iframe");
      iframe.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:800px;height:600px;border:none;";
      document.body.appendChild(iframe);
      iframe.contentDocument.open();
      iframe.contentDocument.write("<html><head>" + css + "</head><body>" + html + "</body></html>");
      iframe.contentDocument.close();
      setTimeout(function () {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(function () {
          document.body.removeChild(iframe);
        }, 1000);
      }, 500);
    },
    style: {
      flex: 2,
      padding: "12px",
      background: "linear-gradient(135deg,#1d4ed8,#2563eb)",
      border: "none",
      borderRadius: 12,
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 700,
      color: "#fff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 8
    }
  }, "🖨️ Imprimir / Guardar PDF"))));
}

// ─── VIAJES VIEW ─────────────────────────────────────────────────────────────

// ─── COBROS: qué plata entró por cada producto y a qué cuenta fue ─────────────
// Un cobro es la reserva o el saldo de un producto. Se asocia a un ingreso de una cuenta
// mediante movimiento.cobros = [{itemId, parte, cubre, moneda, externo}].
// externo = el ingreso ya estaba cargado a mano: al quitar la asociación no se borra.
const mostrarPlata = (n, moneda) => moneda === "ARS" ? ars(n) : (n < -0.004 ? "-" : "") + "U$D " + Math.abs(n).toLocaleString("es-AR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const margenPlata = moneda => moneda === "ARS" ? 1 : 0.011;
const saldoDeItem = i => i.priceUSD != null ? Math.max(0, i.priceUSD - (i.reservaUSD != null ? i.reservaUSD : (i.reserva || 0) / ARS_TO_USD)) : Math.max(0, (i.price || 0) - (i.reserva || 0));
const calcularCobros = ({
  orders,
  clients,
  viajes,
  finanzas
}) => {
  const nombre = {},
    fechaViaje = {},
    vinculos = {},
    viejos = {},
    lista = [];
  clients.forEach(c => {
    nombre[c.id] = c.name;
  });
  viajes.forEach(v => {
    fechaViaje[v.id] = v.fecha;
  });
  toArr(finanzas.movimientos).filter(m => m.tipo === "entrada").forEach(m => {
    const cs = toArr(m.cobros);
    if (cs.length) {
      cs.forEach(c => {
        const k = c.itemId + "|" + c.parte;
        (vinculos[k] = vinculos[k] || []).push({
          mov: m,
          cubre: c.cubre
        });
      });
      return;
    }
    // Ingresos que creó la app antes de guardar la asociación: se reconocen por su descripción
    const d = m.desc || "",
      corte = d.lastIndexOf(" — ");
    const k = d.startsWith("Reserva ") && corte > 0 ? "reserva|" + d.slice(corte + 3) : d.startsWith("Pago ") ? "saldo|" + d.slice(5) : null;
    if (k) {
      const q = k + "|" + m.moneda;
      (viejos[q] = viejos[q] || []).push(m);
    }
  });
  orders.forEach(o => (o.items || []).forEach(i => {
    const base = {
      itemId: i.id,
      orderId: o.id,
      clienteId: o.clientId,
      cliente: nombre[o.clientId] || "—",
      producto: i.desc || "",
      cancelado: !!i.cancelado,
      precio: i.priceUSD != null ? i.priceUSD : i.price || 0,
      precioMoneda: i.priceUSD != null ? "USD" : "ARS"
    };
    const mixto = i.priceUSD != null !== (i.reservaUSD != null);
    [["reserva", i.reservaUSD != null ? "USD" : "ARS", i.reservaUSD != null ? i.reservaUSD : i.reserva || 0, [i.fechaReserva, i.fechaVenta, o.date], false], ["saldo", base.precioMoneda, i.pagado ? i.saldoCobrado != null ? i.saldoCobrado : saldoDeItem(i) : 0, [i.fechaPago, i.fechaEntrega, fechaViaje[i.viajeId], o.date], mixto]].forEach(([parte, moneda, monto, fechas, aprox]) => {
      const key = i.id + "|" + parte,
        links = vinculos[key] || [];
      if (monto <= margenPlata(moneda) && !links.length) return;
      lista.push({
        ...base,
        key,
        parte,
        moneda,
        monto,
        links,
        aprox,
        asociado: links.reduce((a, l) => a + l.cubre, 0),
        fecha: fechas.find(f => parseFechaAR(f)) || null
      });
    });
  }));
  // Primero coincidencia con el nombre de la clienta; después, solo producto y monto
  [true, false].forEach(exacto => lista.forEach(c => {
    if (c.links.length) return;
    const q = viejos[c.parte + "|" + c.producto.substring(0, 30) + "|" + c.moneda];
    if (!q) return;
    const tol = c.aprox ? c.monto * 0.15 : margenPlata(c.moneda);
    const ix = q.findIndex(m => Math.abs(m.monto - c.monto) <= tol && (!exacto || c.parte === "saldo" || m.desc.startsWith("Reserva " + c.cliente + " — ")));
    if (ix < 0) return;
    c.links = [{
      mov: q[ix],
      cubre: c.monto,
      viejo: true
    }];
    c.asociado = c.monto;
    q.splice(ix, 1);
  }));
  lista.forEach(c => {
    c.falta = c.monto - c.asociado;
  });
  return lista;
};

// Saca un cobro de los ingresos a los que está asociado
const quitarCobro = (movimientos, cobro) => {
  const ids = new Set(cobro.links.map(l => l.mov.id));
  return movimientos.map(m => {
    if (!ids.has(m.id)) return m;
    const cs = toArr(m.cobros),
      propio = cs.find(c => c.itemId === cobro.itemId && c.parte === cobro.parte),
      resto = cs.filter(c => c !== propio);
    if (propio && propio.externo) return {
      ...m,
      cobros: resto
    };
    if (!resto.length) return null;
    const total = cs.reduce((a, c) => a + c.cubre, 0);
    return {
      ...m,
      cobros: resto,
      monto: m.monto * (total - propio.cubre) / total,
      recibido: null,
      recibidoMonto: null,
      recibidoFecha: null
    };
  }).filter(Boolean);
};
const quitarMovimiento = (movimientos, m) => toArr(m.cobros).some(c => c.externo) ? movimientos.map(x => x.id === m.id ? {
  ...x,
  cobros: []
} : x) : movimientos.filter(x => x.id !== m.id);

// Datos que se completan solos al cambiar un producto
const completarItems = (antes, patch) => {
  if (!patch.items) return patch;
  const A = {};
  (antes.items || []).forEach(i => {
    A[i.id] = i;
  });
  return {
    ...patch,
    items: patch.items.map(n => {
      const a = A[n.id];
      if (!a) return n;
      const x = {};
      if (!a.cancelado && n.cancelado) x.fechaCancelado = today();
      if (a.cancelado && !n.cancelado) x.fechaCancelado = null;
      if (!(a.reserva > 0) && n.reserva > 0) x.fechaReserva = today();
      const cambioPrecio = ["price", "priceUSD", "reserva", "reservaUSD"].some(k => (a[k] == null ? null : a[k]) !== (n[k] == null ? null : n[k]));
      if (n.pagado && (!a.pagado || cambioPrecio)) x.saldoCobrado = saldoDeItem(n);
      if (!n.pagado && a.pagado) x.saldoCobrado = null;
      return Object.keys(x).length ? {
        ...n,
        ...x
      } : n;
    })
  };
};
function AsociarModal({
  cobros,
  cobrosTodos,
  finanzas,
  pago = false,
  onConfirm,
  onDespues,
  onClose
}) {
  const cuentas = toArr(finanzas.cuentas),
    moneda = cobros[0].moneda,
    uno = cobros.length === 1;
  const total = cobros.reduce((a, c) => a + c.falta, 0);
  const redondo = n => String(+n.toFixed(moneda === "ARS" ? 0 : 2));
  const [modo, setModo] = useState("nuevo"),
    [cuentaId, setCuentaId] = useState(""),
    [monCuenta, setMonCuenta] = useState(moneda);
  const [cubre, setCubre] = useState(redondo(total)),
    [entro, setEntro] = useState(""),
    [movId, setMovId] = useState("");
  const [fecha, setFecha] = useState(fechaAInput(uno && !pago && cobros[0].fecha || today()));
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const cuenta = cuentas.find(c => c.id === cuentaId);
  const elegir = c => {
    setCuentaId(c.id);
    setMonCuenta(c.moneda === "AMBAS" ? moneda : c.moneda);
  };
  const cambio = monCuenta !== moneda,
    cubreN = uno ? parseFloat(cubre) || 0 : total;
  const convertido = moneda === "USD" ? cubreN * ARS_TO_USD : cubreN / ARS_TO_USD;
  const entroN = cambio ? entro === "" ? convertido : parseFloat(entro) || 0 : cubreN;
  // Ingresos ya cargados, con plata que todavía no se asoció a ningún producto
  const usados = new Set(cobrosTodos.flatMap(c => c.links.filter(l => l.viejo).map(l => l.mov.id)));
  const libres = toArr(finanzas.movimientos).filter(m => m.tipo === "entrada" && m.moneda === moneda && !usados.has(m.id)).map(m => {
    const cs = toArr(m.cobros);
    return {
      m,
      libre: cs.some(c => c.moneda !== m.moneda) ? 0 : m.monto - cs.reduce((a, c) => a + c.cubre, 0)
    };
  }).filter(x => x.libre > margenPlata(moneda)).reverse();
  const okFecha = parseFechaAR(inputAFecha(fecha)),
    okMonto = cubreN > 0 && cubreN <= total + margenPlata(moneda) && entroN > 0;
  const ok = modo === "nuevo" ? cuenta && okFecha && okMonto : movId && okFecha;
  const confirmar = () => {
    if (ok) onConfirm(modo === "nuevo" ? {
      tipo: "nuevo",
      cuentaId,
      moneda: monCuenta,
      monto: entroN,
      cubre: cubreN,
      fecha: inputAFecha(fecha)
    } : {
      tipo: "existente",
      movId,
      libre: libres.find(x => x.m.id === movId).libre,
      fecha: inputAFecha(fecha)
    });
  };
  const boton = (sel, onClick, texto, key) => /*#__PURE__*/React.createElement("button", {
    key: key,
    onClick: onClick,
    "aria-pressed": sel,
    style: {
      ...s,
      padding: "8px 13px",
      borderRadius: 9,
      cursor: "pointer",
      fontSize: 12,
      fontWeight: 700,
      background: sel ? "#6366f1" : "#1e2235",
      border: "1px solid " + (sel ? "#6366f1" : "#2a2d3e"),
      color: sel ? "#fff" : "#94a3b8"
    }
  }, texto);
  return /*#__PURE__*/React.createElement(Modal, {
    title: pago ? "Marcar pagado" : "¿A qué cuenta fue?",
    onClose: onClose,
    lockBackdrop: true
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      background: "#1e2235",
      borderRadius: 12,
      padding: "12px 15px",
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: "#94a3b8",
      lineHeight: 1.5
    }
  }, uno ? cobros[0].cliente + " · " + cobros[0].producto + " · " + (cobros[0].parte === "reserva" ? "Reserva" : "Saldo") : cobros.length + " cobros de " + new Set(cobros.map(c => c.clienteId)).size + " clienta(s)"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20,
      fontWeight: 800,
      color: "#e2e8f0",
      marginTop: 3
    }
  }, mostrarPlata(total, moneda))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap",
      marginBottom: 16
    }
  }, boton(modo === "nuevo", () => setModo("nuevo"), "Cargar el ingreso"), boton(modo === "existente", () => setModo("existente"), "Ya está cargado en una cuenta")), modo === "nuevo" ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Cuenta"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 7,
      flexWrap: "wrap",
      marginBottom: 14
    }
  }, cuentas.length ? cuentas.map(c => boton(c.id === cuentaId, () => elegir(c), c.nombre, c.id)) : /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 12,
      color: "#fbbf24"
    }
  }, "No hay cuentas. Crealas en Cierres mensuales → Cuentas y saldos.")), cuenta && cuenta.moneda === "AMBAS" && /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Entró en"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 7
    }
  }, boton(monCuenta === "ARS", () => setMonCuenta("ARS"), "Pesos"), boton(monCuenta === "USD", () => setMonCuenta("USD"), "Dólares"))), uno && /*#__PURE__*/React.createElement("label", {
    style: {
      display: "block",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Cuánto de este cobro (", moneda === "ARS" ? "$" : "U$D", ")"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    min: "0",
    value: cubre,
    onChange: e => setCubre(e.target.value)
  })), cambio && /*#__PURE__*/React.createElement("label", {
    style: {
      display: "block",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Cuánto entró en la cuenta (", monCuenta === "ARS" ? "$" : "U$D", ")"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    min: "0",
    value: entro,
    placeholder: String(+convertido.toFixed(monCuenta === "ARS" ? 0 : 2)),
    onChange: e => setEntro(e.target.value)
  }))) : /*#__PURE__*/React.createElement("label", {
    style: {
      display: "block",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Ingreso ya cargado"), /*#__PURE__*/React.createElement("select", {
    style: inp,
    value: movId,
    onChange: e => setMovId(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, libres.length ? "— Elegir —" : "No hay ingresos libres en esta moneda"), libres.map(({
    m,
    libre
  }) => /*#__PURE__*/React.createElement("option", {
    key: m.id,
    value: m.id
  }, m.fecha, " · ", (cuentas.find(c => c.id === m.cuentaId) || {}).nombre, " · ", m.desc, " · libre ", mostrarPlata(libre, moneda))))), (modo === "nuevo" || pago) && /*#__PURE__*/React.createElement("label", {
    style: {
      display: "block",
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Fecha en que pagó"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      colorScheme: "dark"
    },
    type: "date",
    value: fecha,
    onChange: e => setFecha(e.target.value)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      flexWrap: "wrap"
    }
  }, pago && /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    disabled: !okFecha,
    onClick: () => onDespues(inputAFecha(fecha)),
    style: {
      flex: "1 1 150px",
      justifyContent: "center"
    }
  }, "La cuenta, después"), /*#__PURE__*/React.createElement(Btn, {
    variant: "success",
    disabled: !ok,
    onClick: confirmar,
    style: {
      flex: "1 1 170px",
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), pago ? "Confirmar pago" : "Asociar")));
}
function FilaConfirmar({
  m,
  onRecibido
}) {
  const [v, setV] = useState(String(+m.monto.toFixed(2))),
    n = parseFloat(v);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 7,
      justifyContent: "flex-end"
    }
  }, /*#__PURE__*/React.createElement("input", {
    "aria-label": "Monto recibido de " + m.desc,
    style: {
      ...inp,
      width: 115,
      padding: "6px 9px",
      fontSize: 12,
      textAlign: "right"
    },
    type: "number",
    min: "0",
    value: v,
    onChange: e => setV(e.target.value)
  }), /*#__PURE__*/React.createElement(Btn, {
    small: true,
    variant: "success",
    disabled: !(n >= 0),
    onClick: () => onRecibido(n)
  }, "Recibido"));
}
function CobrosView({
  cobros,
  finanzas,
  desde,
  onDesde,
  onAsociar,
  onQuitarCobro,
  onMovimientos
}) {
  const [tab, setTab] = useState("sin"),
    [busq, setBusq] = useState(""),
    [parte, setParte] = useState("todas"),
    [cuentaF, setCuentaF] = useState("todas"),
    [orden, setOrden] = useState("cliente"),
    [sel, setSel] = useState([]);
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const cuentas = toArr(finanzas.cuentas),
    movimientos = toArr(finanzas.movimientos),
    corte = parseFechaAR(desde);
  const enFecha = f => {
    const d = parseFechaAR(f);
    return !corte || !d || d >= corte;
  };
  const nombreCuenta = id => (cuentas.find(c => c.id === id) || {}).nombre || "—";
  const t = f => {
    const d = parseFechaAR(f);
    return d ? d.getTime() : 0;
  };
  const sin = cobros.filter(c => Math.abs(c.falta) > margenPlata(c.moneda) && enFecha(c.fecha));
  const visibles = sin.filter(c => (parte === "todas" || c.parte === parte) && coincideBusqueda(c.cliente + " " + c.producto, busq)).sort((a, b) => orden === "nuevo" ? t(b.fecha) - t(a.fecha) : orden === "viejo" ? t(a.fecha) - t(b.fecha) : a.cliente.localeCompare(b.cliente, "es"));
  const elegidos = visibles.filter(c => sel.includes(c.key) && c.falta > 0),
    mezcla = new Set(elegidos.map(c => c.moneda)).size > 1;
  const entradas = movimientos.filter(m => m.tipo === "entrada" && enFecha(m.fecha)).sort((a, b) => t(b.fecha) - t(a.fecha));
  const porConfirmar = entradas.filter(m => !m.recibido),
    confirmados = entradas.filter(m => m.recibido);
  const base = tab === "confirmar" ? porConfirmar : confirmados;
  const movs = base.filter(m => (cuentaF === "todas" || m.cuentaId === cuentaF) && coincideBusqueda(m.desc + " " + nombreCuenta(m.cuentaId), busq));
  const suma = (arr, k, mon) => arr.filter(x => x.moneda === mon).reduce((a, x) => a + x[k], 0);
  const deApp = new Set(cobros.flatMap(c => c.links.map(l => l.mov.id)));
  const cambiar = (m, p) => onMovimientos(movimientos.map(x => x.id === m.id ? {
    ...x,
    ...p
  } : x));
  const td = {
      ...s,
      padding: "10px 11px",
      fontSize: 12,
      color: "#e2e8f0",
      borderBottom: "1px solid #2a2d3e"
    },
    num = {
      ...td,
      textAlign: "right",
      whiteSpace: "nowrap"
    };
  const tabla = (cols, filas, pie) => /*#__PURE__*/React.createElement("div", {
    style: {
      overflowX: "auto",
      border: "1px solid #2a2d3e",
      borderRadius: 14,
      background: "#1a1d2e"
    }
  }, /*#__PURE__*/React.createElement("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse"
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, cols.map(([h, der], i) => /*#__PURE__*/React.createElement("th", {
    key: i,
    style: {
      ...s,
      background: "#312e81",
      color: "#e0e7ff",
      padding: "10px 11px",
      fontSize: 10,
      textTransform: "uppercase",
      letterSpacing: 0.6,
      textAlign: der ? "right" : "left"
    }
  }, h)))), /*#__PURE__*/React.createElement("tbody", null, filas), pie));
  const dato = (l, v, c) => /*#__PURE__*/React.createElement("div", {
    key: l,
    style: {
      ...s,
      background: "#1a1d2e",
      border: "1px solid " + c + "33",
      borderRadius: 12,
      padding: "11px 16px"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 600
    }
  }, l), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 17,
      fontWeight: 800,
      color: c,
      marginTop: 2
    }
  }, v));
  const vacio = x => /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      textAlign: "center",
      padding: "44px 20px",
      fontSize: 13,
      color: "#94a3b8"
    }
  }, x);
  const etiqueta = (x, c) => /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 7,
      fontSize: 10,
      fontWeight: 700,
      color: c,
      background: c + "1f",
      borderRadius: 6,
      padding: "2px 6px",
      whiteSpace: "nowrap"
    }
  }, x);
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 22,
      fontWeight: 800,
      color: "#e2e8f0",
      margin: "0 0 14px"
    }
  }, "💵 Cobros"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap",
      marginBottom: 16
    }
  }, [["sin", "Sin cuenta (" + sin.length + ")"], ["confirmar", "Falta confirmar (" + porConfirmar.length + ")"], ["ok", "Confirmados (" + confirmados.length + ")"]].map(([v, l]) => /*#__PURE__*/React.createElement("button", {
    key: v,
    onClick: () => setTab(v),
    "aria-pressed": tab === v,
    style: {
      ...s,
      padding: "9px 16px",
      borderRadius: 10,
      cursor: "pointer",
      fontSize: 12,
      fontWeight: 700,
      background: tab === v ? "#6366f1" : "#1e2235",
      border: "1px solid " + (tab === v ? "#6366f1" : "#2a2d3e"),
      color: tab === v ? "#fff" : "#94a3b8"
    }
  }, l))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10,
      flexWrap: "wrap",
      marginBottom: 16
    }
  }, tab === "sin" ? [dato("Sin cuenta en dólares", mostrarPlata(suma(visibles, "falta", "USD"), "USD"), "#fbbf24"), dato("Sin cuenta en pesos", ars(suma(visibles, "falta", "ARS")), "#fbbf24")] : [dato("Dólares", mostrarPlata(suma(movs, "monto", "USD"), "USD"), "#60a5fa"), dato("Pesos", ars(suma(movs, "monto", "ARS")), "#60a5fa")]), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap",
      alignItems: "flex-end",
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("input", {
    "aria-label": "Buscar cobros",
    style: {
      ...inp,
      flex: "2 1 220px",
      width: "auto"
    },
    value: busq,
    onChange: e => setBusq(e.target.value),
    placeholder: "Buscar clienta o producto..."
  }), tab === "sin" ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("select", {
    "aria-label": "Tipo de cobro",
    style: {
      ...inp,
      flex: "0 1 170px",
      width: "auto"
    },
    value: parte,
    onChange: e => setParte(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todas"
  }, "Reservas y saldos"), /*#__PURE__*/React.createElement("option", {
    value: "reserva"
  }, "Solo reservas"), /*#__PURE__*/React.createElement("option", {
    value: "saldo"
  }, "Solo saldos")), /*#__PURE__*/React.createElement("select", {
    "aria-label": "Orden",
    style: {
      ...inp,
      flex: "0 1 190px",
      width: "auto"
    },
    value: orden,
    onChange: e => setOrden(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "cliente"
  }, "Clienta A→Z"), /*#__PURE__*/React.createElement("option", {
    value: "nuevo"
  }, "Más nuevos primero"), /*#__PURE__*/React.createElement("option", {
    value: "viejo"
  }, "Más viejos primero"))) : /*#__PURE__*/React.createElement("select", {
    "aria-label": "Cuenta",
    style: {
      ...inp,
      flex: "0 1 200px",
      width: "auto"
    },
    value: cuentaF,
    onChange: e => setCuentaF(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todas"
  }, "Todas las cuentas"), cuentas.map(c => /*#__PURE__*/React.createElement("option", {
    key: c.id,
    value: c.id
  }, c.nombre))), /*#__PURE__*/React.createElement("label", {
    style: {
      flex: "0 1 170px"
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Controlar desde"), /*#__PURE__*/React.createElement("input", {
    type: "date",
    style: {
      ...inp,
      colorScheme: "dark"
    },
    value: fechaAInput(desde),
    onChange: e => {
      const v = e.target.value;
      if (!v) onDesde(null);else if (v.slice(0, 2) === "20") onDesde(inputAFecha(v));
    }
  }))), tab === "sin" && elegidos.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      position: "sticky",
      bottom: 12,
      display: "flex",
      gap: 12,
      alignItems: "center",
      flexWrap: "wrap",
      background: "#312e81",
      borderRadius: 12,
      padding: "10px 16px",
      marginBottom: 12,
      fontSize: 13,
      fontWeight: 700
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, elegidos.length, " elegido(s)", mezcla ? ": elegí solo dólares o solo pesos" : " · " + mostrarPlata(elegidos.reduce((a, c) => a + c.falta, 0), elegidos[0].moneda)), /*#__PURE__*/React.createElement(Btn, {
    small: true,
    variant: "ghost",
    onClick: () => setSel([])
  }, "Limpiar"), /*#__PURE__*/React.createElement(Btn, {
    small: true,
    disabled: mezcla,
    onClick: () => onAsociar(elegidos)
  }, "Asociar juntos")), tab === "sin" ? visibles.length === 0 ? vacio(sin.length ? "No hay cobros que coincidan." : "Toda la plata cobrada tiene una cuenta asignada.") : tabla([[""], ["Clienta"], ["Producto"], ["Valor", 1], ["Cobro"], ["Fecha"], ["Cobrado", 1], ["Sin cuenta", 1], ["", 1]], visibles.map(c => /*#__PURE__*/React.createElement("tr", {
    key: c.key,
    style: {
      background: sel.includes(c.key) ? "rgba(99,102,241,0.12)" : "transparent"
    }
  }, /*#__PURE__*/React.createElement("td", {
    style: td
  }, c.falta > 0 && /*#__PURE__*/React.createElement("input", {
    type: "checkbox",
    "aria-label": "Elegir " + c.producto + " " + c.parte,
    checked: sel.includes(c.key),
    onChange: () => setSel(p => p.includes(c.key) ? p.filter(k => k !== c.key) : [...p, c.key])
  })), /*#__PURE__*/React.createElement("td", {
    style: {
      ...td,
      fontWeight: 700
    }
  }, c.cliente), /*#__PURE__*/React.createElement("td", {
    style: {
      ...td,
      minWidth: 170
    }
  }, c.producto, c.cancelado && etiqueta("Cancelado", "#f87171")), /*#__PURE__*/React.createElement("td", {
    style: num
  }, mostrarPlata(c.precio, c.precioMoneda)), /*#__PURE__*/React.createElement("td", {
    style: td
  }, c.parte === "reserva" ? "Reserva" : "Saldo"), /*#__PURE__*/React.createElement("td", {
    style: {
      ...td,
      whiteSpace: "nowrap"
    }
  }, c.fecha || "—"), /*#__PURE__*/React.createElement("td", {
    style: num
  }, mostrarPlata(c.monto, c.moneda)), /*#__PURE__*/React.createElement("td", {
    style: {
      ...num,
      fontWeight: 800,
      color: c.falta < 0 ? "#f87171" : "#fbbf24"
    }
  }, mostrarPlata(c.falta, c.moneda), c.falta < 0 && etiqueta("De más", "#f87171")), /*#__PURE__*/React.createElement("td", {
    style: num
  }, c.falta > 0 ? /*#__PURE__*/React.createElement(Btn, {
    small: true,
    onClick: () => onAsociar([c])
  }, "Asociar") : /*#__PURE__*/React.createElement(Btn, {
    small: true,
    variant: "danger",
    onClick: () => onQuitarCobro(c)
  }, "Quitar y rehacer"))))) : movs.length === 0 ? vacio(tab === "confirmar" ? "No hay ingresos por confirmar." : "Todavía no hay ingresos confirmados.") : tabla([["Fecha"], ["Cuenta"], ["Concepto"], ["Registrado", 1], ...(tab === "confirmar" ? [["¿Cuánto recibió?", 1]] : [["Recibió", 1], ["Diferencia", 1]]), ["", 1]], movs.map(m => {
    const dif = (m.recibidoMonto != null ? m.recibidoMonto : m.monto) - m.monto;
    return /*#__PURE__*/React.createElement("tr", {
      key: m.id
    }, /*#__PURE__*/React.createElement("td", {
      style: {
        ...td,
        whiteSpace: "nowrap"
      }
    }, m.fecha), /*#__PURE__*/React.createElement("td", {
      style: {
        ...td,
        fontWeight: 700
      }
    }, nombreCuenta(m.cuentaId)), /*#__PURE__*/React.createElement("td", {
      style: {
        ...td,
        minWidth: 180
      }
    }, m.desc), /*#__PURE__*/React.createElement("td", {
      style: num
    }, mostrarPlata(m.monto, m.moneda)), tab === "confirmar" ? /*#__PURE__*/React.createElement("td", {
      style: num
    }, /*#__PURE__*/React.createElement(FilaConfirmar, {
      key: m.id + m.monto,
      m: m,
      onRecibido: n => cambiar(m, {
        recibido: true,
        recibidoMonto: n,
        recibidoFecha: today()
      })
    })) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("td", {
      style: num
    }, mostrarPlata(m.monto + dif, m.moneda)), /*#__PURE__*/React.createElement("td", {
      style: {
        ...num,
        fontWeight: 700,
        color: Math.abs(dif) > margenPlata(m.moneda) ? "#f87171" : "#4ade80"
      }
    }, Math.abs(dif) > margenPlata(m.moneda) ? mostrarPlata(dif, m.moneda) : "Coincide")), /*#__PURE__*/React.createElement("td", {
      style: num
    }, tab === "ok" ? /*#__PURE__*/React.createElement(Btn, {
      small: true,
      variant: "ghost",
      onClick: () => cambiar(m, {
        recibido: null,
        recibidoMonto: null,
        recibidoFecha: null
      })
    }, "Desconfirmar") : deApp.has(m.id) && /*#__PURE__*/React.createElement(Btn, {
      small: true,
      variant: "ghost",
      onClick: () => {
        if (window.confirm("¿Quitar la cuenta de \"" + m.desc + "\"? El cobro vuelve a \"Sin cuenta\".")) onMovimientos(quitarMovimiento(movimientos, m));
      }
    }, "Cambiar cuenta")));
  })));
}
function ViajesView({
  clients = [],
  orders = [],
  viajes = [],
  onAddViaje,
  onUpdateViaje,
  onDeleteViaje,
  onUpdateOrder,
  finanzas = {},
  onSaveFinanzas,
  onIrCierres,
  onPago
}) {
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState(null); // viaje id detail view
  const [newName, setNewName] = useState("");
  const [printClient, setPrintClient] = useState(null);
  const [newFecha, setNewFecha] = useState(today());
  const [busqViajes, setBusqViajes] = useState("");
  const [busqViajesEn, setBusqViajesEn] = useState("");
  const [busqDetalle, setBusqDetalle] = useState("");
  const [busqDetalleEn, setBusqDetalleEn] = useState("");
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [selected]);
  const [editItem, setEditItem] = useState(null); // {orderId, item}

  const usd = n => n != null ? `U$D ${parseFloat(n).toFixed(0)}` : "—";

  // Get all items with llegado=true and their client info
  const allArrivedItems = clients.flatMap(client => {
    const cOrders = orders.filter(o => o.clientId === client.id && o.status !== "cancelado");
    return cOrders.flatMap(order => order.items.filter(i => i.llegado).map(i => ({
      ...i,
      orderId: order.id,
      clientId: client.id,
      clientName: client.name,
      date: order.date,
      viajeId: i.viajeId || null
    })));
  });

  // Assign item to viaje
  const assignToViaje = (orderId, itemId, viajeId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.map(i => i.id === itemId ? {
      ...i,
      viajeId
    } : i);
    onUpdateOrder(orderId, {
      items: updatedItems
    });
  };
  const viajeIds = new Set(viajes.map(v => v.id));
  const viajeItems = viajeId => allArrivedItems.filter(i => i.viajeId === viajeId);
  // Unassigned: no viajeId OR viajeId points to deleted viaje
  const unassigned = allArrivedItems.filter(i => !i.viajeId || !viajeIds.has(i.viajeId));
  const viajeStats = items => {
    const costoUSD = items.filter(i => i.costo != null).reduce((a, i) => a + i.costo, 0);
    const envioUSD = items.filter(i => i.peso != null && !i.sinFlete).reduce((a, i) => a + i.peso * USD_POR_KG, 0);
    const priceUSDtot = items.reduce((a, i) => a + (i.priceUSD != null ? i.priceUSD : i.price / ARS_TO_USD), 0);
    const reservaUSDtot = items.reduce((a, i) => a + (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD), 0);
    const saldoUSDtot = items.reduce((a, i) => a + (i.pagado ? 0 : (i.priceUSD != null ? i.priceUSD : i.price / ARS_TO_USD) - (i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD)), 0);
    const cobradoUSD = items.reduce((a, i) => {
      const resUSD = i.reservaUSD != null ? i.reservaUSD : i.reserva / ARS_TO_USD;
      const prUSD = i.priceUSD != null ? i.priceUSD : i.price / ARS_TO_USD;
      return a + (i.pagado ? prUSD : resUSD);
    }, 0);
    const ganancia = priceUSDtot - costoUSD - envioUSD;
    const pesoTotal = items.filter(i => i.peso != null).reduce((a, i) => a + i.peso, 0);
    return {
      priceUSDtot: priceUSDtot || 0,
      reservaUSDtot: reservaUSDtot || 0,
      saldoUSDtot: saldoUSDtot || 0,
      cobradoUSD: cobradoUSD || 0,
      costoUSD: costoUSD || 0,
      envioUSD: envioUSD || 0,
      ganancia: ganancia || 0,
      count: items.length,
      pesoTotal: pesoTotal || 0
    };
  };
  const detailViaje = selected ? viajes.find(v => v.id === selected) : null;
  const detailItems = selected ? viajeItems(selected) : [];
  const ds = selected ? viajeStats(detailItems || []) : {
    priceUSDtot: 0,
    reservaUSDtot: 0,
    saldoUSDtot: 0,
    cobradoUSD: 0,
    costoUSD: 0,
    envioUSD: 0,
    ganancia: 0,
    count: 0,
    pesoTotal: 0
  };
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const colH = {
    background: "#4f46e5",
    color: "#92400e",
    padding: "9px 12px",
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.7,
    fontWeight: 700,
    whiteSpace: "nowrap",
    borderBottom: "2px solid rgba(251,191,36,0.3)"
  };
  const matchV = (txt, q, qEn) => coincideBusqueda(txt, q) || qEn && coincideBusqueda(txt, qEn);
  const barraBusqueda = (value, onChange, ph, info) => /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 16,
      maxWidth: 440
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search",
    size: 14
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      width: "100%",
      background: "#1e2235",
      border: "1.5px solid rgba(255,255,255,0.1)",
      borderRadius: 10,
      padding: "9px 13px 9px 33px",
      color: "#e2e8f0",
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      fontWeight: 600,
      outline: "none",
      boxSizing: "border-box"
    },
    value: value,
    onChange: e => onChange(e.target.value),
    placeholder: ph
  })), value && info && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      color: "#94a3b8",
      marginTop: 4
    }
  }, info));
  if (selected && detailViaje) return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      marginBottom: 22,
      flexWrap: "wrap"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setSelected(null),
    style: {
      background: "#1e2235",
      border: "1px solid #2a2d3e",
      borderRadius: 10,
      padding: "8px 10px",
      cursor: "pointer",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "back",
    size: 16
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 22,
      color: "#fbbf24",
      margin: 0,
      fontWeight: 800
    }
  }, "✈️ ", detailViaje.name), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      marginTop: 2
    }
  }, "Fecha de llegada: ", detailViaje.fecha, " · ", detailItems.length, " productos")), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      onDeleteViaje(detailViaje.id);
      setSelected(null);
    },
    style: {
      background: "rgba(239,68,68,0.1)",
      border: "1px solid rgba(239,68,68,0.2)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: "#f87171",
      ...s,
      fontSize: 12,
      fontWeight: 600
    }
  }, "🗑️ Eliminar viaje")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      marginBottom: 20,
      flexWrap: "wrap"
    }
  }, [{
    l: "Productos",
    v: ds.count,
    c: "#fbbf24"
  }, {
    l: "Total ventas",
    v: `U$D ${ds.priceUSDtot.toFixed(0)}`,
    c: "#a78bfa"
  }, {
    l: "Cobrado",
    v: `U$D ${ds.cobradoUSD.toFixed(0)}`,
    c: "#22c55e"
  }, {
    l: "Saldo pendiente",
    v: `U$D ${ds.saldoUSDtot.toFixed(0)}`,
    c: "#f87171"
  }, {
    l: "Costo",
    v: usd(ds.costoUSD),
    c: "#fb923c"
  }, {
    l: `Envío x${USD_POR_KG}`,
    v: usd(ds.envioUSD),
    c: "#f59e0b"
  }, {
    l: "Ganancia",
    v: ds.ganancia > 0 ? `U$D ${ds.ganancia.toFixed(0)}` : "—",
    c: "#34d399"
  }, {
    l: "Peso total",
    v: `${ds.pesoTotal.toFixed(2)} kg`,
    c: "#60a5fa"
  }].map(({
    l,
    v,
    c
  }) => /*#__PURE__*/React.createElement("div", {
    key: l,
    style: {
      background: "#1a1d2e",
      border: `1px solid ${c}22`,
      borderRadius: 10,
      padding: "9px 16px",
      display: "flex",
      alignItems: "center",
      gap: 8,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 10,
      color: "#94a3b8",
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: 0.7,
      fontWeight: 600
    }
  }, l), /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 15,
      color: c,
      fontWeight: 800
    }
  }, v)))), detailItems.length > 0 && barraBusqueda(busqDetalle, v => {
    setBusqDetalle(v);
    translateQuery(v).then(t => setBusqDetalleEn(t || ""));
  }, "Buscar clienta o producto en este viaje...", detailItems.filter(i => matchV(i.clientName + " " + i.desc, busqDetalle, busqDetalleEn)).length + " de " + detailItems.length + " productos"), detailItems.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "40px",
      ...s,
      color: "#94a3b8",
      fontSize: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 36,
      marginBottom: 10
    }
  }, "📦"), "No hay productos asignados a este viaje todavía.", /*#__PURE__*/React.createElement("br", null), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: "#94a3b8"
    }
  }, "Asigná productos desde la lista de abajo.")) : /*#__PURE__*/React.createElement("div", {
    style: {
      borderRadius: 14,
      border: "1px solid #2a2d3e",
      marginBottom: 20,
      overflowX: "auto"
    }
  }, /*#__PURE__*/React.createElement("table", {
    style: {
      width: "100%",
      borderCollapse: "collapse"
    }
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Clienta", "Producto", "Precio", "Reserva", "Saldo", "Costo", "Peso kg", "Ganancia", ""].map((h, i) => /*#__PURE__*/React.createElement("th", {
    key: i,
    style: {
      ...colH,
      textAlign: i >= 2 && i < 8 ? "right" : i === 8 ? "center" : "left"
    }
  }, h)))), /*#__PURE__*/React.createElement("tbody", null, (() => {
    const sorted = [...detailItems].filter(i => matchV(i.clientName + " " + i.desc, busqDetalle, busqDetalleEn)).sort((a, b) => a.clientName.localeCompare(b.clientName, "es"));
    const rows = [];
    let lastClient = null;
    sorted.forEach((item, idx) => {
      const priceUSD = item.priceUSD != null ? item.priceUSD : item.price / ARS_TO_USD;
      const costoEnvio = item.sinFlete ? 0 : item.peso != null ? item.peso * USD_POR_KG : null;
      const gan = item.costo != null || costoEnvio != null ? priceUSD - (item.costo || 0) - (costoEnvio || 0) : null;
      const isFirst = item.clientName !== lastClient;
      const clientItems = sorted.filter(i => i.clientName === item.clientName);
      lastClient = item.clientName;
      rows.push(/*#__PURE__*/React.createElement("tr", {
        key: item.id,
        style: {
          background: idx % 2 === 0 ? "#0f1117" : "#1a1d2e",
          borderBottom: "1px solid #2a2d3e"
        }
      }, isFirst ? /*#__PURE__*/React.createElement("td", {
        rowSpan: clientItems.length,
        style: {
          padding: "10px 12px",
          ...s,
          fontSize: 13,
          color: "#e2e8f0",
          fontWeight: 800,
          whiteSpace: "nowrap",
          verticalAlign: "top",
          borderRight: "1px solid #2a2d3e"
        }
      }, /*#__PURE__*/React.createElement("div", null, item.clientName), /*#__PURE__*/React.createElement("button", {
        onClick: () => {
          const cl = clients.find(c => c.id === item.clientId);
          if (cl) setPrintClient({
            client: cl,
            items: sorted.filter(i => i.clientId === item.clientId)
          });
        },
        style: {
          ...s,
          fontSize: 10,
          fontWeight: 700,
          background: "rgba(29,78,216,0.08)",
          border: "1px solid rgba(29,78,216,0.2)",
          borderRadius: 6,
          padding: "3px 8px",
          cursor: "pointer",
          color: "#1d4ed8",
          marginTop: 4,
          display: "block",
          whiteSpace: "nowrap"
        }
      }, "🖨️ Remito")) : null, /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "10px 12px",
          ...s,
          fontSize: 12,
          color: "#e2e8f0",
          fontWeight: 600,
          maxWidth: 240
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          alignItems: "center",
          gap: 4
        }
      }, /*#__PURE__*/React.createElement("div", {
        onClick: () => {
          const order = orders.find(o => o.id === item.orderId);
          if (!order) return;
          const itm = order.items.find(i => i.id === item.id);
          if (itm) setEditItem({
            orderId: item.orderId,
            item: itm
          });
        },
        style: {
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          cursor: "pointer",
          textDecoration: "underline",
          textDecorationStyle: "dotted",
          textUnderlineOffset: 3
        },
        title: item.desc + ' — clic para editar'
      }, item.desc), /*#__PURE__*/React.createElement(NoteTooltip, {
        nota: item.nota
      }))), /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "6px 8px",
          ...s,
          fontSize: 12,
          color: "#15803d",
          fontWeight: 700,
          textAlign: "right",
          whiteSpace: "nowrap"
        }
      }, /*#__PURE__*/React.createElement(ViajeEditCell, {
        value: item.priceUSD != null ? item.priceUSD : null,
        placeholder: item.priceUSD == null ? (item.price / ARS_TO_USD).toFixed(0) : null,
        prefix: "U$D ",
        onSave: v => {
          const order = orders.find(o => o.id === item.orderId);
          if (!order) return;
          onUpdateOrder(item.orderId, {
            items: order.items.map(i => i.id === item.id ? {
              ...i,
              priceUSD: v,
              price: v * ARS_TO_USD
            } : i)
          });
        }
      })), /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "6px 8px",
          ...s,
          fontSize: 12,
          color: "#15803d",
          fontWeight: 600,
          textAlign: "right",
          whiteSpace: "nowrap"
        }
      }, /*#__PURE__*/React.createElement(ViajeEditCell, {
        value: item.reservaUSD != null ? item.reservaUSD : null,
        placeholder: item.reservaUSD == null ? (item.reserva / ARS_TO_USD).toFixed(0) : null,
        prefix: "U$D ",
        onSave: v => {
          const order = orders.find(o => o.id === item.orderId);
          if (!order) return;
          onUpdateOrder(item.orderId, {
            items: order.items.map(i => i.id === item.id ? {
              ...i,
              reservaUSD: v,
              reserva: v * ARS_TO_USD
            } : i)
          });
        }
      })), /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "6px 8px",
          ...s,
          fontSize: 12,
          color: item.pagado ? "#15803d" : "#dc2626",
          fontWeight: 700,
          textAlign: "right",
          whiteSpace: "nowrap"
        }
      }, item.pagado ? "✓" : `U$D ${(priceUSD - (item.reservaUSD != null ? item.reservaUSD : item.reserva / ARS_TO_USD)).toFixed(0)}`), /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "6px 8px",
          ...s,
          fontSize: 12,
          color: "#c2410c",
          fontWeight: 600,
          textAlign: "right",
          whiteSpace: "nowrap"
        }
      }, /*#__PURE__*/React.createElement(ViajeEditCell, {
        value: item.costo,
        prefix: "U$D ",
        onSave: v => {
          const order = orders.find(o => o.id === item.orderId);
          if (!order) return;
          onUpdateOrder(item.orderId, {
            items: order.items.map(i => i.id === item.id ? {
              ...i,
              costo: v
            } : i)
          });
        }
      })), /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "6px 8px",
          ...s,
          fontSize: 12,
          color: "#1d4ed8",
          fontWeight: 600,
          textAlign: "right",
          whiteSpace: "nowrap"
        }
      }, /*#__PURE__*/React.createElement(ViajeEditCell, {
        value: item.peso,
        suffix: " kg",
        onSave: v => {
          const order = orders.find(o => o.id === item.orderId);
          if (!order) return;
          onUpdateOrder(item.orderId, {
            items: order.items.map(i => i.id === item.id ? {
              ...i,
              peso: v
            } : i)
          });
        }
      })), /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "6px 8px",
          ...s,
          fontSize: 12,
          color: gan != null ? gan > 0 ? "#15803d" : "#dc2626" : "#64748b",
          fontWeight: 700,
          textAlign: "right",
          whiteSpace: "nowrap"
        }
      }, gan != null ? `U$D ${gan.toFixed(0)}` : "—"), /*#__PURE__*/React.createElement("td", {
        style: {
          padding: "10px 12px",
          textAlign: "center",
          whiteSpace: "nowrap"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          display: "flex",
          gap: 4,
          justifyContent: "center",
          flexWrap: "wrap"
        }
      }, /*#__PURE__*/React.createElement("button", {
        onClick: () => onPago(item.orderId, item.id),
        style: {
          ...s,
          fontSize: 10,
          fontWeight: 700,
          background: item.pagado ? "rgba(34,197,94,0.15)" : "rgba(248,113,113,0.1)",
          border: item.pagado ? "1px solid rgba(34,197,94,0.3)" : "1px solid rgba(248,113,113,0.2)",
          borderRadius: 8,
          padding: "3px 8px",
          cursor: "pointer",
          color: item.pagado ? "#15803d" : "#dc2626",
          whiteSpace: "nowrap"
        }
      }, item.pagado ? "✓ Pagado" : "Marcar pagado"), /*#__PURE__*/React.createElement("button", {
        onClick: () => {
          const order = orders.find(o => o.id === item.orderId);
          if (!order) return;
          const updatedItems = order.items.map(i => i.id === item.id ? {
            ...i,
            entregado: !i.entregado,
            fechaEntrega: i.entregado ? null : today()
          } : i);
          onUpdateOrder(item.orderId, {
            items: updatedItems
          });
        },
        style: {
          ...s,
          fontSize: 10,
          fontWeight: 700,
          background: item.entregado ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.06)",
          border: item.entregado ? "1px solid rgba(99,102,241,0.35)" : "1px solid rgba(99,102,241,0.2)",
          borderRadius: 8,
          padding: "3px 8px",
          cursor: "pointer",
          color: item.entregado ? "#6366f1" : "#818cf8",
          whiteSpace: "nowrap"
        }
      }, item.entregado ? "📦 Entregado" : "📦 Entregar"), /*#__PURE__*/React.createElement("button", {
        onClick: () => assignToViaje(item.orderId, item.id, null),
        style: {
          ...s,
          fontSize: 10,
          fontWeight: 700,
          background: "rgba(239,68,68,0.08)",
          border: "1px solid rgba(239,68,68,0.2)",
          borderRadius: 8,
          padding: "3px 8px",
          cursor: "pointer",
          color: "#dc2626"
        }
      }, "Quitar")))));
    });
    return rows;
  })()))), unassigned.length > 0 && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", {
    style: {
      ...s,
      fontSize: 14,
      color: "#94a3b8",
      fontWeight: 600,
      marginBottom: 12
    }
  }, "📦 Productos llegados sin asignar (", unassigned.length, ") — tocá \"Agregar\" para incluirlos en este viaje"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gap: 6
    }
  }, [...unassigned].filter(i => matchV(i.clientName + " " + i.desc, busqDetalle, busqDetalleEn)).sort((a, b) => a.clientName.localeCompare(b.clientName, "es")).map(item => /*#__PURE__*/React.createElement("div", {
    key: item.id,
    style: {
      background: "#1a1d2e",
      borderRadius: 10,
      padding: "10px 14px",
      border: "1px solid #2a2d3e",
      display: "flex",
      alignItems: "center",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 12,
      color: "#1d4ed8",
      fontWeight: 700,
      marginRight: 10
    }
  }, item.clientName), /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8"
    }
  }, item.desc)), /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 12,
      color: "#e2e8f0",
      fontWeight: 600,
      marginRight: 8,
      whiteSpace: "nowrap"
    }
  }, item.priceUSD != null ? `U$D ${item.priceUSD}` : ars(item.price)), /*#__PURE__*/React.createElement("button", {
    onClick: () => assignToViaje(item.orderId, item.id, selected),
    style: {
      ...s,
      fontSize: 11,
      fontWeight: 700,
      background: "rgba(251,191,36,0.15)",
      border: "1px solid rgba(251,191,36,0.3)",
      borderRadius: 8,
      padding: "5px 12px",
      cursor: "pointer",
      color: "#92400e",
      whiteSpace: "nowrap"
    }
  }, "+ Agregar"))))), printClient && /*#__PURE__*/React.createElement(ViajeRemitoModal, {
    client: printClient.client,
    items: printClient.items,
    viajeName: detailViaje?.name || "",
    onClose: () => setPrintClient(null)
  }), editItem && /*#__PURE__*/React.createElement(EditItemModal, {
    item: editItem.item,
    orderId: editItem.orderId,
    finanzas: finanzas || {},
    onSave: (orderId, itemId, patch) => {
      const order = orders.find(o => o.id === orderId);
      if (!order) return;
      const updatedItems = order.items.map(i => i.id === itemId ? {
        ...i,
        ...patch
      } : i);
      onUpdateOrder(orderId, {
        items: updatedItems
      });
      setEditItem(null);
    },
    onClose: () => setEditItem(null)
  }));

  // LIST VIEW
  const parseFecha = f => {
    if (!f) return 0;
    const p = f.split("/");
    if (p.length === 3) return new Date(p[2], p[1] - 1, p[0]).getTime();
    return new Date(f).getTime() || 0;
  };
  const sortedViajes = [...viajes].sort((a, b) => parseFecha(b.fecha) - parseFecha(a.fecha));
  const viajesFiltrados = sortedViajes.filter(v => {
    if (!busqViajes) return true;
    if (matchV((v.name || "") + " " + (v.fecha || ""), busqViajes, busqViajesEn)) return true;
    return viajeItems(v.id).some(i => matchV(i.clientName + " " + i.desc, busqViajes, busqViajesEn));
  });
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 20,
      flexWrap: "wrap",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 22,
      color: "#fbbf24",
      margin: 0,
      fontWeight: 800
    }
  }, "✈️ Cierres por Viaje"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      marginTop: 4
    }
  }, viajes.length, " viaje", viajes.length !== 1 ? "s" : "", " · ", unassigned.length, " producto", unassigned.length !== 1 ? "s" : "", " llegados sin asignar")), /*#__PURE__*/React.createElement("button", {
    onClick: onIrCierres,
    style: {
      ...s,
      fontSize: 13,
      fontWeight: 700,
      background: "rgba(99,102,241,0.08)",
      border: "1px solid rgba(99,102,241,0.3)",
      borderRadius: 10,
      padding: "10px 18px",
      cursor: "pointer",
      color: "#818cf8",
      display: "flex",
      alignItems: "center",
      gap: 6
    }
  }, "📅 Cierres mensuales"), /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowNew(true),
    style: {
      ...s,
      fontSize: 13,
      fontWeight: 700,
      background: "linear-gradient(135deg,#f59e0b,#d97706)",
      border: "none",
      borderRadius: 10,
      padding: "10px 20px",
      cursor: "pointer",
      color: "#1c1917",
      display: "flex",
      alignItems: "center",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), "Nuevo viaje")), viajes.length > 0 && barraBusqueda(busqViajes, v => {
    setBusqViajes(v);
    translateQuery(v).then(t => setBusqViajesEn(t || ""));
  }, "Buscar viaje, clienta o producto...", viajesFiltrados.length + " de " + viajes.length + " viajes"), unassigned.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "rgba(251,191,36,0.08)",
      border: "1px solid rgba(251,191,36,0.2)",
      borderRadius: 12,
      padding: "12px 16px",
      marginBottom: 20,
      display: "flex",
      alignItems: "center",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 20
    }
  }, "📦"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      color: "#fbbf24",
      fontWeight: 600
    }
  }, unassigned.length, " producto", unassigned.length !== 1 ? "s" : "", " llegado", unassigned.length !== 1 ? "s" : "", " a ARG sin asignar a ningún viaje")), viajes.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "60px",
      ...s,
      color: "#94a3b8"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 48,
      marginBottom: 14
    }
  }, "✈️"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      color: "#94a3b8",
      marginBottom: 8
    }
  }, "Aún no creaste ningún viaje"), /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowNew(true),
    style: {
      background: "none",
      border: "1px dashed #3a3d4e",
      borderRadius: 10,
      padding: "9px 20px",
      color: "#94a3b8",
      cursor: "pointer",
      ...s,
      fontSize: 13
    }
  }, "+ Crear primer viaje")) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill,minmax(320px,1fr))",
      gap: 12
    }
  }, viajesFiltrados.length === 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      color: "#94a3b8",
      fontSize: 13,
      padding: "20px 4px"
    }
  }, "No hay viajes que coincidan con la búsqueda."), viajesFiltrados.map(viaje => {
    const items = viajeItems(viaje.id);
    const st = viajeStats(items);
    return /*#__PURE__*/React.createElement("div", {
      key: viaje.id,
      onClick: () => setSelected(viaje.id),
      style: {
        background: "#1a1d2e",
        borderRadius: 16,
        padding: 20,
        border: "1px solid rgba(251,191,36,0.15)",
        cursor: "pointer",
        transition: "border .15s,background .15s"
      },
      onMouseEnter: e => {
        e.currentTarget.style.background = "rgba(255,255,255,0.06)";
        e.currentTarget.style.border = "1px solid rgba(251,191,36,0.4)";
      },
      onMouseLeave: e => {
        e.currentTarget.style.background = "rgba(255,255,255,0.03)";
        e.currentTarget.style.border = "1px solid rgba(251,191,36,0.15)";
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 14
      }
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 16,
        color: "#fbbf24",
        fontWeight: 800,
        marginBottom: 2
      }
    }, "✈️ ", viaje.name), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 11,
        color: "#94a3b8",
        fontWeight: 700
      }
    }, "Llegada: ", viaje.fecha, " · ", st.count, " productos")), /*#__PURE__*/React.createElement("button", {
      onClick: e => {
        e.stopPropagation();
        onDeleteViaje(viaje.id);
      },
      style: {
        background: "none",
        border: "none",
        color: "#94a3b8",
        cursor: "pointer",
        padding: 4
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: "trash",
      size: 13
    }))), /*#__PURE__*/React.createElement("div", {
      style: {
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 8
      }
    }, [["Ventas", `U$D ${st.priceUSDtot.toFixed(0)}`, "#a78bfa"], ["Cobrado", `U$D ${st.cobradoUSD.toFixed(0)}`, "#22c55e"], ["Saldo", `U$D ${st.saldoUSDtot.toFixed(0)}`, "#f87171"], ["Ganancia", st.ganancia > 0 ? `U$D ${st.ganancia.toFixed(0)}` : "—", "#34d399"]].map(([l, v, c]) => /*#__PURE__*/React.createElement("div", {
      key: l,
      style: {
        background: "#1a1d2e",
        borderRadius: 8,
        padding: "8px 10px"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 9,
        color: "#94a3b8",
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: 0.7,
        marginBottom: 3
      }
    }, l), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        fontSize: 13,
        color: c,
        fontWeight: 700
      }
    }, v)))));
  })), showNew && /*#__PURE__*/React.createElement(Modal, {
    title: "Nuevo viaje",
    onClose: () => setShowNew(false)
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Nombre del viaje"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: newName,
    onChange: e => setNewName(e.target.value),
    placeholder: "Ej: Viaje Mayo 2026",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 22
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Fecha de llegada a ARG"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: newFecha,
    onChange: e => setNewFecha(e.target.value),
    placeholder: "dd/mm/aaaa"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: () => setShowNew(false),
    style: {
      flex: 1,
      justifyContent: "center"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement(Btn, {
    variant: "amber",
    disabled: !newName.trim(),
    onClick: () => {
      if (newName.trim()) {
        onAddViaje({
          name: newName.trim(),
          fecha: newFecha
        });
        setShowNew(false);
        setNewName("");
        setNewFecha(today());
      }
    },
    style: {
      flex: 2,
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), "Crear viaje"))));
}

// ─── CATALOGO VIEW ───────────────────────────────────────────────────────────
function CatalogoView({
  catalogo,
  onAdd,
  onUpdate,
  onDelete
}) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    name: "",
    price: "",
    priceUSD: false,
    costo: "",
    peso: "",
    photoUrl: ""
  });
  const resetForm = () => setForm({
    name: "",
    price: "",
    priceUSD: false,
    costo: "",
    peso: "",
    photoUrl: ""
  });
  const openNew = () => {
    resetForm();
    setEditing(null);
    setShowForm(true);
  };
  const openEdit = prod => {
    setForm({
      name: prod.name,
      price: prod.priceUSD != null ? prod.priceUSD : prod.price || "",
      priceUSD: prod.priceUSD != null,
      costo: prod.costo || "",
      peso: prod.peso || "",
      photoUrl: prod.photoUrl || ""
    });
    setEditing(prod.id);
    setShowForm(true);
  };
  const handleSave = () => {
    if (!form.name.trim()) return;
    const priceARS = form.priceUSD ? parseFloat(form.price) * ARS_TO_USD : parseFloat(form.price) || 0;
    const item = {
      name: form.name.trim(),
      price: priceARS,
      priceUSD: form.priceUSD ? parseFloat(form.price) : null,
      costo: form.costo ? parseFloat(form.costo) : null,
      peso: form.peso ? parseFloat(form.peso) : null,
      photoUrl: form.photoUrl.trim()
    };
    if (editing) {
      onUpdate(editing, item);
    } else {
      onAdd(item);
    }
    setShowForm(false);
    resetForm();
    setEditing(null);
  };
  const filtered = catalogo.filter(p => coincideBusqueda(p.name, search));
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const imgSrc = url => {
    if (!url) return null;
    const g = url.match(/gyazo\.com\/([a-zA-Z0-9]+)/);
    if (g) return `https://i.gyazo.com/${g[1]}.png`;
    return url;
  };
  const CurrencyToggle = ({
    isUSD,
    onToggle
  }) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      background: "#1e2235",
      borderRadius: 8,
      padding: 2,
      gap: 2
    }
  }, [["ARS", "$"], ["USD", "U$D"]].map(([cur, sym]) => /*#__PURE__*/React.createElement("button", {
    key: cur,
    onClick: () => onToggle(cur === "USD"),
    style: {
      padding: "3px 10px",
      borderRadius: 6,
      border: "none",
      cursor: "pointer",
      background: isUSD === (cur === "USD") ? cur === "USD" ? "#16a34a" : "#2563eb" : "transparent",
      color: isUSD === (cur === "USD") ? "#fff" : "#475569",
      ...s,
      fontSize: 11,
      fontWeight: 700
    }
  }, sym, " ", cur)));
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 20,
      flexWrap: "wrap",
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 22,
      color: "#60a5fa",
      margin: 0,
      fontWeight: 800
    }
  }, "🛍️ Catálogo de productos"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      marginTop: 4
    }
  }, catalogo.length, " producto", catalogo.length !== 1 ? "s" : "", " guardado", catalogo.length !== 1 ? "s" : "")), /*#__PURE__*/React.createElement("button", {
    onClick: openNew,
    style: {
      ...s,
      fontSize: 13,
      fontWeight: 700,
      background: "linear-gradient(135deg,#3b82f6,#2563eb)",
      border: "none",
      borderRadius: 10,
      padding: "10px 20px",
      cursor: "pointer",
      color: "#fff",
      display: "flex",
      alignItems: "center",
      gap: 6
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "plus",
    size: 14
  }), "Nuevo producto")), catalogo.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative",
      marginBottom: 20,
      maxWidth: 400
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "search",
    size: 14
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    value: search,
    onChange: e => setSearch(e.target.value),
    placeholder: "Buscar producto..."
  })), filtered.length === 0 ? /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: "center",
      padding: "60px",
      ...s,
      color: "#94a3b8"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 48,
      marginBottom: 14
    }
  }, "🛍️"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      color: "#94a3b8",
      marginBottom: 8
    }
  }, catalogo.length === 0 ? "Catálogo vacío" : "Sin resultados"), catalogo.length === 0 && /*#__PURE__*/React.createElement("button", {
    onClick: openNew,
    style: {
      background: "none",
      border: "1px dashed #3a3d4e",
      borderRadius: 10,
      padding: "9px 20px",
      color: "#94a3b8",
      cursor: "pointer",
      ...s,
      fontSize: 13
    }
  }, "+ Agregar primer producto")) : /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))",
      gap: 12
    }
  }, filtered.map(prod => /*#__PURE__*/React.createElement("div", {
    key: prod.id,
    style: {
      background: "#1a1d2e",
      borderRadius: 16,
      overflow: "hidden",
      border: "1px solid rgba(96,165,250,0.12)"
    }
  }, prod.photoUrl ? /*#__PURE__*/React.createElement("div", {
    style: {
      height: 160,
      background: "#1a1d2e",
      overflow: "hidden",
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: imgSrc(prod.photoUrl),
    alt: prod.name,
    style: {
      width: "100%",
      height: "100%",
      objectFit: "cover"
    },
    onError: e => {
      e.target.style.display = "none";
    }
  })) : /*#__PURE__*/React.createElement("div", {
    style: {
      height: 100,
      background: "rgba(96,165,250,0.05)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "#94a3b8",
      fontSize: 32
    }
  }, "🛍️"), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 14,
      color: "#e2e8f0",
      fontWeight: 800,
      marginBottom: 8,
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap"
    }
  }, prod.name), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      flexWrap: "wrap",
      gap: 6,
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 11,
      background: "rgba(96,165,250,0.1)",
      color: "#60a5fa",
      borderRadius: 6,
      padding: "3px 8px",
      fontWeight: 600
    }
  }, prod.priceUSD != null ? `U$D ${prod.priceUSD}` : ars(prod.price || 0)), prod.costo != null && /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 11,
      background: "rgba(251,146,60,0.1)",
      color: "#fb923c",
      borderRadius: 6,
      padding: "3px 8px",
      fontWeight: 600
    }
  }, "Costo U$D ", prod.costo), prod.peso != null && /*#__PURE__*/React.createElement("span", {
    style: {
      ...s,
      fontSize: 11,
      background: "rgba(96,165,250,0.08)",
      color: "#60a5fa",
      borderRadius: 6,
      padding: "3px 8px"
    }
  }, prod.peso, "kg")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => openEdit(prod),
    style: {
      flex: 1,
      padding: "7px",
      background: "rgba(167,139,250,0.1)",
      border: "1px solid rgba(167,139,250,0.2)",
      borderRadius: 8,
      cursor: "pointer",
      color: "#a78bfa",
      ...s,
      fontSize: 12,
      fontWeight: 600
    }
  }, "✏️ Editar"), /*#__PURE__*/React.createElement("button", {
    onClick: () => onDelete(prod.id),
    style: {
      padding: "7px 10px",
      background: "rgba(239,68,68,0.08)",
      border: "1px solid rgba(239,68,68,0.15)",
      borderRadius: 8,
      cursor: "pointer",
      color: "#f87171",
      display: "flex",
      alignItems: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "trash",
    size: 13
  }))))))), showForm && /*#__PURE__*/React.createElement(Modal, {
    title: editing ? "Editar producto" : "Nuevo producto en catálogo",
    onClose: () => {
      setShowForm(false);
      resetForm();
      setEditing(null);
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Nombre del producto *"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: form.name,
    onChange: e => setForm(p => ({
      ...p,
      name: e.target.value
    })),
    placeholder: "Ej: Remera Nike oversize",
    autoFocus: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 5
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: {
      ...lbl,
      marginBottom: 0
    }
  }, "Precio base"), /*#__PURE__*/React.createElement(CurrencyToggle, {
    isUSD: form.priceUSD,
    onToggle: v => setForm(p => ({
      ...p,
      priceUSD: v
    }))
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      ...s,
      fontSize: 12,
      fontWeight: 700,
      pointerEvents: "none"
    }
  }, form.priceUSD ? "U$D" : "$"), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 36
    },
    type: "number",
    value: form.price,
    onChange: e => setForm(p => ({
      ...p,
      price: e.target.value
    })),
    placeholder: form.priceUSD ? "0.00" : "80000"
  })), form.priceUSD && form.price && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 11,
      color: "#94a3b8",
      fontWeight: 700,
      marginTop: 4
    }
  }, "= ", ars(parseFloat(form.price) * ARS_TO_USD))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 10,
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Costo (USD)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: form.costo,
    onChange: e => setForm(p => ({
      ...p,
      costo: e.target.value
    })),
    placeholder: "0.00"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Peso (kg)"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    type: "number",
    value: form.peso,
    onChange: e => setForm(p => ({
      ...p,
      peso: e.target.value
    })),
    placeholder: "0.5"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("label", {
    style: lbl
  }, "Link de la foto"), /*#__PURE__*/React.createElement("div", {
    style: {
      position: "relative"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: "absolute",
      left: 11,
      top: "50%",
      transform: "translateY(-50%)",
      color: "#94a3b8",
      pointerEvents: "none"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "link",
    size: 13
  })), /*#__PURE__*/React.createElement("input", {
    style: {
      ...inp,
      paddingLeft: 32
    },
    value: form.photoUrl,
    onChange: e => setForm(p => ({
      ...p,
      photoUrl: e.target.value
    })),
    placeholder: "https://gyazo.com/..."
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: () => {
      setShowForm(false);
      resetForm();
    },
    style: {
      flex: 1,
      justifyContent: "center"
    }
  }, "Cancelar"), /*#__PURE__*/React.createElement(Btn, {
    variant: "primary",
    disabled: !form.name.trim(),
    onClick: handleSave,
    style: {
      flex: 2,
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), editing ? "Guardar cambios" : "Agregar al catálogo"))));
}

// ─── HISTORIAL DE CAMBIOS (quién hizo qué) ────────────────────────────────────
// Si el programa de escritorio define window.gdUsuario (usuario de Windows), se usa ese nombre.
// Si no, se usa el nombre elegido una vez en esta PC.
const usuarioWindows = () => typeof window.gdUsuario === "string" ? window.gdUsuario.trim() : "";
const getUsuario = () => {
  if (usuarioWindows()) return usuarioWindows();
  try {
    return localStorage.getItem("gadigital_usuario") || "";
  } catch (e) {
    return "";
  }
};
const setUsuarioPC = n => {
  try {
    localStorage.setItem("gadigital_usuario", n);
  } catch (e) {}
};
const ID_PC = (() => {
  try {
    var x = localStorage.getItem("gadigital_pc");
    if (!x) {
      x = uid();
      localStorage.setItem("gadigital_pc", x);
    }
    return x;
  } catch (e) {
    return uid();
  }
})();
const registrarCambios = lista => {
  if (!_db || !lista.length) return;
  const sv = typeof firebase !== "undefined" && firebase.database && firebase.database.ServerValue;
  lista.forEach(c => {
    const id = uid();
    const p = _db.ref("gadigital/appdata/historial/" + id).set({
      ...dbClean(c),
      id,
      ts: sv ? sv.TIMESTAMP : Date.now(),
      usuario: getUsuario() || "Sin nombre",
      pc: ID_PC
    });
    if (p && p.catch) p.catch(e => console.error("No se pudo guardar el historial:", e));
  });
};
const dbListenHistorial = (cb, onError) => {
  if (!_db) return function () {};
  const r = _db.ref("gadigital/appdata/historial").orderByKey().limitToLast(500);
  const f = r.on("value", s => cb(toArr(s.val()).sort((a, b) => (b.ts || 0) - (a.ts || 0))), onError);
  return () => r.off("value", f);
};

// Compara un pedido antes y después, y devuelve los cambios en palabras
const ESTADOS_ITEM = [["llegado", "llegó a Argentina"], ["enMiami", "en Miami"], ["pedidoOnline", "pedido online"], ["enBarco", "en barco"], ["enAvion", "en avión"]];
const cambiosDePedido = (antes, despues, cliente, viajes) => {
  const usd = n => "U$D " + (+n).toLocaleString("es-AR", {
    maximumFractionDigits: 2
  });
  const plata = (i, k) => i[k + "USD"] != null ? usd(i[k + "USD"]) : ars(i[k] || 0);
  const o = v => v == null || v === "" ? "vacío" : v;
  const viaje = id => {
    const v = viajes.find(x => x.id === id);
    return v ? v.name : "un viaje eliminado";
  };
  const A = {},
    out = [];
  (antes.items || []).forEach(i => {
    A[i.id] = i;
  });
  (despues.items || []).forEach(n => {
    const a = A[n.id];
    delete A[n.id];
    if (!a) {
      out.push({
        tipo: "alta",
        cliente,
        producto: n.desc,
        detalle: ["Agregó el producto (" + plata(n, "price") + ")"]
      });
      return;
    }
    const det = [];
    let tipo = "edicion";
    if (!!a.cancelado !== !!n.cancelado) {
      tipo = "cancelacion";
      det.push(n.cancelado ? "Canceló el producto" : "Reactivó el producto");
    } else {
      const nuevo = ESTADOS_ITEM.filter(e => !a[e[0]] && n[e[0]]),
        quitado = ESTADOS_ITEM.filter(e => a[e[0]] && !n[e[0]]);
      if (nuevo.length) {
        tipo = "estado";
        det.push("Estado: " + nuevo.map(e => e[1]).join(", "));
      } else if (quitado.length) {
        tipo = "estado";
        det.push("Quitó el estado: " + quitado.map(e => e[1]).join(", "));
      }
    }
    if (!!a.entregado !== !!n.entregado) {
      tipo = "estado";
      det.push(n.entregado ? "Marcó como entregado" : "Quitó la marca de entregado");
    } else if (o(a.fechaEntrega) !== o(n.fechaEntrega)) det.push("Fecha de entrega: " + o(a.fechaEntrega) + " → " + o(n.fechaEntrega));
    if (!!a.pagado !== !!n.pagado) {
      tipo = "pago";
      det.push(n.pagado ? "Marcó como pagado" : "Quitó la marca de pagado");
    } else if (o(a.fechaPago) !== o(n.fechaPago)) {
      tipo = "pago";
      det.push("Fecha de pago: " + o(a.fechaPago) + " → " + o(n.fechaPago));
    }
    [["price", "Precio"], ["reserva", "Reserva"]].forEach(([k, l]) => {
      if (plata(a, k) !== plata(n, k)) det.push(l + ": " + plata(a, k) + " → " + plata(n, k));
    });
    if (o(a.costo) !== o(n.costo)) det.push("Costo: " + (a.costo != null ? usd(a.costo) : "vacío") + " → " + (n.costo != null ? usd(n.costo) : "vacío"));
    [["peso", "Peso (kg)"], ["desc", "Nombre"], ["nota", "Nota"], ["medioEnvio", "Debe viajar en"]].forEach(([k, l]) => {
      if (o(a[k]) !== o(n[k])) det.push(l + ": " + o(a[k]) + " → " + o(n[k]));
    });
    if ((a.cantidad || 1) !== (n.cantidad || 1)) det.push("Cantidad: " + (a.cantidad || 1) + " → " + (n.cantidad || 1));
    if (!!a.sinFlete !== !!n.sinFlete) det.push(n.sinFlete ? "Marcó sin costo de flete" : "Volvió a contar el flete");
    if (o(a.fechaVenta) !== o(n.fechaVenta)) det.push("Fecha de venta: " + o(a.fechaVenta) + " → " + o(n.fechaVenta));
    if ((a.viajeId || null) !== (n.viajeId || null)) det.push(n.viajeId ? "Asignó al viaje " + viaje(n.viajeId) : "Quitó del viaje " + viaje(a.viajeId));
    if (det.length) out.push({
      tipo,
      cliente,
      producto: n.desc,
      detalle: det
    });
  });
  Object.values(A).forEach(i => out.push({
    tipo: "cancelacion",
    cliente,
    producto: i.desc,
    detalle: ["Eliminó el producto (" + plata(i, "price") + ")"]
  }));
  return out;
};
const cambiosDeFinanzas = (antes, ahora) => {
  const out = [],
    plata = x => x.moneda === "ARS" ? ars(x.monto) : "U$D " + x.monto;
  const comparar = (k, texto) => {
    const A = toArr(antes[k]),
      B = toArr(ahora[k]),
      ia = new Set(A.map(x => x.id)),
      ib = new Set(B.map(x => x.id));
    B.filter(x => !ia.has(x.id)).forEach(x => out.push({
      tipo: "finanzas",
      detalle: [texto(x, true)]
    }));
    A.filter(x => !ib.has(x.id)).forEach(x => out.push({
      tipo: "finanzas",
      detalle: [texto(x, false)]
    }));
  };
  comparar("cierresGanancia", (x, a) => (a ? "Cerró " : "Reabrió ") + nombreMes(x.mes));
  comparar("gastos", (x, a) => (a ? "Cargó" : "Borró") + " el egreso " + x.desc + " (" + plata(x) + ") de " + nombreMes(x.mes));
  comparar("cuentas", (x, a) => (a ? "Creó" : "Eliminó") + " la cuenta " + x.nombre);
  comparar("movimientos", (x, a) => (a ? "Cargó" : "Borró") + " un movimiento: " + x.desc + " (" + (x.tipo === "salida" ? "-" : "+") + plata(x) + ")");
  comparar("cierres", (x, a) => (a ? "Guardó" : "Borró") + " los saldos de " + nombreMes(x.mes));
  toArr(ahora.movimientos).forEach(m => {
    const v = toArr(antes.movimientos).find(x => x.id === m.id);
    if (!v) return;
    if (!!v.recibido !== !!m.recibido) out.push({
      tipo: "pago",
      detalle: [m.recibido ? "Confirmó como recibido: " + m.desc + " (" + mostrarPlata(m.recibidoMonto, m.moneda) + ")" : "Quitó la confirmación de: " + m.desc]
    });else if (toArr(v.cobros).length !== toArr(m.cobros).length) out.push({
      tipo: "pago",
      detalle: ["Cambió los productos asociados al ingreso " + m.desc]
    });
  });
  toArr(ahora.gastos).forEach(g => {
    const v = toArr(antes.gastos).find(x => x.id === g.id);
    if (v && v.monto !== g.monto) out.push({
      tipo: "finanzas",
      detalle: ["Cambió el egreso " + g.desc + " de " + nombreMes(g.mes) + ": " + plata(v) + " → " + plata(g)]
    });
  });
  const crit = {
    venta: "venta",
    pago: "pago",
    entrega: "entrega",
    llegada: "llegada"
  };
  toArr(ahora.parametros).forEach(p => {
    const v = toArr(antes.parametros).find(x => x.id === p.id) || {};
    const det = [];
    if (p.id === "control") {
      if ((p.desde || null) !== (v.desde || null)) det.push("Los cobros ahora se controlan " + (p.desde ? "desde el " + p.desde : "completos"));
    } else if (p.id === "general") {
      if (p.criterio !== v.criterio) det.push("Los cierres ahora cuentan por fecha de " + crit[p.criterio]);
    } else {
      if (p.kg !== v.kg) det.push(nombreMes(p.id) + ": valor del kg " + (v.kg || USD_POR_KG) + " → " + p.kg);
      if (p.tc !== v.tc) det.push(nombreMes(p.id) + ": pesos por dólar " + (v.tc || ARS_TO_USD) + " → " + p.tc);
    }
    if (det.length) out.push({
      tipo: "finanzas",
      detalle: det
    });
  });
  return out;
};
function NombreModal({
  onSave,
  onClose
}) {
  const [n, setN] = useState(getUsuario());
  const ok = n.trim().length > 0;
  const guardar = () => ok && onSave(n.trim());
  return /*#__PURE__*/React.createElement(Modal, {
    title: "¿Quién usa esta PC?",
    onClose: onClose,
    lockBackdrop: true
  }, /*#__PURE__*/React.createElement("p", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color: "#94a3b8",
      lineHeight: 1.6,
      margin: "0 0 14px"
    }
  }, "Este nombre va a aparecer en el listado de cambios junto a lo que se haga desde esta PC."), /*#__PURE__*/React.createElement("label", {
    style: {
      display: "block",
      marginBottom: 20
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: lbl
  }, "Nombre"), /*#__PURE__*/React.createElement("input", {
    style: inp,
    value: n,
    maxLength: 40,
    autoFocus: true,
    onChange: e => setN(e.target.value),
    onKeyDown: e => e.key === "Enter" && guardar()
  })), /*#__PURE__*/React.createElement(Btn, {
    disabled: !ok,
    onClick: guardar,
    style: {
      width: "100%",
      justifyContent: "center"
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "check",
    size: 14
  }), "Guardar"));
}
function CambiosView({
  historial,
  error,
  vistoHasta,
  onCambiarNombre
}) {
  const [tipo, setTipo] = useState("todos"),
    [quien, setQuien] = useState("todos"),
    [busq, setBusq] = useState(""),
    [cuantos, setCuantos] = useState(100);
  const s = {
    fontFamily: "'Sora',sans-serif"
  };
  const TIPOS = {
    pago: ["Pagos", "#4ade80"],
    cancelacion: ["Cancelados y eliminados", "#f87171"],
    estado: ["Estados", "#fbbf24"],
    alta: ["Altas", "#60a5fa"],
    edicion: ["Ediciones", "#a78bfa"],
    finanzas: ["Finanzas", "#34d399"],
    otros: ["Otros", "#94a3b8"]
  };
  const usuarios = Array.from(new Set(historial.map(h => h.usuario))).sort();
  const lista = historial.filter(h => (tipo === "todos" || h.tipo === tipo) && (quien === "todos" || h.usuario === quien) && coincideBusqueda([h.usuario, h.cliente, h.producto, ...toArr(h.detalle)].filter(Boolean).join(" "), busq));
  let ultimoDia = "";
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 900,
      margin: "0 auto"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
      flexWrap: "wrap",
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      ...s,
      fontSize: 22,
      fontWeight: 800,
      color: "#e2e8f0",
      margin: 0
    }
  }, "🕘 Cambios"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 12,
      color: "#94a3b8",
      display: "flex",
      alignItems: "center",
      gap: 10
    }
  }, "Esta PC: ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: "#e2e8f0"
    }
  }, getUsuario() || "Sin nombre"), !usuarioWindows() && /*#__PURE__*/React.createElement(Btn, {
    small: true,
    variant: "ghost",
    onClick: onCambiarNombre
  }, "Cambiar nombre"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      gap: 8,
      flexWrap: "wrap",
      marginBottom: 16
    }
  }, /*#__PURE__*/React.createElement("input", {
    "aria-label": "Buscar cambios",
    style: {
      ...inp,
      flex: "2 1 220px",
      width: "auto"
    },
    value: busq,
    onChange: e => setBusq(e.target.value),
    placeholder: "Buscar clienta, producto o cambio..."
  }), /*#__PURE__*/React.createElement("select", {
    "aria-label": "Tipo de cambio",
    style: {
      ...inp,
      flex: "1 1 150px",
      width: "auto"
    },
    value: tipo,
    onChange: e => setTipo(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todos"
  }, "Todos los cambios"), Object.keys(TIPOS).map(k => /*#__PURE__*/React.createElement("option", {
    key: k,
    value: k
  }, TIPOS[k][0]))), /*#__PURE__*/React.createElement("select", {
    "aria-label": "Persona",
    style: {
      ...inp,
      flex: "1 1 130px",
      width: "auto"
    },
    value: quien,
    onChange: e => setQuien(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: "todos"
  }, "Todas las personas"), usuarios.map(u => /*#__PURE__*/React.createElement("option", {
    key: u,
    value: u
  }, u)))), error && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      color: "#f87171",
      marginBottom: 14
    }
  }, "No se pudo leer el historial. Revisá la conexión y los permisos de Firebase."), lista.length === 0 && !error && /*#__PURE__*/React.createElement("div", {
    style: {
      ...s,
      fontSize: 13,
      color: "#94a3b8",
      padding: "40px 0",
      textAlign: "center"
    }
  }, historial.length ? "No hay cambios que coincidan." : "Todavía no hay cambios registrados. Van a aparecer acá a partir de ahora."), lista.slice(0, cuantos).map(h => {
    const f = new Date(h.ts),
      dia = f.toLocaleDateString("es-AR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      }),
      cab = dia !== ultimoDia;
    ultimoDia = dia;
    const t = TIPOS[h.tipo] || TIPOS.otros,
      nuevo = h.pc !== ID_PC && h.ts > vistoHasta;
    return /*#__PURE__*/React.createElement(React.Fragment, {
      key: h.id
    }, cab && /*#__PURE__*/React.createElement("h3", {
      style: {
        ...s,
        fontSize: 12,
        fontWeight: 700,
        color: "#94a3b8",
        margin: "18px 0 8px"
      }
    }, dia), /*#__PURE__*/React.createElement("div", {
      style: {
        ...s,
        display: "flex",
        gap: 14,
        padding: "11px 15px",
        marginBottom: 6,
        borderRadius: 12,
        background: nuevo ? "rgba(99,102,241,0.14)" : "#1a1d2e",
        border: "1px solid " + (nuevo ? "rgba(99,102,241,0.5)" : "#2a2d3e")
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 12,
        color: "#94a3b8",
        flexShrink: 0,
        paddingTop: 1
      }
    }, f.toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0,
        overflowWrap: "anywhere"
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontSize: 13,
        color: "#e2e8f0",
        lineHeight: 1.5
      }
    }, /*#__PURE__*/React.createElement("b", null, h.usuario), (h.producto || h.cliente) && /*#__PURE__*/React.createElement("span", {
      style: {
        color: "#94a3b8"
      }
    }, " · ", [h.producto, h.cliente].filter(Boolean).join(" · ")), nuevo && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 8,
        fontSize: 10,
        fontWeight: 700,
        color: "#a5b4fc"
      }
    }, "NUEVO")), toArr(h.detalle).map((d, i) => /*#__PURE__*/React.createElement("div", {
      key: i,
      style: {
        fontSize: 13,
        fontWeight: 600,
        color: t[1],
        marginTop: 2
      }
    }, h.deshecho ? h.deshecho + ": " : "", d)))));
  }), lista.length > cuantos && /*#__PURE__*/React.createElement(Btn, {
    variant: "ghost",
    onClick: () => setCuantos(c => c + 100),
    style: {
      width: "100%",
      justifyContent: "center",
      marginTop: 8
    }
  }, "Ver más"));
}

// ─── APP ROOT ────────────────────────────────────────────────────────────────
function App() {
  // All useState hooks FIRST (React rules)
  const [pwHash] = useState(null);
  const [fbReady, setFbReady] = useState(true);
  const [showSetup, setShowSetup] = useState(false);
  const [showPlanilla, setShowPlanilla] = useState(false);
  const [showViajes, setShowViajes] = useState(false);
  const [showCatalogo, setShowCatalogo] = useState(false);
  const [showNumeros, setShowNumeros] = useState(false);
  const [showCuentas, setShowCuentas] = useState(false);
  const [showOpciones, setShowOpciones] = useState(false);
  const [showCambios, setShowCambios] = useState(false);
  const [historial, setHistorial] = useState([]);
  const [historialError, setHistorialError] = useState(false);
  const [pedirNombre, setPedirNombre] = useState(!getUsuario());
  const [vistoHasta, setVistoHasta] = useState(() => {
    try {
      var v = parseFloat(localStorage.getItem("gadigital_cambios_visto"));
      if (!v) {
        v = Date.now();
        localStorage.setItem("gadigital_cambios_visto", String(v));
      }
      return v;
    } catch (e) {
      return Date.now();
    }
  });
  const [configPendiente, setConfigPendiente] = useState(null); // config nueva llegada desde otra PC
  const [updInfo, setUpdInfo] = useState(null); // {build, notes} cuando hay una versión nueva publicada
  const [updBusy, setUpdBusy] = useState(false);
  const [isConnected, setIsConnected] = useState(true);
  const [clients, setClients] = useState([]);
  const [orders, setOrders] = useState([]);
  const [viajes, setViajes] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [finanzas, setFinanzas] = useState({
    cuentas: [],
    movimientos: [],
    cierres: []
  });
  const [showCobros, setShowCobros] = useState(false);
  const [asociando, setAsociando] = useState(null); // {cobros, pago}
  const cobros = React.useMemo(() => calcularCobros({
    orders,
    clients,
    viajes,
    finanzas
  }), [orders, clients, viajes, finanzas]);
  const [syncing, setSyncing] = useState(false);
  const skipFinanzas = useRef(0);
  const [lastSaved, setLastSaved] = useState(null);
  // Sin skip counters — Firebase es la fuente de verdad, los listeners siempre aceptan
  const localOnly = useRef(false); // true durante 2s tras un save para no parpadear UI
  const [selectedClient, setSelectedClient] = useState(null);
  const [showNewClient, setShowNewClient] = useState(false);
  const [showEditClient, setShowEditClient] = useState(false);
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [showRemito, setShowRemito] = useState(false);
  const [toast, setToast] = useState(null);
  // Historial para Deshacer / Rehacer (solo cambios sobre pedidos y productos)
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const histRef = useRef({});
  const [histTick, setHistTick] = useState(0);

  // Atajos: Ctrl+Z deshacer, Ctrl+Y (o Ctrl+Shift+Z) rehacer — salvo mientras se escribe en un campo
  useEffect(() => {
    const onKey = e => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const tag = (e.target && e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target && e.target.isContentEditable) return;
      const k = (e.key || "").toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        histRef.current.deshacer && histRef.current.deshacer();
      } else if (k === "y" || k === "z" && e.shiftKey) {
        e.preventDefault();
        histRef.current.rehacer && histRef.current.rehacer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ── Actualizaciones automáticas (solo dentro de la app de escritorio) ──
  useEffect(() => {
    var gd = window.gdUpdate;
    if (!gd) return;
    try {
      gd.ready();
    } catch (e) {}
    var vivo = true;
    var hayNueva = function (r) {
      return r && r.ok && r.build > APP_BUILD && r.build !== r.bad;
    };
    var chequear = function () {
      return gd.check().then(function (r) {
        if (!vivo) return null;
        setUpdInfo(hayNueva(r) ? r : null);
        return r;
      }).catch(function () {
        return null;
      });
    };
    // Al abrir la app: si hay versión nueva se instala sola (todavía no se está trabajando en nada)
    var t1 = setTimeout(function () {
      chequear().then(function (r) {
        if (hayNueva(r) && !sessionStorage.getItem("gd_auto_upd")) {
          try {
            sessionStorage.setItem("gd_auto_upd", "1");
          } catch (e) {}
          setUpdBusy(true);
          setToast({
            msg: "⬇️ Instalando la versión " + r.build + "... la app se reinicia sola",
            type: "ok"
          });
          gd.apply().then(function (x) {
            if (!x || !x.ok) {
              setUpdBusy(false);
            }
          }).catch(function () {
            setUpdBusy(false);
          });
        }
      });
    }, 3000);
    // Mientras se usa: cada 20 minutos revisa y, si hay algo nuevo, solo muestra el aviso
    var iv = setInterval(chequear, 20 * 60 * 1000);
    return () => {
      vivo = false;
      clearTimeout(t1);
      clearInterval(iv);
    };
  }, []);

  // Al cambiar de apartado o abrir/cerrar una clienta, la pantalla vuelve arriba
  useEffect(() => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [showPlanilla, showViajes, showCatalogo, showCuentas, showOpciones, showNumeros, showCambios, showCobros, selectedClient && selectedClient.id]);

  // useEffect AFTER all useState hooks
  useEffect(() => {
    const tryInit = () => {
      if (typeof firebase !== "undefined" && firebase.database) {
        try {
          initDb(FIREBASE_CFG);
          return true;
        } catch (e) {
          console.error(e);
          return false;
        }
      }
      return false;
    };
    if (!tryInit()) {
      let attempts = 0;
      const iv = setInterval(() => {
        attempts++;
        if (tryInit() || attempts > 40) clearInterval(iv);
      }, 250);
    }
  }, []);
  useEffect(() => {
    setFbReady(true);
    const waitForDb = attempts => {
      attempts = attempts || 0;
      if (_db) {
        // Sin skip — cada update de Firebase se acepta inmediatamente
        // Esto garantiza que los cambios de la socia aparezcan en tiempo real
        dbListenClients(function (arr) {
          if (!localOnly.current) setClients(arr);else setClients(arr);
        });
        dbListenOrders(function (arr) {
          setOrders(arr);
        });
        dbListenViajes(function (arr) {
          setViajes(function (prev) {
            if (arr.length === 0 && prev.length > 0) {
              return prev;
            }
            return arr;
          });
        });
        dbListenCatalogo(function (arr) {
          setCatalogo(arr);
        });
        dbListenHistorial(function (arr) {
          setHistorialError(false);
          setHistorial(arr);
        }, function () {
          setHistorialError(true);
        });
        dbListenFinanzas(function (data) {
          setFinanzas(data || {
            cuentas: [],
            movimientos: [],
            cierres: []
          });
        });
        // Tipo de cambio / valor del kg compartidos entre todas las PCs
        dbListenConfig(function (cfg) {
          if (!cfg) {
            setConfigPendiente(null);
            return;
          }
          var nuevoARS = parseFloat(cfg.ARS_TO_USD) || 1550,
            nuevoKG = parseFloat(cfg.USD_POR_KG) || 40;
          if (nuevoARS === ARS_TO_USD && nuevoKG === USD_POR_KG) {
            setConfigPendiente(null);
            return;
          }
          var nueva = {
            ARS_TO_USD: nuevoARS,
            USD_POR_KG: nuevoKG
          };
          // Recién abierta la app: aplicar directo (una sola vez por sesión, evita bucles)
          if (Date.now() - _appStart < 8000 && !sessionStorage.getItem("gd_cfg_reload")) {
            try {
              sessionStorage.setItem("gd_cfg_reload", "1");
              localStorage.setItem("gadigital_config", JSON.stringify(nueva));
            } catch (e) {}
            window.location.reload();
            return;
          }
          // Si la app ya estaba en uso: avisar sin interrumpir lo que se está haciendo
          setConfigPendiente(nueva);
        });
      } else if (attempts < 50) {
        setTimeout(function () {
          waitForDb(attempts + 1);
        }, 300);
      }
    };
    setTimeout(function () {
      waitForDb(0);
    }, 500);
  }, []);
  const localBackup = function (key, arr) {
    try {
      localStorage.setItem("gadigital_bk_" + key, JSON.stringify(arr));
      localStorage.setItem("gadigital_bk_ts", new Date().toLocaleString("es-AR"));
    } catch (e) {}
  };
  const exportBackup = function () {
    try {
      var nd = {
        clients: clients,
        orders: orders,
        viajes: viajes,
        catalogo: catalogo,
        finanzas: finanzas
      };
      var ts = (localStorage.getItem("gadigital_bk_ts") || "backup").replace(/[/:, ]/g, "-");
      var blob = new Blob([JSON.stringify(nd, null, 2)], {
        type: "application/json"
      });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "gadigital-backup-" + ts + ".json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("Error: " + e.message);
    }
  };
  const flash = function () {
    setSyncing(true);
    setTimeout(function () {
      setSyncing(false);
      setLastSaved(new Date().toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit"
      }));
    }, 800);
  };
  // ── Helpers granulares: compara con estado anterior, solo toca items cambiados ──
  const saveClients = function (newArr, prevArr) {
    setClients(newArr);
    localBackup("clients", newArr);
    if (!isConnected) return;
    flash();
    var prev = prevArr || clients;
    var prevIds = new Set(prev.map(function (x) {
      return x.id;
    }));
    var newIds = new Set(newArr.map(function (x) {
      return x.id;
    }));
    dbSyncDiff("clients", newArr, prev);
  };
  const saveOrders = function (newArr, prevArr) {
    setOrders(newArr);
    localBackup("orders", newArr);
    if (!isConnected) return;
    flash();
    var prev = prevArr || orders;
    var newIds = new Set(newArr.map(function (x) {
      return x.id;
    }));
    dbSyncDiff("orders", newArr, prev);
  };
  const saveViajes = function (newArr, prevArr) {
    setViajes(newArr);
    localBackup("viajes", newArr);
    if (!isConnected) return;
    flash();
    var prev = prevArr || viajes;
    var newIds = new Set(newArr.map(function (x) {
      return x.id;
    }));
    dbSyncDiff("viajes", newArr, prev);
  };
  const saveFinanzas = function (data) {
    var prevFin = finanzas;
    registrarCambios(cambiosDeFinanzas(prevFin, data));
    setFinanzas(data);
    try {
      localStorage.setItem("gadigital_bk_finanzas", JSON.stringify(data));
    } catch (e) {}
    if (isConnected) {
      dbSaveFinanzasMerge(prevFin, data);
      flash();
    }
  };
  const saveCatalogo = function (newArr, prevArr) {
    setCatalogo(newArr);
    localBackup("catalogo", newArr);
    if (!isConnected) return;
    flash();
    var prev = prevArr || catalogo;
    var newIds = new Set(newArr.map(function (x) {
      return x.id;
    }));
    dbSyncDiff("catalogo", newArr, prev);
  };
  const notify = (msg, type = "ok") => setToast({
    msg,
    type
  });
  if (!fbReady) return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      background: "#0a0c14",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "column",
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 40
    }
  }, "✨"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 16,
      fontWeight: 700,
      color: "#e2e8f0"
    }
  }, "GaDigital"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 13,
      color: "#64748b"
    }
  }, "Conectando..."));
  const nombreDe = id => (clients.find(c => c.id === id) || {}).name || "";
  const addClient = ({
    name,
    phone,
    note
  }) => {
    var prev = clients;
    saveClients([...prev, {
      id: uid(),
      name,
      phone,
      note,
      createdAt: today()
    }], prev);
    registrarCambios([{
      tipo: "alta",
      cliente: name,
      detalle: ["Creó la clienta"]
    }]);
    setShowNewClient(false);
    notify("✓ Clienta creada");
  };
  const editClient = ({
    name,
    phone,
    note
  }) => {
    var prev = clients;
    saveClients(prev.map(c => c.id === selectedClient.id ? {
      ...c,
      name,
      phone,
      note
    } : c), prev);
    registrarCambios([{
      tipo: "edicion",
      cliente: name,
      detalle: ["Editó los datos de la clienta" + (name !== selectedClient.name ? " (antes: " + selectedClient.name + ")" : "")]
    }]);
    setSelectedClient(p => ({
      ...p,
      name,
      phone,
      note
    }));
    setShowEditClient(false);
    notify("✓ Datos actualizados");
  };
  const deleteClient = id => {
    var pc = clients,
      po = orders;
    registrarCambios([{
      tipo: "cancelacion",
      cliente: nombreDe(id),
      detalle: ["Eliminó la clienta y sus " + po.filter(o => o.clientId === id).length + " pedido(s)"]
    }]);
    saveClients(pc.filter(c => c.id !== id), pc);
    saveOrders(po.filter(o => o.clientId !== id), po);
    if (selectedClient?.id === id) setSelectedClient(null);
    notify("Clienta eliminada", "err");
  };
  const addOrder = (items, nota = "") => {
    const tp = items.reduce((a, i) => a + i.price, 0),
      tr = items.reduce((a, i) => a + i.reserva, 0);
    items = items.map(i => ({
      ...i,
      fechaVenta: today()
    }));
    var prev = orders;
    saveOrders([...prev, {
      id: uid(),
      clientId: selectedClient.id,
      date: today(),
      status: "pendiente",
      nota,
      items,
      totalPrice: tp,
      totalReserva: tr,
      totalSaldo: tp - tr
    }], prev);
    registrarCambios(cambiosDePedido({
      items: []
    }, {
      items
    }, selectedClient.name, viajes));
    var movNuevos = [];
    items.forEach(function (item) {
      if (item.cuentaReservaId) {
        var moneda = item.reservaUSD != null ? "USD" : "ARS";
        var monto = moneda === "USD" ? item.reservaUSD || 0 : item.reserva || 0;
        if (monto > 0) {
          var d = new Date();
          movNuevos.push({
            id: uid(),
            cobros: [{
              itemId: item.id,
              parte: "reserva",
              cubre: monto,
              moneda: moneda
            }],
            cuentaId: item.cuentaReservaId,
            tipo: "entrada",
            monto: monto,
            moneda: moneda,
            desc: "Reserva " + (selectedClient ? selectedClient.name : "") + " — " + item.desc.substring(0, 30),
            fecha: today(),
            mes: d.getMonth() + 1 + "/" + d.getFullYear()
          });
        }
      }
    });
    if (movNuevos.length > 0) saveFinanzas({
      ...finanzas,
      movimientos: [...(finanzas.movimientos || []), ...movNuevos]
    });
    setShowNewOrder(false);
    notify("✓ Pedido guardado");
  };
  // Al desmarcar un pago se quita también su ingreso, para no contarlo dos veces
  const soltarPagos = (antes, despues) => {
    var A = {};
    (antes.items || []).forEach(i => {
      A[i.id] = i;
    });
    var movs = toArr(finanzas.movimientos),
      cambio = false;
    (despues.items || []).forEach(n => {
      if (!A[n.id] || !A[n.id].pagado || n.pagado) return;
      var c = cobros.find(x => x.key === n.id + "|saldo");
      if (c && c.links.length) {
        movs = quitarCobro(movs, c);
        cambio = true;
      }
    });
    if (cambio) saveFinanzas({
      ...finanzas,
      movimientos: movs
    });
  };
  const marcarPago = (orderId, itemId, pagado, fecha) => {
    var o = orders.find(x => x.id === orderId);
    if (!o) return;
    var items = o.items.map(i => i.id === itemId ? {
      ...i,
      pagado: pagado,
      fechaPago: pagado ? fecha || today() : null
    } : i);
    updateOrder(orderId, {
      items: items,
      totalSaldo: items.reduce((a, i) => a + (i.pagado ? 0 : (i.price || 0) - (i.reserva || 0)), 0)
    });
  };
  const pedirPago = (orderId, itemId) => {
    var o = orders.find(x => x.id === orderId),
      item = o && o.items.find(i => i.id === itemId);
    if (!item) return;
    if (item.pagado) {
      var c = cobros.find(x => x.key === itemId + "|saldo");
      if (c && c.links.length && !window.confirm("Al desmarcar el pago también se quita su ingreso de la cuenta. ¿Continuar?")) return;
      marcarPago(orderId, itemId, false);
      return;
    }
    var monto = saldoDeItem(item),
      moneda = item.priceUSD != null ? "USD" : "ARS";
    if (monto <= margenPlata(moneda) || !toArr(finanzas.cuentas).length) {
      marcarPago(orderId, itemId, true);
      return;
    }
    setAsociando({
      pago: true,
      cobros: [{
        key: itemId + "|saldo",
        itemId,
        orderId,
        clienteId: o.clientId,
        cliente: nombreDe(o.clientId),
        producto: item.desc || "",
        parte: "saldo",
        moneda,
        monto,
        falta: monto,
        links: []
      }]
    });
  };
  const asociarCobros = (lista, res) => {
    var movs = toArr(finanzas.movimientos),
      nuevos = [];
    if (res.tipo === "existente") {
      var resto = res.libre,
        links = [];
      lista.forEach(c => {
        var x = Math.min(resto, c.falta);
        if (x > margenPlata(c.moneda)) {
          links.push({
            itemId: c.itemId,
            parte: c.parte,
            cubre: x,
            moneda: c.moneda,
            externo: true
          });
          resto -= x;
        }
      });
      movs = movs.map(m => m.id === res.movId ? {
        ...m,
        cobros: [...toArr(m.cobros), ...links]
      } : m);
    } else {
      // Un ingreso por clienta, como la transferencia que hizo
      var grupos = {},
        uno = lista.length === 1;
      lista.forEach(c => {
        (grupos[c.clienteId] = grupos[c.clienteId] || []).push(c);
      });
      Object.values(grupos).forEach(g => {
        var cs = g.map(c => ({
          itemId: c.itemId,
          parte: c.parte,
          cubre: uno ? res.cubre : c.falta,
          moneda: c.moneda
        }));
        var suma = cs.reduce((a, c) => a + c.cubre, 0);
        nuevos.push({
          id: uid(),
          cuentaId: res.cuentaId,
          tipo: "entrada",
          moneda: res.moneda,
          monto: res.monto * suma / res.cubre,
          fecha: res.fecha,
          mes: mesDeFecha(res.fecha),
          cobros: cs,
          desc: g.length === 1 ? (g[0].parte === "reserva" ? "Reserva " : "Pago ") + g[0].cliente + " — " + g[0].producto.substring(0, 30) : "Cobro " + g[0].cliente + " (" + g.length + " cobros)"
        });
      });
    }
    saveFinanzas({
      ...finanzas,
      movimientos: [...movs, ...nuevos]
    });
  };
  const desdeCobros = (toArr(finanzas.parametros).find(p => p.id === "control") || {}).desde || null;
  const cobrosSinCuenta = cobros.filter(c => Math.abs(c.falta) > margenPlata(c.moneda) && (!parseFechaAR(desdeCobros) || !parseFechaAR(c.fecha) || parseFechaAR(c.fecha) >= parseFechaAR(desdeCobros))).length;
  const updateOrder = (id, patch) => {
    // Caso especial: registrar pago en cuenta corriente del cliente
    if (id.startsWith("__client_pago__")) {
      var clientId = patch.clientId;
      var nuevoPago = patch.pago;
      var pagosActuales = patch.pagosActuales || [];
      var newPagos = [...pagosActuales, nuevoPago];
      var prev = clients;
      saveClients(prev.map(c => c.id === clientId ? {
        ...c,
        pagos: newPagos
      } : c), prev);
      registrarCambios([{
        tipo: "pago",
        cliente: nombreDe(clientId),
        detalle: ["Registró un pago de " + (nuevoPago.moneda === "ARS" ? ars(nuevoPago.monto) : "U$D " + nuevoPago.monto)]
      }]);
      return;
    }
    var prev = orders;
    var antes = prev.find(o => o.id === id);
    if (antes) {
      patch = completarItems(antes, patch);
      var despues = {
        ...antes,
        ...patch
      };
      soltarPagos(antes, despues);
      if (JSON.stringify(despues) !== JSON.stringify(antes)) {
        registrarCambios(cambiosDePedido(antes, despues, nombreDe(antes.clientId), viajes));
        undoStack.current.push({
          id: id,
          antes: antes
        });
        if (undoStack.current.length > 50) undoStack.current.shift();
        redoStack.current = [];
        setHistTick(function (n) {
          return n + 1;
        });
      }
    }
    saveOrders(prev.map(o => o.id === id ? {
      ...o,
      ...patch
    } : o), prev);
  };
  const deshacer = () => {
    var h = undoStack.current.pop();
    if (!h) {
      return;
    }
    var prev = orders;
    var actual = prev.find(o => o.id === h.id);
    if (!actual) {
      notify("No se puede deshacer: ese pedido ya no existe", "err");
      setHistTick(function (n) {
        return n + 1;
      });
      return;
    }
    redoStack.current.push({
      id: h.id,
      antes: actual
    });
    soltarPagos(actual, h.antes);
    registrarCambios(cambiosDePedido(actual, h.antes, nombreDe(actual.clientId), viajes).map(c => ({
      ...c,
      deshecho: "Deshizo"
    })));
    saveOrders(prev.map(o => o.id === h.id ? h.antes : o), prev);
    setHistTick(function (n) {
      return n + 1;
    });
    notify("↶ Cambio deshecho");
  };
  const rehacer = () => {
    var h = redoStack.current.pop();
    if (!h) {
      return;
    }
    var prev = orders;
    var actual = prev.find(o => o.id === h.id);
    if (!actual) {
      notify("No se puede rehacer: ese pedido ya no existe", "err");
      setHistTick(function (n) {
        return n + 1;
      });
      return;
    }
    undoStack.current.push({
      id: h.id,
      antes: actual
    });
    soltarPagos(actual, h.antes);
    registrarCambios(cambiosDePedido(actual, h.antes, nombreDe(actual.clientId), viajes).map(c => ({
      ...c,
      deshecho: "Rehízo"
    })));
    saveOrders(prev.map(o => o.id === h.id ? h.antes : o), prev);
    setHistTick(function (n) {
      return n + 1;
    });
    notify("↷ Cambio rehecho");
  };
  histRef.current = {
    deshacer: deshacer,
    rehacer: rehacer
  };
  const deleteOrder = id => {
    var prev = orders;
    var ped = prev.find(o => o.id === id);
    if (ped) registrarCambios([{
      tipo: "cancelacion",
      cliente: nombreDe(ped.clientId),
      detalle: ["Eliminó el pedido del " + ped.date + ": " + (ped.items || []).map(i => i.desc).join(", ")]
    }]);
    saveOrders(prev.filter(o => o.id !== id), prev);
    notify("Pedido eliminado", "err");
  };

  // Viajes CRUD
  const addViaje = v => {
    var prev = viajes;
    saveViajes([...prev, {
      id: uid(),
      ...v,
      createdAt: today()
    }], prev);
    registrarCambios([{
      tipo: "otros",
      detalle: ["Creó el viaje " + v.name + " (llegada " + v.fecha + ")"]
    }]);
    notify("✓ Viaje creado");
  };
  const updateViaje = (id, patch) => {
    var prev = viajes;
    saveViajes(prev.map(v => v.id === id ? {
      ...v,
      ...patch
    } : v), prev);
  };
  const deleteViaje = id => {
    var prev = viajes;
    registrarCambios([{
      tipo: "cancelacion",
      detalle: ["Eliminó el viaje " + ((prev.find(v => v.id === id) || {}).name || "")]
    }]);
    saveViajes(prev.filter(v => v.id !== id), prev);
    notify("Viaje eliminado", "err");
  };

  // Catálogo CRUD
  const addCatalogItem = item => {
    var prev = catalogo;
    saveCatalogo([...prev, {
      id: uid(),
      ...item
    }], prev);
    notify("✓ Producto agregado al catálogo");
  };
  const updateCatalogItem = (id, patch) => {
    var prev = catalogo;
    saveCatalogo(prev.map(p => p.id === id ? {
      ...p,
      ...patch
    } : p), prev);
  };
  const deleteCatalogItem = id => {
    var prev = catalogo;
    saveCatalogo(prev.filter(p => p.id !== id), prev);
    notify("Producto eliminado", "err");
  };
  useEffect(() => {
    if (selectedClient) {
      const r = clients.find(c => c.id === selectedClient.id);
      if (r) setSelectedClient(r);
    }
  }, [clients]);
  const aplicarUpdate = function () {
    if (!window.gdUpdate || updBusy) return;
    if (!window.confirm("La app se va a reiniciar para instalar la versión nueva.\n\nAsegurate de no tener ningún formulario a medias. ¿Continuar?")) return;
    setUpdBusy(true);
    notify("⬇️ Descargando la actualización... la app se reinicia sola");
    window.gdUpdate.apply().then(function (x) {
      if (!x || !x.ok) {
        setUpdBusy(false);
        notify("No se pudo actualizar: " + (x && x.error || "error desconocido"), "err");
      }
    }).catch(function (e) {
      setUpdBusy(false);
      notify("No se pudo actualizar", "err");
    });
  };
  const buscarUpdate = function () {
    if (!window.gdUpdate) return;
    notify("Buscando actualizaciones...");
    window.gdUpdate.check().then(function (r) {
      if (!r || !r.ok) {
        notify("No se pudo buscar actualizaciones (revisá la conexión)", "err");
        return;
      }
      if (r.build > APP_BUILD && r.build !== r.bad) {
        setUpdInfo(r);
        aplicarUpdate();
      } else {
        setUpdInfo(null);
        notify("✓ Ya tenés la última versión (v" + APP_BUILD + ")");
      }
    }).catch(function () {
      notify("No se pudo buscar actualizaciones", "err");
    });
  };
  const nuevosAjenos = historial.filter(h => h.pc !== ID_PC && h.ts > vistoHasta).length;
  const navTo = view => {
    if (showCambios && view !== "cambios") {
      var visto = Math.max(vistoHasta, historial.length ? historial[0].ts : 0);
      setVistoHasta(visto);
      try {
        localStorage.setItem("gadigital_cambios_visto", String(visto));
      } catch (e) {}
    }
    setShowCambios(view === "cambios");
    setShowCobros(view === "cobros");
    setShowPlanilla(view === "planilla");
    setShowViajes(view === "viajes");
    setShowCatalogo(view === "catalogo");
    setShowNumeros(view === "numeros");
    setShowCuentas(view === "finanzas");
    setShowOpciones(view === "opciones");
    setSelectedClient(null);
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      minHeight: "100vh",
      background: "#0a0c14",
      color: "#e2e8f0"
    }
  }, /*#__PURE__*/React.createElement("header", {
    style: {
      background: "#1a1d2e",
      borderBottom: "1px solid #2a2d3e",
      padding: "16px 24px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      position: "sticky",
      top: 0,
      zIndex: 100,
      backdropFilter: "blur(12px)"
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      cursor: selectedClient || showPlanilla || showViajes ? "pointer" : "default"
    },
    onClick: () => navTo("clientes")
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 10,
      background: "linear-gradient(135deg,#a855f7,#7c3aed)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 18
    }
  }, "✨"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 16,
      fontWeight: 800,
      color: "#e2e8f0",
      lineHeight: 1
    }
  }, "GaDigital"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 10,
      color: "#94a3b8",
      letterSpacing: 1,
      textTransform: "uppercase"
    }
  }, "Panel de gestión"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
      justifyContent: "flex-end"
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo("clientes"),
    style: {
      background: "rgba(167,139,250,0.12)",
      border: "1px solid rgba(167,139,250,0.3)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: "#c4b5fd",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "👥 Ver clientas"), !selectedClient && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo(showPlanilla ? "clientes" : "planilla"),
    style: {
      background: showPlanilla ? "rgba(167,139,250,0.2)" : "rgba(255,255,255,0.05)",
      border: showPlanilla ? "1px solid rgba(167,139,250,0.4)" : "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: showPlanilla ? "#a78bfa" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "📊 ", showPlanilla ? "Ver clientas" : "Ver planilla"), /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo(showViajes ? "clientes" : "viajes"),
    style: {
      background: showViajes ? "rgba(251,191,36,0.2)" : "rgba(255,255,255,0.05)",
      border: showViajes ? "1px solid rgba(251,191,36,0.4)" : "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: showViajes ? "#fbbf24" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "✈️ ", showViajes ? "Ver clientas" : "Viajes"), /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo(showCuentas ? "clientes" : "finanzas"),
    style: {
      background: showCuentas ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.05)",
      border: showCuentas ? "1px solid rgba(34,197,94,0.4)" : "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: showCuentas ? "#4ade80" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "📅 ", showCuentas ? "Ver clientas" : "Cierres mensuales"), /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo(showCobros ? "clientes" : "cobros"),
    style: {
      background: showCobros ? "rgba(251,191,36,0.18)" : "rgba(255,255,255,0.05)",
      border: showCobros ? "1px solid rgba(251,191,36,0.4)" : "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: showCobros ? "#fbbf24" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "💵 ", showCobros ? "Ver clientas" : "Cobros", !showCobros && cobrosSinCuenta > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "#fbbf24",
      color: "#1c1917",
      borderRadius: 20,
      padding: "1px 7px",
      fontSize: 10
    }
  }, cobrosSinCuenta)), /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo(showCatalogo ? "clientes" : "catalogo"),
    style: {
      background: showCatalogo ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.05)",
      border: showCatalogo ? "1px solid rgba(99,102,241,0.4)" : "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: showCatalogo ? "#818cf8" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "📦 ", showCatalogo ? "Ver clientas" : "Lista envíos"), /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo(showCambios ? "clientes" : "cambios"),
    style: {
      background: showCambios ? "rgba(99,102,241,0.2)" : "rgba(255,255,255,0.05)",
      border: showCambios || nuevosAjenos ? "1px solid rgba(99,102,241,0.5)" : "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: showCambios || nuevosAjenos ? "#a5b4fc" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "🕘 ", showCambios ? "Ver clientas" : "Cambios", !showCambios && nuevosAjenos > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      background: "#6366f1",
      color: "#fff",
      borderRadius: 20,
      padding: "1px 7px",
      fontSize: 10
    }
  }, nuevosAjenos)), /*#__PURE__*/React.createElement("button", {
    onClick: () => navTo(showOpciones ? "clientes" : "opciones"),
    style: {
      background: showOpciones ? "rgba(148,163,184,0.2)" : "rgba(255,255,255,0.05)",
      border: showOpciones ? "1px solid rgba(148,163,184,0.4)" : "1px solid rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: showOpciones ? "#e2e8f0" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600,
      display: "flex",
      alignItems: "center",
      gap: 5
    }
  }, "⚙️ ", showOpciones ? "Ver clientas" : "Opciones")), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      color: "#4ade80",
      display: "flex",
      alignItems: "center",
      gap: 5,
      padding: "6px 11px",
      background: "rgba(34,197,94,0.08)",
      border: "1px solid rgba(34,197,94,0.2)",
      borderRadius: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 6,
      height: 6,
      borderRadius: "50%",
      background: syncing ? "#f59e0b" : "#4ade80"
    }
  }), syncing ? "Guardando..." : "GaDigital ✓"), window.gdUpdate && /*#__PURE__*/React.createElement("button", {
    onClick: buscarUpdate,
    title: "Versión " + APP_BUILD + " — tocá para buscar actualizaciones",
    style: {
      background: updInfo ? "rgba(251,191,36,0.15)" : "rgba(255,255,255,0.05)",
      border: updInfo ? "1px solid rgba(251,191,36,0.5)" : "1px solid rgba(255,255,255,0.1)",
      borderRadius: 8,
      padding: "6px 10px",
      cursor: "pointer",
      color: updInfo ? "#fbbf24" : "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700
    }
  }, "🔄 v", APP_BUILD, updInfo ? " → v" + updInfo.build : ""), /*#__PURE__*/React.createElement("button", {
    onClick: deshacer,
    disabled: undoStack.current.length === 0,
    title: "Deshacer (Ctrl+Z) — " + undoStack.current.length + " cambio(s)",
    style: {
      background: "rgba(255,255,255,0.05)",
      border: "1px solid rgba(255,255,255,0.1)",
      borderRadius: 8,
      padding: "6px 10px",
      cursor: undoStack.current.length ? "pointer" : "default",
      opacity: undoStack.current.length ? 1 : 0.35,
      color: "#e2e8f0",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700
    }
  }, "↶ Deshacer"), /*#__PURE__*/React.createElement("button", {
    onClick: rehacer,
    disabled: redoStack.current.length === 0,
    title: "Rehacer (Ctrl+Y) — " + redoStack.current.length + " cambio(s)",
    style: {
      background: "rgba(255,255,255,0.05)",
      border: "1px solid rgba(255,255,255,0.1)",
      borderRadius: 8,
      padding: "6px 10px",
      cursor: redoStack.current.length ? "pointer" : "default",
      opacity: redoStack.current.length ? 1 : 0.35,
      color: "#e2e8f0",
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      fontWeight: 700
    }
  }, "↷ Rehacer"), /*#__PURE__*/React.createElement("button", {
    onClick: exportBackup,
    title: "Backup: " + (localStorage.getItem("gadigital_bk_ts") || "nunca"),
    style: {
      background: "rgba(99,102,241,0.08)",
      border: "1px solid rgba(99,102,241,0.25)",
      borderRadius: 8,
      padding: "6px 10px",
      cursor: "pointer",
      color: "#6366f1",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 600
    }
  }, "Backup"), isConnected && /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      clearAuthed();
      setScreen("login");
    },
    style: {
      background: "#1e2235",
      border: "1px solid #2a2d3e",
      borderRadius: 8,
      padding: "6px 10px",
      cursor: "pointer",
      color: "#94a3b8",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11
    }
  }, "🔒 Salir"), selectedClient && /*#__PURE__*/React.createElement("button", {
    onClick: () => setShowEditClient(true),
    style: {
      background: "#1e2235",
      border: "1px solid #2a2d3e",
      borderRadius: 8,
      padding: "6px 12px",
      cursor: "pointer",
      color: "#94a3b8",
      display: "flex",
      alignItems: "center",
      gap: 5,
      fontFamily: "'Sora',sans-serif",
      fontSize: 12
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "edit",
    size: 13
  }), "Editar clienta"))), updInfo && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "rgba(96,165,250,0.1)",
      borderBottom: "1px solid rgba(96,165,250,0.3)",
      padding: "8px 32px",
      display: "flex",
      alignItems: "center",
      gap: 12,
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#60a5fa"
    }
  }, /*#__PURE__*/React.createElement("span", null, "🔄 Hay una versión nueva de GaDigital (v", updInfo.build, ")", updInfo.notes ? " — " + updInfo.notes : ""), /*#__PURE__*/React.createElement("button", {
    onClick: aplicarUpdate,
    disabled: updBusy,
    style: {
      padding: "4px 12px",
      borderRadius: 8,
      border: "1px solid rgba(96,165,250,0.5)",
      background: "rgba(96,165,250,0.15)",
      color: "#60a5fa",
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700
    }
  }, updBusy ? "Descargando..." : "Actualizar ahora")), configPendiente && /*#__PURE__*/React.createElement("div", {
    style: {
      background: "rgba(251,191,36,0.1)",
      borderBottom: "1px solid rgba(251,191,36,0.3)",
      padding: "8px 32px",
      display: "flex",
      alignItems: "center",
      gap: 12,
      fontFamily: "'Sora',sans-serif",
      fontSize: 12,
      color: "#fbbf24"
    }
  }, /*#__PURE__*/React.createElement("span", null, "💱 Se actualizó el tipo de cambio o el valor del kg (U$D 1 = $", configPendiente.ARS_TO_USD, " · kg = U$D ", configPendiente.USD_POR_KG, "). Recargá para aplicarlo."), /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      try {
        localStorage.setItem("gadigital_config", JSON.stringify(configPendiente));
      } catch (e) {}
      window.location.reload();
    },
    style: {
      padding: "4px 12px",
      borderRadius: 8,
      border: "1px solid rgba(251,191,36,0.5)",
      background: "rgba(251,191,36,0.15)",
      color: "#fbbf24",
      cursor: "pointer",
      fontFamily: "'Sora',sans-serif",
      fontSize: 11,
      fontWeight: 700
    }
  }, "Recargar ahora")), /*#__PURE__*/React.createElement("main", {
    style: {
      maxWidth: showPlanilla ? "100%" : showViajes ? "100%" : showCatalogo ? "100%" : "100%",
      margin: "0 auto",
      padding: showPlanilla || showViajes || showCatalogo ? "20px 32px" : "20px 32px"
    }
  }, showOpciones ? /*#__PURE__*/React.createElement(OpcionesView, null) : showCobros ? /*#__PURE__*/React.createElement(CobrosView, {
    cobros: cobros,
    finanzas: finanzas,
    desde: desdeCobros,
    onDesde: f => {
      var ps = toArr(finanzas.parametros).filter(p => p.id !== "control");
      saveFinanzas({
        ...finanzas,
        parametros: [...ps, {
          id: "control",
          desde: f
        }]
      });
    },
    onAsociar: l => setAsociando({
      cobros: l,
      pago: false
    }),
    onQuitarCobro: c => saveFinanzas({
      ...finanzas,
      movimientos: quitarCobro(toArr(finanzas.movimientos), c)
    }),
    onMovimientos: m => saveFinanzas({
      ...finanzas,
      movimientos: m
    })
  }) : showCambios ? /*#__PURE__*/React.createElement(CambiosView, {
    historial: historial,
    error: historialError,
    vistoHasta: vistoHasta,
    onCambiarNombre: () => setPedirNombre(true)
  }) : showPlanilla ? /*#__PURE__*/React.createElement(PlanillaView, {
    clients: clients,
    orders: orders,
    onUpdateOrder: updateOrder,
    finanzas: finanzas
  }) : showViajes ? /*#__PURE__*/React.createElement(ViajesView, {
    clients: clients,
    orders: orders,
    viajes: viajes,
    onAddViaje: addViaje,
    onUpdateViaje: updateViaje,
    onDeleteViaje: deleteViaje,
    onUpdateOrder: updateOrder,
    finanzas: finanzas,
    onSaveFinanzas: saveFinanzas,
    onIrCierres: () => navTo("finanzas"),
    onPago: pedirPago
  }) : showCuentas ? /*#__PURE__*/React.createElement(CierresView, {
    finanzas: finanzas,
    onSave: saveFinanzas,
    clients: clients,
    orders: orders,
    viajes: viajes,
    onUpdateOrder: updateOrder
  }) : showCatalogo ? /*#__PURE__*/React.createElement(ListaEnviosView, {
    clients: clients,
    orders: orders,
    onUpdateOrder: updateOrder,
    onPago: pedirPago
  }) : !selectedClient ? /*#__PURE__*/React.createElement(ClientsList, {
    clients: clients,
    orders: orders,
    onSelect: setSelectedClient,
    onNewClient: () => setShowNewClient(true),
    onDeleteClient: deleteClient
  }) : /*#__PURE__*/React.createElement(ClientDetail, {
    client: selectedClient,
    orders: orders,
    notify: notify,
    onPago: pedirPago,
    catalogo: catalogo,
    onBack: () => setSelectedClient(null),
    onAddOrder: () => setShowNewOrder(true),
    onUpdateOrder: updateOrder,
    onDeleteOrder: deleteOrder,
    onPrint: () => setShowRemito(true)
  })), asociando && /*#__PURE__*/React.createElement(AsociarModal, {
    key: asociando.cobros.map(c => c.key).join(),
    cobros: asociando.cobros,
    cobrosTodos: cobros,
    finanzas: finanzas,
    pago: asociando.pago,
    onClose: () => setAsociando(null),
    onDespues: f => {
      var c = asociando.cobros[0];
      marcarPago(c.orderId, c.itemId, true, f);
      setAsociando(null);
      notify("✓ Pagado. Quedó en Cobros → Sin cuenta");
    },
    onConfirm: res => {
      var c = asociando.cobros[0];
      if (asociando.pago) marcarPago(c.orderId, c.itemId, true, res.fecha);
      asociarCobros(asociando.cobros, res);
      setAsociando(null);
      notify("✓ Cobro asociado");
    }
  }), pedirNombre && /*#__PURE__*/React.createElement(NombreModal, {
    onSave: n => {
      setUsuarioPC(n);
      setPedirNombre(false);
    },
    onClose: () => setPedirNombre(false)
  }), showNewClient && /*#__PURE__*/React.createElement(NewClientModal, {
    onSave: addClient,
    onClose: () => setShowNewClient(false)
  }), showEditClient && selectedClient && /*#__PURE__*/React.createElement(NewClientModal, {
    existing: selectedClient,
    onSave: editClient,
    onClose: () => setShowEditClient(false)
  }), showNewOrder && selectedClient && /*#__PURE__*/React.createElement(NewOrderModal, {
    clientName: selectedClient.name,
    onSave: addOrder,
    onClose: () => setShowNewOrder(false),
    catalogo: catalogo,
    finanzas: finanzas
  }), showRemito && selectedClient && /*#__PURE__*/React.createElement(RemitoModal, {
    client: selectedClient,
    orders: orders,
    onClose: () => setShowRemito(false)
  }), toast && /*#__PURE__*/React.createElement(Toast, {
    msg: toast.msg,
    type: toast.type,
    onClose: () => setToast(null)
  }));
}
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(/*#__PURE__*/React.createElement(App, null));
