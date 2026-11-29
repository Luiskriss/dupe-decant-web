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

async function exportar() {
  const fragancias = await pool.query(
    "SELECT id_fragancia, nombre_fragancia, marca_fragancia, clasificacion, tipo_uso, en_oferta, descuento_pct FROM fragancias ORDER BY nombre_fragancia"
  );
  const envases = await pool.query(
    "SELECT id_envases, dimension_envases, precio FROM envases ORDER BY id_envases"
  );

  const salida = path.join(__dirname, "..", "catalogo.json");
  fs.writeFileSync(
    salida,
    JSON.stringify({ fragancias: fragancias.rows, envases: envases.rows }, null, 2)
  );

  console.log("Listo: " + fragancias.rows.length + " fragancias y " + envases.rows.length + " envases en catalogo.json");
  await pool.end();
}

exportar().catch(function (error) {
  console.error("Error al exportar:", error);
  process.exit(1);
});