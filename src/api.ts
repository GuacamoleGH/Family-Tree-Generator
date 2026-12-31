import PocketBase, { ClientResponseError } from "pocketbase";
export const pb = new PocketBase(location.origin);
pb.autoCancellation(false);
export const users = pb.collection("users");
export const config: Promise<{
  register: boolean;
  verify: boolean;
  google: boolean;
}> = pb.send("/api/raices/config", {});
export function errorText(error: unknown) {
  if (error instanceof ClientResponseError) {
    if (error.status === 429)
      return "Demasiados intentos. Espera un minuto y vuelve a probar.";
    if (!error.status) return "No hay conexión con el servidor.";
    if (error.status === 409)
      return "El árbol ha cambiado en otra sesión. Recarga antes de editar.";
    if (error.response.message?.startsWith("Árbol:"))
      return error.response.message.slice(7);
    return "No se ha podido completar la operación. Comprueba los datos.";
  }
  return error instanceof Error ? error.message : "Algo salió mal.";
}
