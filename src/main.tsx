import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { X, Sun, Moon, LogOut, UserRound, Trash2 } from "lucide-react";
import logo from "./logo.png";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { pb, users, errorText } from "./api";
import { UsernameSettings } from "./Username";
import { Login } from "./Login";
import { keepSession, logout } from "./session";
import { Workspace } from "./Workspace";
function App() {
  const [theme, setTheme] = useState(
    localStorage.getItem("guacamolegh-theme") || "dark",
  );
  const [account, setAccount] = useState(false);
  const [user, setUser] = useState(
    pb.authStore.isValid ? pb.authStore.record : null,
  );
  const [ready, setReady] = useState(!user);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("guacamolegh-theme", theme);
  }, [theme]);
  useEffect(() => {
    const stop = pb.authStore.onChange((_, record) => {
      setUser(record);
      if (!record) setAccount(false);
    });
    const end = keepSession(() => setReady(true));
    return () => {
      end();
      stop();
    };
  }, []);
  const callback = /^#(cambiar|verificar)\//.test(location.hash);
  return (
    <>
      <header>
        <div className="brand">
          <img src={logo} alt="" width={44} height={44} />
          Raíces
        </div>
        <div className="spacer" />
        <button
          className="icon"
          aria-label="Cambiar tema"
          title="Cambiar tema"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? <Sun /> : <Moon />}
        </button>
        {user && ready && !callback && (
          <button
            className="icon"
            aria-label="Menú de usuario"
            title="Menú de usuario"
            popoverTarget="user-menu"
          >
            <UserRound />
          </button>
        )}
      </header>
      {!ready ? (
        <main className="center">Cargando…</main>
      ) : user && !callback ? (
        <Workspace key={user.id} account={() => setAccount(true)} />
      ) : (
        <Login />
      )}
      {user && account && (
        <div className="overlay" onClick={() => setAccount(false)}>
          <section
            className="modal stack"
            role="dialog"
            aria-label="Mi cuenta"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2>Mi cuenta</h2>
              <div className="spacer" />
              <button
                className="icon"
                aria-label="Cerrar panel de cuenta"
                onClick={() => setAccount(false)}
              >
                <X />
              </button>
            </div>
            <p>{user.email}</p>
            <UsernameSettings key={user.id} current={user.username || ""} />
            <button onClick={logout}>
              <LogOut />
              Cerrar sesión
            </button>
            <div className="deleteAccount">
              <button
                className="danger"
                onClick={async () => {
                  if (
                    prompt(
                      "Se borrarán tu cuenta, todo el árbol y sus fotos de forma permanente. Escribe BORRAR para continuar.",
                    ) === "BORRAR"
                  ) {
                    try {
                      await users.delete(user.id);
                      pb.authStore.clear();
                    } catch (e) {
                      alert(errorText(e));
                    }
                  }
                }}
              >
                <Trash2 />
                Borrar mi cuenta
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
