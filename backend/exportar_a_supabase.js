require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

// Escribe un texto seguro para SQL (duplica las comillas simples)
function texto(valor) {
  if (valor === null || valor === undefined) return "null";
  return "'" + String(valor).replace(/'/g, "''") + "'";
}

async function generar() {
  const frag = await pool.query(
    "SELECT id_fragancia, nombre_fragancia, marca_fragancia, clasificacion, tipo_uso, en_oferta, descuento_pct FROM fragancias ORDER BY id_fragancia"
  );
  const env = await pool.query(
    "SELECT id_envases, dimension_envases, precio FROM envases ORDER BY id_envases"
  );

  let sql = "insert into public.envases (id_envases, dimension_envases, precio) values\n";
  sql += env.rows
    .map(function (e) {
      return "(" + e.id_envases + ", " + e.dimension_envases + ", " + e.precio + ")";
    })
    .join(",\n");
  sql += ";\n\n";

  sql += "insert into public.fragancias (id_fragancia, nombre_fragancia, marca_fragancia, clasificacion, tipo_uso, en_oferta, descuento_pct) values\n";
  sql += frag.rows
    .map(function (f) {
      return (
        "(" + f.id_fragancia + ", " + texto(f.nombre_fragancia) + ", " + texto(f.marca_fragancia) + ", " +
        texto(f.clasificacion) + ", " + texto(f.tipo_uso) + ", " +
        (f.en_oferta ? "true" : "false") + ", " + (Number(f.descuento_pct) || 0) + ")"
      );
    })
    .join(",\n");
  sql += ";\n";

  const salida = path.join(__dirname, "..", "supabase_datos.sql");
  fs.writeFileSync(salida, sql);
  console.log("Listo: " + frag.rows.length + " fragancias y " + env.rows.length + " envases en supabase_datos.sql");
  await pool.end();
}

generar().catch(function (error) {
  console.error("Error:", error);
  process.exit(1);
});