import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  LockKeyhole,
  Eye,
  EyeOff,
  Mail,
  UserRound,
  ShieldCheck,
} from "lucide-react";
import { config, users, errorText, pb } from "./api";
import { UsernameField } from "./Username";
const titles = {
  resend: "Reenviar verificación",
  login: "Iniciar sesión",
  register: "Crear cuenta",
  recover: "Recuperar contraseña",
  reset: "Cambiar contraseña",
  verify: "Verificar correo",
};
function Family() {
  return (
    <div className="sample" aria-hidden="true">
      <svg
        viewBox="0 0 440 224"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M170 44H270M220 44V101Q220 114 207 114H113Q100 114 100 127V160M220 101Q220 114 233 114H327Q340 114 340 127V160" />
        <circle cx="220" cy="44" r="5" fill="currentColor" />
      </svg>
      {["Carmen", "Miguel", "Lucía", "Daniel"].map((n, i) => (
        <div className={"sampleCard c" + i} key={n}>
          <svg viewBox="0 0 64 64" width="46">
            <circle
              cx="32"
              cy="32"
              r="32"
              fill={["#ddc6ae", "#b5caba", "#b6c8dd", "#e5c4aa"][i]}
            />
            <clipPath id={"p" + i}>
              <circle cx="32" cy="32" r="32" />
            </clipPath>
            <g clipPath={"url(#p" + i + ")"}>
              {i % 2 === 0 && (
                <path
                  d="M11 53Q5 6 32 7Q58 6 53 53"
                  fill={i ? "#42291f" : "#fcf3df"}
                />
              )}
              <path
                d="M5 68Q8 47 32 47T59 68"
                fill={["#984934", "#304644", "#287466", "#384768"][i]}
              />
              <path d="M26 40v10q6 8 12 0V40" fill="#d58b64" />
              <rect
                x="17"
                y="12"
                width="30"
                height="33"
                rx="15"
                fill="#f3b988"
              />
              <path
                d={
                  i % 2
                    ? "M16 28Q10 4 34 7T48 32L43 19Q28 24 20 20Z"
                    : "M15 31Q10 8 32 8T49 33Q35 23 31 16Q27 24 15 31"
                }
                fill={["#fcf3df", "#69706c", "#42291f", "#533022"][i]}
              />
              <path
                d="M25 29v1m14-1v1m-11 6q4 4 8 0"
                stroke="#573025"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
              {i === 1 && (
                <path
                  d="M18 28h28M21 27v4a5 5 0 0 0 10 0v-4m3 0v4a5 5 0 0 0 10 0v-4"
                  stroke="#343432"
                  fill="none"
                />
              )}
            </g>
          </svg>
          <span>
            {n}
            <small>{["Madre", "Padre", "Yo", "Hermano"][i]}</small>
          </span>
        </div>
      ))}
    </div>
  );
}
export function Login() {
  const [action, token] = location.hash.slice(1).split("/");
  const [mode, setMode] = useState<keyof typeof titles>(
    action === "verificar"
      ? "verify"
      : action === "cambiar"
        ? "reset"
        : "login",
  );
  const [cfg, setCfg] = useState<Awaited<typeof config>>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [username, setUsername] = useState("");
  const [identity, setIdentity] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  useEffect(() => {
    config.then(setCfg).catch((e) => setMessage(errorText(e)));
  }, []);
  function change(next: keyof typeof titles, msg = "") {
    history.replaceState(null, "", location.pathname);
    if (mode === "login")
      setEmail(identity.includes("@") ? identity.trim() : "");
    if (next === "login" && email) setIdentity(email.trim());
    setMode(next);
    setPassword("");
    setMessage(msg);
    setShow(false);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      switch (mode) {
        case "login":
          const login = identity.trim();
          await users.authWithPassword(
            login.includes("@") ? login : login.toLowerCase(),
            password,
          );
          break;
        case "resend":
          await users.requestVerification(email.trim());
          change(
            "login",
            "Si la cuenta necesita verificación, recibirás un enlace por correo.",
          );
          break;
        case "register":
          await users.create({
            email: email.trim(),
            username: username.trim().toLowerCase(),
            password,
            passwordConfirm: password,
          });
          if (cfg?.verify) {
            await users.requestVerification(email.trim());
            change("login", "Revisa tu correo para activar la cuenta.");
          } else await users.authWithPassword(email.trim(), password);
          break;
        case "recover":
          await users.requestPasswordReset(email.trim());
          change(
            "login",
            "Si existe la cuenta, recibirás un enlace por correo.",
          );
          break;
        case "reset":
          await users.confirmPasswordReset(token, password, password);
          pb.authStore.clear();
          change("login", "Contraseña actualizada.");
          break;
        case "verify":
          await users.confirmVerification(token);
          change("login", "Correo verificado.");
          break;
      }
    } catch (err) {
      setMessage(
        mode === "login" && (err as { status: number }).status === 400
          ? "Revisa el usuario o correo y la contraseña. Si recibiste un enlace de verificación, ábrelo antes de entrar."
          : errorText(err),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="welcome">
      <div className="intro">
        <h1>
          Tu historia,
          <br />
          <em>rama a rama.</em>
        </h1>
        <p>
          Construye tu árbol familiar y guarda los recuerdos de cada generación.
        </p>
        <Family />
      </div>
      <form onSubmit={submit} className="login stack">
        <h2>{titles[mode]}</h2>
        {mode === "login" && (
          <label>
            Correo electrónico o nombre de usuario
            <div className="field">
              <UserRound />
              <input
                type="text"
                required
                name="identity"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Tu correo o usuario"
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
              />
            </div>
          </label>
        )}
        {mode !== "login" && mode !== "reset" && mode !== "verify" && (
          <label>
            Correo electrónico
            <div className="field">
              <Mail />
              <input
                autoComplete="email"
                placeholder="tu@correo.com"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </label>
        )}
        {mode === "register" && (
          <UsernameField value={username} onChange={setUsername} optional />
        )}
        {mode !== "resend" && mode !== "recover" && mode !== "verify" && (
          <label>
            {mode === "reset" ? "Nueva contraseña" : "Contraseña"}
            <div className="field">
              <LockKeyhole />
              <input
                required
                type={show ? "text" : "password"}
                placeholder={
                  mode === "login" ? "Tu contraseña" : "Mínimo 10 caracteres"
                }
                minLength={mode === "login" ? 1 : 10}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="icon"
                aria-label="Mostrar u ocultar contraseña"
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
        )}
        {mode === "login" && (
          <button
            type="button"
            className="link forgot"
            onClick={() => change("recover")}
          >
            ¿Has olvidado tu contraseña?
          </button>
        )}
        {message && <div role="status">{message}</div>}
        <button disabled={busy} className="primary">
          {titles[mode]} <ArrowRight />
        </button>
        {mode === "login" && cfg?.google && (
          <button
            type="button"
            onClick={() =>
              users
                .authWithOAuth2({ provider: "google" })
                .catch((err) => setMessage(errorText(err)))
            }
          >
            Continuar con Google
          </button>
        )}
        {mode === "login" ? (
          cfg?.register && (
            <p>
              ¿No tienes cuenta?{" "}
              <button
                type="button"
                className="link"
                onClick={() => change("register")}
              >
                Crear cuenta
              </button>
            </p>
          )
        ) : (
          <button
            type="button"
            className="link"
            onClick={() => change("login")}
          >
            Volver al inicio de sesión
          </button>
        )}
        {mode === "login" && cfg?.verify && (
          <button
            className="link"
            type="button"
            onClick={() => change("resend")}
          >
            Reenviar verificación
          </button>
        )}
        <small>
          <ShieldCheck size={16} /> Solo tú puedes ver tu árbol
        </small>
      </form>
    </main>
  );
}
