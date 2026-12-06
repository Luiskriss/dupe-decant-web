// ============================================================
// admin.js - solo para admin.html
// Inicio de sesión del administrador y manejo de ofertas.
// Usa SUPABASE_URL y SUPABASE_KEY que están en carrito.js
// ============================================================

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const panelLogin = document.getElementById("panel-login");
const panelAdmin = document.getElementById("panel-admin");
const subtitulo = document.getElementById("subtitulo");
const botonCerrar = document.getElementById("cerrar-sesion");
const campoCorreo = document.getElementById("correo");
const campoClave = document.getElementById("clave");
const errorLogin = document.getElementById("error-login");
const botonEntrar = document.getElementById("entrar");

const campoBuscar = document.getElementById("admin-buscar");
const soloOfertas = document.getElementById("solo-ofertas");
const campoPorcentaje = document.getElementById("porcentaje");
const botonPoner = document.getElementById("poner-oferta");
const botonQuitar = document.getElementById("quitar-oferta");
const botonQuitarTodas = document.getElementById("quitar-todas");
const resumen = document.getElementById("resumen");
const mensaje = document.getElementById("mensaje");
const listaAdmin = document.getElementById("lista-admin");

let fragancias = [];
const seleccion = new Set();

function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// ---------- Inicio y cierre de sesión ----------

function mostrarLogin() {
  panelAdmin.hidden = true;
  panelLogin.hidden = false;
  botonCerrar.hidden = true;
  subtitulo.textContent = "Entra con tu cuenta de administrador.";
}

async function mostrarPanel() {
  panelLogin.hidden = true;
  panelAdmin.hidden = false;
  botonCerrar.hidden = false;
  subtitulo.textContent = "Aquí manejas tu catálogo.";
  await cargarFragancias();
  await cargarEnvases();
}

async function entrar() {
  errorLogin.hidden = true;
  const correo = campoCorreo.value.trim();
  const clave = campoClave.value;
  if (correo === "" || clave === "") {
    errorLogin.textContent = "Escribe tu correo y tu contraseña.";
    errorLogin.hidden = false;
    return;
  }

  botonEntrar.disabled = true;
  const { error } = await sb.auth.signInWithPassword({ email: correo, password: clave });
  botonEntrar.disabled = false;

  if (error) {
    errorLogin.textContent = "Correo o contraseña incorrectos.";
    errorLogin.hidden = false;
    return;
  }
  campoClave.value = "";
  await mostrarPanel();
}

botonEntrar.addEventListener("click", entrar);
campoClave.addEventListener("keydown", function (evento) {
  if (evento.key === "Enter") entrar();
});

botonCerrar.addEventListener("click", async function () {
  await sb.auth.signOut();
  fragancias = [];
  seleccion.clear();
  mostrarLogin();
});

// ---------- Datos ----------

async function cargarFragancias() {
  const { data, error } = await sb
    .from("fragancias")
    .select("id_fragancia, nombre_fragancia, marca_fragancia, clasificacion, tipo_uso, en_oferta, descuento_pct, foto_url, disponible")
    .order("nombre_fragancia");

  if (error) {
    avisar("No pude cargar las fragancias: " + error.message, true);
    return;
  }
  fragancias = data;
  dibujarLista();
  dibujarListaEditar();
}

function avisar(texto, esError) {
  mensaje.textContent = texto;
  mensaje.classList.toggle("error", Boolean(esError));
  mensaje.hidden = false;
}

// ---------- Lista ----------

function fraganciasVisibles() {
  const busqueda = normalizar(campoBuscar.value.trim());
  return fragancias.filter(function (f) {
    if (soloOfertas.checked && !f.en_oferta) return false;
    if (busqueda === "") return true;
    return normalizar(f.nombre_fragancia + " " + f.marca_fragancia).includes(busqueda);
  });
}

function dibujarLista() {
  const visibles = fraganciasVisibles();
  listaAdmin.innerHTML = "";

  visibles.forEach(function (f) {
    const fila = crear("label", "admin-item");
    fila.classList.toggle("marcada", seleccion.has(f.id_fragancia));

    const caja = document.createElement("input");
    caja.type = "checkbox";
    caja.checked = seleccion.has(f.id_fragancia);
    caja.addEventListener("change", function () {
      if (caja.checked) seleccion.add(f.id_fragancia);
      else seleccion.delete(f.id_fragancia);
      fila.classList.toggle("marcada", caja.checked);
      dibujarResumen();
    });
    fila.appendChild(caja);

    const datos = crear("div", "datos");
    datos.appendChild(crear("div", "nombre", f.nombre_fragancia));
    datos.appendChild(crear("div", "marca", f.marca_fragancia));
    fila.appendChild(datos);

    const estado = crear("span", "admin-estado", f.en_oferta ? "-" + f.descuento_pct + "%" : "Sin oferta");
    estado.classList.toggle("activa", Boolean(f.en_oferta));
    fila.appendChild(estado);

    listaAdmin.appendChild(fila);
  });

  if (visibles.length === 0) {
    listaAdmin.appendChild(crear("p", "mensaje-estado", "No hay fragancias con ese filtro."));
  }
  dibujarResumen();
}

function dibujarResumen() {
  const enOferta = fragancias.filter(function (f) {
    return f.en_oferta;
  }).length;
  resumen.textContent =
    seleccion.size + " seleccionadas · " + enOferta + " en oferta · " + fragancias.length + " en total";
}

campoBuscar.addEventListener("input", dibujarLista);
soloOfertas.addEventListener("change", dibujarLista);

document.getElementById("sel-visibles").addEventListener("click", function () {
  fraganciasVisibles().forEach(function (f) {
    seleccion.add(f.id_fragancia);
  });
  dibujarLista();
});

document.getElementById("sel-ninguna").addEventListener("click", function () {
  seleccion.clear();
  dibujarLista();
});

// ---------- Guardar cambios ----------

function bloquear(si) {
  botonPoner.disabled = si;
  botonQuitar.disabled = si;
  botonQuitarTodas.disabled = si;
}

// Aplica los cambios y confirma que de verdad se guardaron.
// (Si la sesión no sirve, la base de datos puede rechazar el cambio SIN dar error;
//  por eso se cuenta cuántas filas cambiaron.)
async function guardar(consulta, esperadas, textoOk) {
  bloquear(true);
  const { data, error } = await consulta.select("id_fragancia");
  bloquear(false);

  if (error) {
    avisar("No se guardó: " + error.message, true);
    return;
  }
  if (!data || (esperadas !== null && data.length !== esperadas)) {
    avisar("No se guardó nada. Cierra sesión, vuelve a entrar e intenta de nuevo.", true);
    return;
  }
  avisar(textoOk(data.length), false);
  await cargarFragancias();
}

botonPoner.addEventListener("click", function () {
  const pct = Number(campoPorcentaje.value);
  if (!Number.isInteger(pct) || pct < 1 || pct > 90) {
    avisar("El descuento debe ser un número entero entre 1 y 90.", true);
    return;
  }
  const ids = Array.from(seleccion);
  if (ids.length === 0) {
    avisar("Marca al menos una fragancia.", true);
    return;
  }
  guardar(
    sb.from("fragancias").update({ en_oferta: true, descuento_pct: pct }).in("id_fragancia", ids),
    ids.length,
    function (n) {
      return n + " fragancias en oferta al " + pct + "%.";
    }
  );
});

botonQuitar.addEventListener("click", function () {
  const ids = Array.from(seleccion);
  if (ids.length === 0) {
    avisar("Marca al menos una fragancia.", true);
    return;
  }
  guardar(
    sb.from("fragancias").update({ en_oferta: false, descuento_pct: 0 }).in("id_fragancia", ids),
    ids.length,
    function (n) {
      return "Oferta quitada a " + n + " fragancias.";
    }
  );
});

botonQuitarTodas.addEventListener("click", function () {
  const enOferta = fragancias.filter(function (f) {
    return f.en_oferta;
  }).length;
  if (enOferta === 0) {
    avisar("No hay ofertas activas.", false);
    return;
  }
  if (!window.confirm("¿Quitar las " + enOferta + " ofertas activas?")) return;
  guardar(
    sb.from("fragancias").update({ en_oferta: false, descuento_pct: 0 }).eq("en_oferta", true),
    enOferta,
    function (n) {
      return "Se quitaron las " + n + " ofertas.";
    }
  );
});

// ---------- Pestañas: Ofertas / Agregar fragancia ----------

const vistas = {
  ofertas: document.getElementById("vista-ofertas"),
  nueva: document.getElementById("vista-nueva"),
  editar: document.getElementById("vista-editar"),
  precios: document.getElementById("vista-precios"),
};
const pestanasAdmin = document.querySelectorAll("[data-vista]");

pestanasAdmin.forEach(function (pestana) {
  pestana.addEventListener("click", function () {
    const elegida = pestana.dataset.vista;
    Object.keys(vistas).forEach(function (nombre) {
      vistas[nombre].hidden = nombre !== elegida;
    });
    pestanasAdmin.forEach(function (otra) {
      otra.classList.toggle("activa", otra === pestana);
    });
    if (elegida === "editar") cerrarEditor();
  });
});

// ---------- Fotos (se usan al agregar y al editar) ----------

// La foto que se muestra de una fragancia: la subida desde el panel o, si no
// tiene, la que está en la carpeta img/ del sitio.
function fotoDe(f) {
  return f.foto_url ? f.foto_url : "img/" + slugDeNombre(f.nombre_fragancia) + ".jpg";
}

// Reduce la foto, la sube al almacenamiento y devuelve su dirección pública
async function subirFoto(archivo, nombreArchivo) {
  const foto = await reducirImagen(archivo);
  const ruta = nombreArchivo + ".jpg";
  const subida = await sb.storage.from("fotos").upload(ruta, foto, {
    contentType: "image/jpeg",
    upsert: true,
  });
  if (subida.error) {
    throw new Error("No se pudo subir la foto: " + subida.error.message);
  }
  // el ?v= evita que el navegador muestre una foto vieja con el mismo nombre
  return sb.storage.from("fotos").getPublicUrl(ruta).data.publicUrl + "?v=" + Date.now();
}

// "…/object/public/fotos/abc.jpg?v=1" -> "abc.jpg" (null si no es del almacenamiento)
function rutaDeStorage(direccion) {
  if (!direccion) return null;
  const marca = "/object/public/fotos/";
  const posicion = direccion.indexOf(marca);
  if (posicion === -1) return null;
  return decodeURIComponent(direccion.slice(posicion + marca.length).split("?")[0]);
}

// Si renombras una fragancia cuya foto está en la carpeta img/, la foto se
// buscaría con el nombre nuevo y no aparecería. Por eso se copia al almacenamiento.
async function copiarFotoLocal(nombreViejo, nombreNuevo) {
  try {
    const respuesta = await fetch("img/" + nombreViejo + ".jpg");
    if (!respuesta.ok) return null;
    const foto = await respuesta.blob();
    if (!foto.type.startsWith("image/")) return null;
    const ruta = nombreNuevo + ".jpg";
    const subida = await sb.storage.from("fotos").upload(ruta, foto, {
      contentType: "image/jpeg",
      upsert: true,
    });
    if (subida.error) return null;
    return sb.storage.from("fotos").getPublicUrl(ruta).data.publicUrl + "?v=" + Date.now();
  } catch (error) {
    return null;
  }
}

// ---------- Agregar una fragancia nueva ----------

const campoNombre = document.getElementById("nueva-nombre");
const campoMarca = document.getElementById("nueva-marca");
const campoClasificacion = document.getElementById("nueva-clasificacion");
const campoUso = document.getElementById("nueva-uso");
const campoFoto = document.getElementById("nueva-foto");
const cajaPrevia = document.getElementById("vista-previa");
const imagenPrevia = document.getElementById("vista-previa-img");
const errorNueva = document.getElementById("error-nueva");
const mensajeNueva = document.getElementById("mensaje-nueva");
const botonGuardarNueva = document.getElementById("guardar-nueva");

const LADO_MAXIMO_FOTO = 700; // píxeles del lado más largo

// Vista previa apenas eligen la foto
campoFoto.addEventListener("change", function () {
  const archivo = campoFoto.files[0];
  if (!archivo) {
    cajaPrevia.hidden = true;
    return;
  }
  if (imagenPrevia.src) URL.revokeObjectURL(imagenPrevia.src);
  imagenPrevia.src = URL.createObjectURL(archivo);
  cajaPrevia.hidden = false;
});

// Reduce la foto a máximo 700 px y la convierte a JPG (fondo blanco)
function reducirImagen(archivo) {
  return new Promise(function (resolver, rechazar) {
    const direccion = URL.createObjectURL(archivo);
    const imagen = new Image();
    imagen.onload = function () {
      const escala = Math.min(1, LADO_MAXIMO_FOTO / Math.max(imagen.width, imagen.height));
      const ancho = Math.round(imagen.width * escala);
      const alto = Math.round(imagen.height * escala);
      const lienzo = document.createElement("canvas");
      lienzo.width = ancho;
      lienzo.height = alto;
      const pincel = lienzo.getContext("2d");
      pincel.fillStyle = "#ffffff";
      pincel.fillRect(0, 0, ancho, alto);
      pincel.drawImage(imagen, 0, 0, ancho, alto);
      URL.revokeObjectURL(direccion);
      lienzo.toBlob(
        function (blob) {
          if (blob) resolver(blob);
          else rechazar(new Error("No pude convertir la foto."));
        },
        "image/jpeg",
        0.8
      );
    };
    imagen.onerror = function () {
      URL.revokeObjectURL(direccion);
      rechazar(new Error("No pude leer esa foto. Usa una imagen JPG o PNG."));
    };
    imagen.src = direccion;
  });
}

function errorEnNueva(texto) {
  mensajeNueva.hidden = true;
  errorNueva.textContent = texto;
  errorNueva.hidden = false;
}

function limpiarFormularioNuevo() {
  campoNombre.value = "";
  campoMarca.value = "";
  campoClasificacion.value = "";
  campoUso.value = "";
  campoFoto.value = "";
  cajaPrevia.hidden = true;
}

botonGuardarNueva.addEventListener("click", async function () {
  errorNueva.hidden = true;
  mensajeNueva.hidden = true;

  const nombre = campoNombre.value.trim();
  const marca = campoMarca.value.trim();
  const clasificacion = campoClasificacion.value;
  const tipoUso = campoUso.value;
  const archivo = campoFoto.files[0];
  const nombreArchivo = slugDeNombre(nombre);

  if (nombre === "" || marca === "") {
    errorEnNueva("Escribe el nombre y la marca.");
    return;
  }
  if (nombreArchivo === "") {
    errorEnNueva("El nombre debe tener letras o números.");
    return;
  }
  if (clasificacion === "" || tipoUso === "") {
    errorEnNueva("Elige para quién es y el clima ideal.");
    return;
  }
  // Mismo nombre = misma foto, así que no se permiten repetidos
  const repetida = fragancias.some(function (f) {
    return slugDeNombre(f.nombre_fragancia) === nombreArchivo;
  });
  if (repetida) {
    errorEnNueva("Ya existe una fragancia con ese nombre.");
    return;
  }

  botonGuardarNueva.disabled = true;
  try {
    let fotoUrl = null;

    if (archivo) {
      fotoUrl = await subirFoto(archivo, nombreArchivo);
    }

    const { data, error } = await sb
      .from("fragancias")
      .insert({
        nombre_fragancia: nombre,
        marca_fragancia: marca,
        clasificacion: clasificacion,
        tipo_uso: tipoUso,
        foto_url: fotoUrl,
      })
      .select("id_fragancia");

    if (error) {
      if (error.code === "23505") throw new Error("Ya existe una fragancia con ese nombre.");
      throw new Error("No se guardó: " + error.message);
    }
    if (!data || data.length !== 1) {
      throw new Error("No se guardó nada. Cierra sesión, vuelve a entrar e intenta de nuevo.");
    }

    limpiarFormularioNuevo();
    mensajeNueva.textContent = "«" + nombre + "» ya está en el catálogo" + (fotoUrl ? " con su foto." : " (sin foto todavía).");
    mensajeNueva.classList.remove("error");
    mensajeNueva.hidden = false;
    await cargarFragancias();
  } catch (fallo) {
    errorEnNueva(fallo.message);
  } finally {
    botonGuardarNueva.disabled = false;
  }
});

// ---------- Editar, cambiar foto o borrar una fragancia ----------

const cajaListaEditar = document.getElementById("editar-lista-caja");
const buscarEditar = document.getElementById("editar-buscar");
const listaEditar = document.getElementById("editar-lista");
const mensajeEditar = document.getElementById("editar-mensaje");
const formEditar = document.getElementById("editar-form");
const editarNombre = document.getElementById("editar-nombre");
const editarMarca = document.getElementById("editar-marca");
const editarClasificacion = document.getElementById("editar-clasificacion");
const editarUso = document.getElementById("editar-uso");
const editarDisponible = document.getElementById("editar-disponible");
const editarFoto = document.getElementById("editar-foto");
const editarImagen = document.getElementById("editar-imagen");
const editarCajaFoto = document.getElementById("editar-caja-foto");
const errorEditar = document.getElementById("error-editar");
const botonGuardarEdicion = document.getElementById("guardar-edicion");
const botonBorrar = document.getElementById("borrar-fragancia");

let editando = null;
let fotoTemporal = null;

function dibujarListaEditar() {
  const busqueda = normalizar(buscarEditar.value.trim());
  listaEditar.innerHTML = "";

  fragancias
    .filter(function (f) {
      if (busqueda === "") return true;
      return normalizar(f.nombre_fragancia + " " + f.marca_fragancia).includes(busqueda);
    })
    .forEach(function (f) {
      const fila = crear("div", "admin-item");
      fila.tabIndex = 0;
      fila.setAttribute("role", "button");

      const miniatura = crear("div", "admin-mini");
      const imagen = document.createElement("img");
      imagen.src = fotoDe(f);
      imagen.alt = "";
      imagen.loading = "lazy";
      imagen.addEventListener("error", function () {
        imagen.remove();
        miniatura.classList.add("sin-foto");
      });
      miniatura.appendChild(imagen);
      fila.appendChild(miniatura);

      const datos = crear("div", "datos");
      datos.appendChild(crear("div", "nombre", f.nombre_fragancia));
      datos.appendChild(crear("div", "marca", f.marca_fragancia));
      fila.appendChild(datos);

      const agotada = f.disponible === false;
      fila.classList.toggle("admin-agotada", agotada);
      if (agotada) fila.appendChild(crear("span", "admin-estado agotado", "Agotado"));

      const alternar = crear("button", "admin-alternar", agotada ? "Reponer" : "Agotar");
      alternar.type = "button";
      alternar.addEventListener("click", function (evento) {
        evento.stopPropagation(); // que no se abra el editor
        cambiarDisponibilidad(f, alternar);
      });
      alternar.addEventListener("keydown", function (evento) {
        evento.stopPropagation();
      });
      fila.appendChild(alternar);

      fila.appendChild(crear("span", "admin-estado", "Editar ›"));

      const abrir = function () {
        abrirEditor(f);
      };
      fila.addEventListener("click", abrir);
      fila.addEventListener("keydown", function (evento) {
        if (evento.key === "Enter" || evento.key === " ") {
          evento.preventDefault();
          abrir();
        }
      });
      listaEditar.appendChild(fila);
    });

  if (listaEditar.children.length === 0) {
    listaEditar.appendChild(crear("p", "mensaje-estado", "No hay fragancias con ese nombre."));
  }
}

buscarEditar.addEventListener("input", dibujarListaEditar);

// Marca una fragancia como agotada (o la repone) con un solo toque
async function cambiarDisponibilidad(f, boton) {
  const nuevoValor = f.disponible === false; // si estaba agotada, se repone
  boton.disabled = true;
  const { data, error } = await sb
    .from("fragancias")
    .update({ disponible: nuevoValor })
    .eq("id_fragancia", f.id_fragancia)
    .select("id_fragancia");
  boton.disabled = false;

  if (error) {
    avisarEditar("No se guardó: " + error.message, true);
    return;
  }
  if (!data || data.length !== 1) {
    avisarEditar("No se guardó nada. Cierra sesión, vuelve a entrar e intenta de nuevo.", true);
    return;
  }
  await cargarFragancias();
  avisarEditar("«" + f.nombre_fragancia + "» " + (nuevoValor ? "vuelve a estar disponible." : "quedó marcada como agotada."), false);
}

function avisarEditar(texto, esError) {
  mensajeEditar.textContent = texto;
  mensajeEditar.classList.toggle("error", Boolean(esError));
  mensajeEditar.hidden = false;
}

function mostrarFotoActual(f) {
  editarCajaFoto.classList.remove("sin-foto");
  editarImagen.hidden = false;
  editarImagen.onerror = function () {
    editarImagen.hidden = true;
    editarCajaFoto.classList.add("sin-foto");
  };
  editarImagen.src = fotoDe(f);
}

function abrirEditor(f) {
  editando = f;
  errorEditar.hidden = true;
  mensajeEditar.hidden = true;
  editarNombre.value = f.nombre_fragancia;
  editarMarca.value = f.marca_fragancia;
  editarClasificacion.value = f.clasificacion;
  editarUso.value = f.tipo_uso;
  editarDisponible.value = f.disponible === false ? "no" : "si";
  editarFoto.value = "";
  if (fotoTemporal) URL.revokeObjectURL(fotoTemporal);
  fotoTemporal = null;
  mostrarFotoActual(f);
  cajaListaEditar.hidden = true;
  formEditar.hidden = false;
  window.scrollTo(0, 0);
}

function cerrarEditor() {
  editando = null;
  formEditar.hidden = true;
  cajaListaEditar.hidden = false;
}

document.getElementById("cancelar-edicion").addEventListener("click", cerrarEditor);

// Vista previa de la foto nueva antes de guardar
editarFoto.addEventListener("change", function () {
  const archivo = editarFoto.files[0];
  if (!archivo) {
    if (editando) mostrarFotoActual(editando);
    return;
  }
  if (fotoTemporal) URL.revokeObjectURL(fotoTemporal);
  fotoTemporal = URL.createObjectURL(archivo);
  editarCajaFoto.classList.remove("sin-foto");
  editarImagen.hidden = false;
  editarImagen.src = fotoTemporal;
});

function errorEnEdicion(texto) {
  errorEditar.textContent = texto;
  errorEditar.hidden = false;
}

function volverALista(texto, esError) {
  cerrarEditor();
  mensajeEditar.textContent = texto;
  mensajeEditar.classList.toggle("error", Boolean(esError));
  mensajeEditar.hidden = false;
}

function bloquearEdicion(si) {
  botonGuardarEdicion.disabled = si;
  botonBorrar.disabled = si;
}

botonGuardarEdicion.addEventListener("click", async function () {
  errorEditar.hidden = true;
  if (!editando) return;

  const nombre = editarNombre.value.trim();
  const marca = editarMarca.value.trim();
  const archivo = editarFoto.files[0];
  const slugNuevo = slugDeNombre(nombre);
  const slugViejo = slugDeNombre(editando.nombre_fragancia);

  if (nombre === "" || marca === "") {
    errorEnEdicion("Escribe el nombre y la marca.");
    return;
  }
  if (slugNuevo === "") {
    errorEnEdicion("El nombre debe tener letras o números.");
    return;
  }
  const repetida = fragancias.some(function (f) {
    return f.id_fragancia !== editando.id_fragancia && slugDeNombre(f.nombre_fragancia) === slugNuevo;
  });
  if (repetida) {
    errorEnEdicion("Ya existe otra fragancia con ese nombre.");
    return;
  }

  const cambios = {
    nombre_fragancia: nombre,
    marca_fragancia: marca,
    clasificacion: editarClasificacion.value,
    tipo_uso: editarUso.value,
    disponible: editarDisponible.value === "si",
  };
  const rutaVieja = rutaDeStorage(editando.foto_url);

  bloquearEdicion(true);
  try {
    if (archivo) {
      cambios.foto_url = await subirFoto(archivo, slugNuevo);
    } else if (slugNuevo !== slugViejo && !editando.foto_url) {
      const copia = await copiarFotoLocal(slugViejo, slugNuevo);
      if (copia) cambios.foto_url = copia;
    }

    const { data, error } = await sb
      .from("fragancias")
      .update(cambios)
      .eq("id_fragancia", editando.id_fragancia)
      .select("id_fragancia");

    if (error) {
      if (error.code === "23505") throw new Error("Ya existe otra fragancia con ese nombre.");
      throw new Error("No se guardó: " + error.message);
    }
    if (!data || data.length !== 1) {
      throw new Error("No se guardó nada. Cierra sesión, vuelve a entrar e intenta de nuevo.");
    }

    // Si la foto cambió de nombre, se borra la vieja del almacenamiento
    if (cambios.foto_url && rutaVieja && rutaVieja !== slugNuevo + ".jpg") {
      await sb.storage.from("fotos").remove([rutaVieja]);
    }

    await cargarFragancias();
    volverALista("Cambios guardados en «" + nombre + "».", false);
  } catch (fallo) {
    errorEnEdicion(fallo.message);
  } finally {
    bloquearEdicion(false);
  }
});

botonBorrar.addEventListener("click", async function () {
  if (!editando) return;
  const nombre = editando.nombre_fragancia;
  if (!window.confirm("¿Borrar «" + nombre + "» del catálogo? Esto no se puede deshacer.")) return;

  errorEditar.hidden = true;
  bloquearEdicion(true);
  try {
    const { data, error } = await sb
      .from("fragancias")
      .delete()
      .eq("id_fragancia", editando.id_fragancia)
      .select("id_fragancia");

    if (error) throw new Error("No se borró: " + error.message);
    if (!data || data.length !== 1) {
      throw new Error("No se borró nada. Cierra sesión, vuelve a entrar e intenta de nuevo.");
    }

    const ruta = rutaDeStorage(editando.foto_url);
    if (ruta) await sb.storage.from("fotos").remove([ruta]);

    seleccion.delete(editando.id_fragancia);
    await cargarFragancias();
    volverALista("«" + nombre + "» se borró del catálogo.", false);
  } catch (fallo) {
    errorEnEdicion(fallo.message);
  } finally {
    bloquearEdicion(false);
  }
});

// ---------- Precios por presentación ----------

const listaPrecios = document.getElementById("lista-precios");
const mensajePrecios = document.getElementById("mensaje-precios");
const errorPresentacion = document.getElementById("error-presentacion");
let envasesAdmin = [];

async function cargarEnvases() {
  const { data, error } = await sb
    .from("envases")
    .select("id_envases, dimension_envases, precio")
    .order("id_envases");

  if (error) {
    avisarPrecios("No pude cargar los precios: " + error.message, true);
    return;
  }
  envasesAdmin = data;
  dibujarPrecios();
}

function avisarPrecios(texto, esError) {
  mensajePrecios.textContent = texto;
  mensajePrecios.classList.toggle("error", Boolean(esError));
  mensajePrecios.hidden = false;
}

// Un campo con su etiqueta: devuelve { grupo, entrada }
function campoNumero(etiqueta, valor) {
  const grupo = crear("div", "precio-campo");
  grupo.appendChild(crear("span", "precio-etiqueta", etiqueta));
  const entrada = document.createElement("input");
  entrada.type = "number";
  entrada.step = "any";
  entrada.min = "0";
  entrada.value = valor;
  entrada.setAttribute("aria-label", etiqueta);
  grupo.appendChild(entrada);
  return { grupo: grupo, entrada: entrada };
}

// Lee y revisa un tamaño y un precio. Devuelve texto de error o null.
function revisarPresentacion(ml, precio, idActual) {
  if (!Number.isFinite(ml) || ml <= 0) return "El tamaño debe ser un número mayor que 0.";
  if (!Number.isFinite(precio) || precio <= 0) return "El precio debe ser un número mayor que 0.";
  const repetido = envasesAdmin.some(function (e) {
    return e.id_envases !== idActual && Number(e.dimension_envases) === ml;
  });
  if (repetido) return "Ya existe una presentación de " + ml + " ml.";
  return null;
}

function dibujarPrecios() {
  listaPrecios.innerHTML = "";

  envasesAdmin.forEach(function (e) {
    const fila = crear("div", "precio-fila");
    const ml = campoNumero("Tamaño (ml)", e.dimension_envases);
    const precio = campoNumero("Precio (Q)", e.precio);
    fila.appendChild(ml.grupo);
    fila.appendChild(precio.grupo);

    const guardarBtn = crear("button", "boton boton-principal", "Guardar");
    guardarBtn.type = "button";
    guardarBtn.addEventListener("click", function () {
      guardarPresentacion(e, Number(ml.entrada.value), Number(precio.entrada.value), guardarBtn);
    });
    fila.appendChild(guardarBtn);

    const borrarBtn = crear("button", "boton-texto admin-peligro", "Borrar");
    borrarBtn.type = "button";
    borrarBtn.addEventListener("click", function () {
      borrarPresentacion(e, borrarBtn);
    });
    fila.appendChild(borrarBtn);

    listaPrecios.appendChild(fila);
  });

  if (envasesAdmin.length === 0) {
    listaPrecios.appendChild(crear("p", "mensaje-estado", "No hay presentaciones. Agrega una abajo."));
  }
}

async function guardarPresentacion(envase, ml, precio, boton) {
  const problema = revisarPresentacion(ml, precio, envase.id_envases);
  if (problema) {
    avisarPrecios(problema, true);
    return;
  }
  boton.disabled = true;
  const { data, error } = await sb
    .from("envases")
    .update({ dimension_envases: ml, precio: precio })
    .eq("id_envases", envase.id_envases)
    .select("id_envases");
  boton.disabled = false;

  if (error) {
    avisarPrecios("No se guardó: " + error.message, true);
    return;
  }
  if (!data || data.length !== 1) {
    avisarPrecios("No se guardó nada. Cierra sesión, vuelve a entrar e intenta de nuevo.", true);
    return;
  }
  await cargarEnvases();
  avisarPrecios("Guardado: " + ml + " ml a " + formatoQ(precio) + ".", false);
}

async function borrarPresentacion(envase, boton) {
  if (envasesAdmin.length <= 1) {
    avisarPrecios("Debe quedar al menos una presentación.", true);
    return;
  }
  if (!window.confirm("¿Borrar la presentación de " + envase.dimension_envases + " ml? Dejará de aparecer en el catálogo.")) return;

  boton.disabled = true;
  const { data, error } = await sb
    .from("envases")
    .delete()
    .eq("id_envases", envase.id_envases)
    .select("id_envases");
  boton.disabled = false;

  if (error) {
    avisarPrecios("No se borró: " + error.message, true);
    return;
  }
  if (!data || data.length !== 1) {
    avisarPrecios("No se borró nada. Cierra sesión, vuelve a entrar e intenta de nuevo.", true);
    return;
  }
  await cargarEnvases();
  avisarPrecios("Presentación de " + envase.dimension_envases + " ml borrada.", false);
}

document.getElementById("agregar-presentacion").addEventListener("click", async function () {
  errorPresentacion.hidden = true;
  const campoMl = document.getElementById("nuevo-ml");
  const campoPrecio = document.getElementById("nuevo-precio");
  const ml = Number(campoMl.value);
  const precio = Number(campoPrecio.value);

  const problema = campoMl.value === "" || campoPrecio.value === ""
    ? "Escribe el tamaño y el precio."
    : revisarPresentacion(ml, precio, null);
  if (problema) {
    errorPresentacion.textContent = problema;
    errorPresentacion.hidden = false;
    return;
  }

  const boton = document.getElementById("agregar-presentacion");
  boton.disabled = true;
  const { data, error } = await sb
    .from("envases")
    .insert({ dimension_envases: ml, precio: precio })
    .select("id_envases");
  boton.disabled = false;

  if (error) {
    errorPresentacion.textContent = "No se guardó: " + error.message;
    errorPresentacion.hidden = false;
    return;
  }
  if (!data || data.length !== 1) {
    errorPresentacion.textContent = "No se guardó nada. Cierra sesión, vuelve a entrar e intenta de nuevo.";
    errorPresentacion.hidden = false;
    return;
  }
  campoMl.value = "";
  campoPrecio.value = "";
  await cargarEnvases();
  avisarPrecios("Presentación de " + ml + " ml agregada a " + formatoQ(precio) + ".", false);
});

// ---------- Arranque ----------

async function iniciar() {
  const { data } = await sb.auth.getSession();
  if (data && data.session) {
    await mostrarPanel();
  } else {
    mostrarLogin();
  }
}

iniciar();
