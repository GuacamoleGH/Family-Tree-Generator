import { useId, useState } from "react";
import { errorText, pb, users } from "./api";

export function UsernameField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const help = useId();
  return (
    <label>
      Nombre de usuario
      <div className="field">
        <input
          type="text"
          name="username"
          aria-label="Nombre de usuario"
          aria-describedby={help}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={30}
          placeholder="Ej. ana.soto"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <span id={help} className="username-help">
        De 3 a 30 caracteres. Empieza por letra o número. También puedes usar
        puntos, guiones y guiones bajos.
      </span>
    </label>
  );
}

export function UsernameSettings({ current }: { current: string }) {
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const username = value.trim().toLowerCase();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        try {
          await pb.send("/api/raices/username", {
            method: "PUT",
            body: { username },
          });
          const { record } = await users.authRefresh();
          setValue(record.username);
          setMessage(
            "Nombre guardado. Ya puedes iniciar sesión con tu usuario o tu correo.",
          );
        } catch (error) {
          setMessage(errorText(error));
        } finally {
          setBusy(false);
        }
      }}
    >
      <UsernameField
        value={value}
        onChange={(next) => {
          setValue(next);
          setMessage("");
        }}
      />
      {message && <div role="status">{message}</div>}
      <button
        className="primary"
        disabled={busy || !username || username === current}
      >
        {busy ? "Guardando…" : "Guardar nombre de usuario"}
      </button>
    </form>
  );
}
