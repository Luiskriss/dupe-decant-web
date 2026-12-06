// ============================================================
// respaldar_fotos.js
// Descarga a tu PC todas las fotos que subiste desde el panel
// (las que están en Supabase).
//
// Uso (dentro de la carpeta herramientas):
//   node respaldar_fotos.js "C:\Users\TU_USUARIO\Documents\dupedecant-db\fotos-respaldo"
//
// Lee la dirección y la clave pública de ../carrito.js, así que
// no hay que escribirlas otra vez.
// ============================================================

const fs = require("fs");
const path = require("path");

const destino = process.argv[2];
if (!destino) {
  console.error('Falta la carpeta de destino. Ejemplo:\n  node respaldar_fotos.js "C:\\Users\\luisb\\Documents\\dupedecant-db\\fotos-respaldo"');
  process.exit(1);
}

const configuracion = fs.readFileSync(path.join(__dirname, "..", "carrito.js"), "utf8");
const direccion = (configuracion.match(/const SUPABASE_URL = "([^"]+)"/) || [])[1];
const clave = (configuracion.match(/const SUPABASE_KEY = "([^"]+)"/) || [])[1];

if (!direccion || !clave) {
  console.error("No encontré SUPABASE_URL y SUPABASE_KEY en carrito.js");
  process.exit(1);
}

async function respaldar() {
  fs.mkdirSync(destino, { recursive: true });

  // Lista de todos los archivos del almacenamiento «fotos»
  const lista = await fetch(direccion + "/storage/v1/object/list/fotos", {
    method: "POST",
    headers: { apikey: clave, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: "", limit: 1000, offset: 0, sortBy: { column: "name", order: "asc" } }),
  });
  if (!lista.ok) {
    throw new Error("No pude leer la lista de fotos (código " + lista.status + ")");
  }
  const archivos = (await lista.json()).filter(function (a) {
    return a.id; // las carpetas no tienen id
  });

  let guardadas = 0;
  let fallidas = 0;
  for (const archivo of archivos) {
    const respuesta = await fetch(direccion + "/storage/v1/object/public/fotos/" + encodeURIComponent(archivo.name));
    if (!respuesta.ok) {
      fallidas++;
      console.log("FALLÓ  " + archivo.name + " (código " + respuesta.status + ")");
      continue;
    }
    fs.writeFileSync(path.join(destino, archivo.name), Buffer.from(await respuesta.arrayBuffer()));
    guardadas++;
  }

  console.log("Listo: " + guardadas + " fotos guardadas en " + destino + (fallidas ? " (" + fallidas + " fallaron)" : ""));
}

respaldar().catch(function (error) {
  console.error("Error:", error.message);
  process.exit(1);
});
