// ===========================================================
// Wold Comunicaciones — Lógica de la app unificada
// ===========================================================

// --- 1. NAVEGACIÓN ---
const btnIngresos  = document.getElementById('btn-ingresos');
const btnRegistros = document.getElementById('btn-registros');
const vistaIngresos  = document.getElementById('vista-ingresos');
const vistaRegistros = document.getElementById('vista-registros');

btnIngresos.addEventListener('click', () => {
    vistaIngresos.classList.remove('oculto');
    vistaRegistros.classList.add('oculto');
    btnIngresos.classList.add('active');
    btnRegistros.classList.remove('active');
});

btnRegistros.addEventListener('click', () => {
    vistaRegistros.classList.remove('oculto');
    vistaIngresos.classList.add('oculto');
    btnRegistros.classList.add('active');
    btnIngresos.classList.remove('active');
    cargarRegistros();
});

// --- 2. CARGAR MARCAS (DISTINCT) al iniciar ---
const selectMarca = document.getElementById('selectMarca');
const selectModelo = document.getElementById('IdBase');

let tipoDispositivo = 'celular';
let ultimoIdServicio = null;


// --- SELECTOR DE TIPO DE DISPOSITIVO ---
const botonesDevice = document.querySelectorAll('.btn-device');

botonesDevice.forEach(boton => {
    boton.addEventListener('click', () => {
        botonesDevice.forEach(b => b.classList.remove('active'));
        boton.classList.add('active');
        tipoDispositivo = boton.getAttribute('data-tipo');

        // Resetear dropdowns y recargar marcas
        selectMarca.value = '';
        document.getElementById('selectMarcaValue').value = '';
        selectModelo.value = '';
        document.getElementById('IdBaseValue').value = '';
        selectModelo.disabled = true;
        document.getElementById('IdBaseDropdown').classList.add('oculto');
        cargarMarcas();


    });
});
// --- AGREGAR NUEVA MARCA/MODELO ---
const btnToggleAgregar = document.getElementById('btn-toggle-agregar');
const formAgregarMarca = document.getElementById('form-agregar-marca');
const btnAgregarMarca  = document.getElementById('btn-agregar-marca');

btnToggleAgregar.addEventListener('click', () => {
    formAgregarMarca.classList.toggle('oculto');
});

btnAgregarMarca.addEventListener('click', () => {
    const marca  = document.getElementById('nuevaMarca').value.trim();
    const modelo = document.getElementById('nuevoModelo').value.trim();

    if (!marca || !modelo) {
        alert('Debes escribir tanto la marca como el modelo');
        return;
    }

    fetch('/agregar-marca', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Marca: marca, Modelo: modelo, Tipo: tipoDispositivo })
    })
    .then(res => res.json())
    .then(data => {
        alert(data.mensaje);
        if (data.mensaje.includes('éxito')) {
            document.getElementById('nuevaMarca').value = '';
            document.getElementById('nuevoModelo').value = '';
            formAgregarMarca.classList.add('oculto');
            cargarMarcas();
        }
    })
    .catch(err => {
        console.error('Error al agregar marca:', err);
        alert('Hubo un error de conexión');
    });
});


let marcasCache = [];

function cargarMarcas() {
    fetch(`/obtener-marcas?tipo=${tipoDispositivo}`)
        .then(res => res.json())
        .then(marcas => {
            marcasCache = marcas.map(item => item.Marca);
            selectMarca.value = '';
            document.getElementById('selectMarcaValue').value = '';
            selectModelo.value = '';
            document.getElementById('IdBaseValue').value = '';
            selectModelo.disabled = true;
            document.getElementById('IdBaseDropdown').classList.add('oculto');
        })
        .catch(err => console.error('Error al cargar marcas:', err));
}


// --- 3. COMBOBOX DE MARCAS (buscador con filtrado en tiempo real) ---
const marcaDropdown = document.getElementById('selectMarcaDropdown');

function mostrarDropdownMarcas(filtradas) {
    marcaDropdown.innerHTML = '';
    if (filtradas.length === 0) {
        const div = document.createElement('div');
        div.className = 'combobox-option no-results';
        div.textContent = 'No se encontraron marcas';
        marcaDropdown.appendChild(div);
    } else {
        filtradas.forEach(marca => {
            const div = document.createElement('div');
            div.className = 'combobox-option';
            div.textContent = marca;
            div.addEventListener('mousedown', (e) => {
                e.preventDefault();
                selectMarca.value = marca;
                document.getElementById('selectMarcaValue').value = marca;
                marcaDropdown.classList.add('oculto');
                cargarModelos(marca);
            });
            marcaDropdown.appendChild(div);
        });
    }
    marcaDropdown.classList.remove('oculto');
}

selectMarca.addEventListener('input', () => {
    document.getElementById('selectMarcaValue').value = '';
    const termino = selectMarca.value.toLowerCase().trim();

    const exacta = marcasCache.find(m => m.toLowerCase() === termino);
    if (exacta) {
        selectMarca.value = exacta;
        document.getElementById('selectMarcaValue').value = exacta;
        marcaDropdown.classList.add('oculto');
        cargarModelos(exacta);
        return;
    }

    if (!termino) {
        marcaDropdown.classList.add('oculto');
        return;
    }
    mostrarDropdownMarcas(marcasCache.filter(m => m.toLowerCase().includes(termino)));
});

selectMarca.addEventListener('focus', () => {
    if (marcasCache.length > 0) mostrarDropdownMarcas(marcasCache);
});

selectMarca.addEventListener('blur', () => {
    setTimeout(() => marcaDropdown.classList.add('oculto'), 150);
});

// --- COMBOBOX DE MODELOS (buscador con filtrado en tiempo real) ---
let modelosCache = [];
const modeloDropdown = document.getElementById('IdBaseDropdown');

function cargarModelos(marca) {
    selectModelo.value = '';
    document.getElementById('IdBaseValue').value = '';
    modeloDropdown.classList.add('oculto');

    if (!marca) {
        selectModelo.disabled = true;
        modelosCache = [];
        return;
    }

    selectModelo.disabled = false;

    fetch(`/obtener-modelos?marca=${encodeURIComponent(marca)}&tipo=${tipoDispositivo}`)
        .then(res => res.json())
        .then(modelos => {
            modelosCache = modelos;
        })
        .catch(err => console.error('Error al cargar modelos:', err));
}

function mostrarDropdownModelos(filtrados) {
    modeloDropdown.innerHTML = '';
    if (filtrados.length === 0) {
        const div = document.createElement('div');
        div.className = 'combobox-option no-results';
        div.textContent = 'No se encontraron modelos';
        modeloDropdown.appendChild(div);
    } else {
        filtrados.forEach(item => {
            const div = document.createElement('div');
            div.className = 'combobox-option';
            div.textContent = item.Modelo;
            div.addEventListener('mousedown', (e) => {
                e.preventDefault();
                selectModelo.value = item.Modelo;
                document.getElementById('IdBaseValue').value = item.IdBase;
                modeloDropdown.classList.add('oculto');
            });
            modeloDropdown.appendChild(div);
        });
    }
    modeloDropdown.classList.remove('oculto');
}

selectModelo.addEventListener('input', () => {
    document.getElementById('IdBaseValue').value = '';
    const termino = selectModelo.value.toLowerCase().trim();

    const exacto = modelosCache.find(m => m.Modelo.toLowerCase() === termino);
    if (exacto) {
        selectModelo.value = exacto.Modelo;
        document.getElementById('IdBaseValue').value = exacto.IdBase;
        modeloDropdown.classList.add('oculto');
        return;
    }

    if (!termino) {
        modeloDropdown.classList.add('oculto');
        return;
    }
    mostrarDropdownModelos(modelosCache.filter(m => m.Modelo.toLowerCase().includes(termino)));
});

selectModelo.addEventListener('focus', () => {
    if (modelosCache.length > 0 && !selectModelo.disabled) mostrarDropdownModelos(modelosCache);
});

selectModelo.addEventListener('blur', () => {
    setTimeout(() => modeloDropdown.classList.add('oculto'), 150);
});

// --- 4. AUTO-LLENAR FECHA ---
function setFechaActual() {
    const ahora = new Date();
    ahora.setMinutes(ahora.getMinutes() - ahora.getTimezoneOffset());
    document.getElementById('FECHA').value = ahora.toISOString().slice(0, 16);
}

cargarMarcas();
setFechaActual();

// --- CAPITALIZAR PRIMERA LETRA DE CADA PALABRA (excepto correo) ---
document.querySelectorAll('input[type="text"], input[type="number"]').forEach(input => {
    if (input.classList.contains('combobox-input')) return;
    if (input.id === 'Correo') return;
    input.addEventListener('input', () => {
        const pos = input.selectionStart;
        input.value = input.value.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
        input.setSelectionRange(pos, pos);
    });
});



// --- 5. VALIDACIÓN Y ENVÍO ---
const formularioCompleto = document.getElementById('formulario-completo');

formularioCompleto.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const camposObligatorios = [
        'idClientes', 'Clientenombre', 'Correo',
        'selectMarca', 'IdBase', 'Diagnostico', 'Reparacion', 'Precio'
    ];

    let formularioValido = true;

    camposObligatorios.forEach(id => {
        const input = document.getElementById(id);
        const contenedor = input.parentElement;
        if (input.value.trim() === '') {
            input.classList.add('error');
            contenedor.classList.add('error-activo');
            formularioValido = false;
        } else {
            input.classList.remove('error');
            contenedor.classList.remove('error-activo');
        }
    });

    if (!formularioValido) {
        alert('Por favor completa todos los campos obligatorios (*)');
        return;
    }

    const checkboxes = document.querySelectorAll('input[name="estado"]:checked');
    const estados = Array.from(checkboxes).map(cb => cb.value);

    const datosRegistro = {
        idClientes:      document.getElementById('idClientes').value,
        Clientenombre:   document.getElementById('Clientenombre').value,
        Correo:          document.getElementById('Correo').value,
        NumeroTelefono:  document.getElementById('NumeroTelefono').value,
        FECHA:           document.getElementById('FECHA').value,
        IdBase:          document.getElementById('IdBaseValue').value,
        Diagnostico:     document.getElementById('Diagnostico').value,
        Reparacion:      document.getElementById('Reparacion').value,
        Precio:          document.getElementById('Precio').value,
        contrasena:      document.getElementById('PatronBloqueo').value,
        TipoBloqueo:     document.getElementById('TipoBloqueo').value,
        EstadoTelefono:  estados.join(', '),
        EstadoGeneral:   document.getElementById('EstadoGeneral').value,
        TipoDispositivo: tipoDispositivo
    };

    fetch('/guardar-registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datosRegistro)
    })
    .then(res => res.json())
       .then(data => {
        alert(data.mensaje);
        if (data.mensaje.includes('éxito')) {
            if (data.IdServicio) {
                ultimoIdServicio = data.IdServicio;
            }
            formularioCompleto.reset();

            limpiarBloqueo();
            cargarMarcas();
            selectModelo.disabled = true;
            selectModelo.value = '';
            document.getElementById('IdBaseValue').value = '';
            document.getElementById('IdBaseDropdown').classList.add('oculto');
            setFechaActual();

        }
    })
    .catch(err => {
        console.error('Error en la petición:', err);
        alert('Hubo un error de conexión');
    });
});

// --- 6. CARGAR REGISTROS + BÚSQUEDA + FILTROS ---
const contenedorTabla = document.getElementById('contenedor-tabla');

let registrosCache = [];

// --- BARRA DE BÚSQUEDA ---
const inputBusqueda = document.getElementById('input-busqueda');

// --- FILTROS ---
const filtroMarca      = document.getElementById('filtro-marca');
const filtroFecha      = document.getElementById('filtro-fecha');
const filtroDiagnostico = document.getElementById('filtro-diagnostico');
const filtroReparacion  = document.getElementById('filtro-reparacion');
const btnLimpiarFiltros = document.getElementById('btn-limpiar-filtros');

// Event listeners para búsqueda y filtros
inputBusqueda.addEventListener('input', renderizarTabla);
filtroMarca.addEventListener('change', renderizarTabla);
filtroFecha.addEventListener('change', renderizarTabla);
filtroDiagnostico.addEventListener('change', renderizarTabla);
filtroReparacion.addEventListener('change', renderizarTabla);
btnLimpiarFiltros.addEventListener('click', limpiarFiltros);

function limpiarFiltros() {
    inputBusqueda.value = '';
    filtroMarca.value = '';
    filtroFecha.value = '';
    filtroDiagnostico.value = '';
    filtroReparacion.value = '';
    renderizarTabla();
}

// Poblar los dropdowns de filtros con valores únicos de los registros
function poblarFiltros() {
    // Marcas únicas
    const marcas = [...new Set(registrosCache.map(r => r.Marca).filter(Boolean))].sort();
    filtroMarca.innerHTML = '<option value="">Todas</option>';
    marcas.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        filtroMarca.appendChild(opt);
    });

    // Diagnósticos únicos
    const diagnosticos = [...new Set(registrosCache.map(r => r.Diagnostico).filter(Boolean))].sort();
    filtroDiagnostico.innerHTML = '<option value="">Todos</option>';
    diagnosticos.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d;
        opt.textContent = d;
        filtroDiagnostico.appendChild(opt);
    });

    // Reparaciones únicas
    const reparaciones = [...new Set(registrosCache.map(r => r.Reparacion).filter(Boolean))].sort();
    filtroReparacion.innerHTML = '<option value="">Todas</option>';
    reparaciones.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = r;
        filtroReparacion.appendChild(opt);
    });
}

function renderizarTabla() {
    const termino = (inputBusqueda.value || '').toLowerCase().trim();
    const marcaSel = filtroMarca.value;
    const fechaSel = filtroFecha.value;
    const diagSel = filtroDiagnostico.value;
    const repSel = filtroReparacion.value;

    // Filtrar
    let datosFiltrados = registrosCache.filter(reg => {
        // Búsqueda por texto (orden, nombre, C.C, teléfono, marca, modelo)
        if (termino) {
            const campos = [
                String(reg.IdServicio || ''),
                String(reg.idClientes || ''),
                String(reg.Clientenombre || '').toLowerCase(),
                String(reg.NumeroTelefono || ''),
                String(reg.Marca || '').toLowerCase(),
                String(reg.Modelo || '').toLowerCase()
            ];
            if (!campos.some(campo => campo.includes(termino))) return false;
        }

        // Filtro por marca
        if (marcaSel && reg.Marca !== marcaSel) return false;

        // Filtro por fecha (compara solo la parte de fecha, no la hora)
        if (fechaSel) {
            const regFecha = reg.FECHA ? new Date(reg.FECHA).toISOString().slice(0, 10) : '';
            if (regFecha !== fechaSel) return false;
        }

        // Filtro por diagnóstico
        if (diagSel && reg.Diagnostico !== diagSel) return false;

        // Filtro por reparación
        if (repSel && reg.Reparacion !== repSel) return false;

        return true;
    });

    if (datosFiltrados.length === 0) {
        const hayFiltros = termino || marcaSel || fechaSel || diagSel || repSel;
        contenedorTabla.innerHTML = hayFiltros
            ? '<p>No se encontraron registros que coincidan con los criterios de búsqueda.</p>'
            : '<p>No hay registros aún.</p>';
        return;
    }

    let htmlTabla = `
        <table>
            <tr>
                <th>Acción</th>
                <th>Orden</th>
                <th>C.C</th>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Teléfono</th>
                <th>Fecha</th>
                <th>Marca</th>
                <th>Modelo</th>
                <th>Diagnóstico</th>
                <th>Reparación</th>
                <th>Precio</th>
                <th>Bloqueo</th>
                <th>Estado</th>
                <th>Acción Estado</th>
            </tr>
    `;

    datosFiltrados.forEach((reg) => {
        const index = registrosCache.indexOf(reg);
        const telefono   = reg.NumeroTelefono || 'N/A';
        const fecha      = reg.FECHA ? new Date(reg.FECHA).toLocaleString() : 'N/A';
        const marca      = reg.Marca || 'N/A';
        const modelo     = reg.Modelo || 'N/A';
        const bloqueo    = reg.contrasena ? '🔒 Sí' : 'N/A';
        const estadoTel  = reg.EstadoTelefono || 'N/A';

        const estado = reg.Estado || 'reparar';
        const estadoClase = {
            'reparar': 'reparar',
            'en_proceso': 'proceso',
            'listo_sin_pagar': 'libre',
            'listo_pagado': 'pagado'
        }[estado] || 'reparar';

        htmlTabla += `
            <tr class="estado-${estadoClase}">
                <td>
                    <button class="btn-ver-ficha" onclick="abrirFicha(${index})">Ver Ficha</button>
                    <button class="btn-editar-ficha" onclick="abrirEditar(${index})">Editar</button>
                </td>
                <td>#${String(reg.IdServicio).padStart(5, '0')}</td>
                <td>${reg.idClientes}</td>
                <td>${reg.Clientenombre}</td>
                <td>${reg.Correo || 'N/A'}</td>
                <td>${telefono}</td>
                <td>${fecha}</td>
                <td>${marca}</td>
                <td>${modelo}</td>
                <td>${reg.Diagnostico}</td>
                <td>${reg.Reparacion}</td>
                <td>$${reg.Precio}</td>
                <td>${bloqueo}</td>
                <td>${estadoTel}</td>
                <td>
                    <div class="status-btns">
                        <button class="btn-status reparar ${estado === 'reparar' ? 'active' : ''}" title="Reparar" onclick="cambiarEstado(${reg.IdServicio}, 'reparar')">R</button>
                        <button class="btn-status proceso ${estado === 'en_proceso' ? 'active' : ''}" title="En Proceso" onclick="cambiarEstado(${reg.IdServicio}, 'en_proceso')">P</button>
                        <button class="btn-status libre ${estado === 'listo_sin_pagar' ? 'active' : ''}" title="Listo Sin Pagar" onclick="cambiarEstado(${reg.IdServicio}, 'listo_sin_pagar')">L</button>
                        <button class="btn-status pagado ${estado === 'listo_pagado' ? 'active' : ''}" title="Listo Pagado" onclick="cambiarEstado(${reg.IdServicio}, 'listo_pagado')">✓</button>
                    </div>
                </td>
            </tr>
        `;

    });

    htmlTabla += '</table>';
    contenedorTabla.innerHTML = htmlTabla;
}

// --- CAMBIAR ESTADO DE UN REGISTRO ---
function cambiarEstado(IdServicio, nuevoEstado) {
    fetch('/actualizar-estado', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ IdServicio, Estado: nuevoEstado })
    })
    .then(res => res.json())
    .then(data => {
        // Actualizar el cache local
        const reg = registrosCache.find(r => r.IdServicio === IdServicio);
        if (reg) reg.Estado = nuevoEstado;
        renderizarTabla();
    })
    .catch(err => {
        console.error('Error al cambiar estado:', err);
        alert('Error al actualizar el estado');
    });
}


function cargarRegistros() {

    fetch('/obtener-clientes')
        .then(res => res.json())
        .then(datos => {
            registrosCache = datos;
            poblarFiltros();
            renderizarTabla();
        })
        .catch(err => {
            console.error('Error al cargar registros:', err);
            contenedorTabla.innerHTML = '<p>Error al comunicarse con el servidor.</p>';
        });
}

// --- 7. SELECTOR DE BLOQUEO ---
const botonesBloqueo = document.querySelectorAll('.btn-bloqueo');
const contPatron   = document.getElementById('cont-patron');
const contPin      = document.getElementById('cont-pin');
const contPassword = document.getElementById('cont-password');
const inputOculto  = document.getElementById('PatronBloqueo');
const inputTipo    = document.getElementById('TipoBloqueo');

let metodoActual = 'patron';

botonesBloqueo.forEach(boton => {
    boton.addEventListener('click', () => {
        botonesBloqueo.forEach(b => b.classList.remove('active'));
        boton.classList.add('active');

        metodoActual = boton.getAttribute('data-metodo');

        contPatron.classList.add('oculto');
        contPin.classList.add('oculto');
        contPassword.classList.add('oculto');

        if (metodoActual === 'patron') {
            contPatron.classList.remove('oculto');
        } else if (metodoActual === 'pin') {
            contPin.classList.remove('oculto');
        } else if (metodoActual === 'password') {
            contPassword.classList.remove('oculto');
        }

        limpiarPatron();
        document.getElementById('inputPin').value = '';
        document.getElementById('inputPassword').value = '';
        inputOculto.value = '';
        inputTipo.value = '';
    });
});

document.getElementById('inputPin').addEventListener('input', () => {
    inputOculto.value = document.getElementById('inputPin').value;
    inputTipo.value = 'pin';
});

document.getElementById('inputPassword').addEventListener('input', () => {
    inputOculto.value = document.getElementById('inputPassword').value;
    inputTipo.value = 'password';
});

// --- 8. PATTERN LOCK (entrada de datos) ---
const puntos         = document.querySelectorAll('.punto');
const resultadoTexto = document.getElementById('resultado-patron');
const btnLimpiar     = document.getElementById('btn-limpiar');
const svgLineas      = document.getElementById('lineas-patron');

let dibujando = false;
let secuenciaPatron = '';
let ultimoPunto = null;
let ultimoElemento = null;

const saltos = {
    '1': { '3': '2', '7': '4', '9': '5' },
    '2': { '8': '5' },
    '3': { '1': '2', '7': '5', '9': '6' },
    '4': { '6': '5' },
    '6': { '4': '5' },
    '7': { '1': '4', '3': '5', '9': '8' },
    '8': { '2': '5' },
    '9': { '1': '5', '3': '6', '7': '8' }
};

function dibujarLinea(elem1, elem2) {
    if (!elem1 || !elem2) return;

    const x1 = elem1.offsetLeft + elem1.offsetWidth / 2;
    const y1 = elem1.offsetTop + elem1.offsetHeight / 2;
    const x2 = elem2.offsetLeft + elem2.offsetWidth / 2;
    const y2 = elem2.offsetTop + elem2.offsetHeight / 2;

    const linea = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    linea.setAttribute('x1', x1);
    linea.setAttribute('y1', y1);
    linea.setAttribute('x2', x2);
    linea.setAttribute('y2', y2);
    linea.setAttribute('stroke', '#39ff14');
    linea.setAttribute('stroke-width', '6');
    linea.setAttribute('stroke-linecap', 'round');
    linea.setAttribute('opacity', '0.8');

    svgLineas.appendChild(linea);
}

function activarPunto(numero, elemento) {
    if (!secuenciaPatron.includes(numero)) {
        if (ultimoPunto) {
            const puntoIntermedio = saltos[ultimoPunto] && saltos[ultimoPunto][numero];
            if (puntoIntermedio && !secuenciaPatron.includes(puntoIntermedio)) {
                const elementoMedio = document.querySelector(`.punto[data-numero="${puntoIntermedio}"]`);
                elementoMedio.classList.add('activo');
                secuenciaPatron += puntoIntermedio;
                dibujarLinea(ultimoElemento, elementoMedio);
                ultimoElemento = elementoMedio;
            }
        }

        elemento.classList.add('activo');
        secuenciaPatron += numero;

        if (ultimoElemento) {
            dibujarLinea(ultimoElemento, elemento);
        }

        ultimoPunto = numero;
        ultimoElemento = elemento;

        resultadoTexto.textContent = secuenciaPatron;
        inputOculto.value = secuenciaPatron;
        inputTipo.value = 'patron';
    }
}

document.getElementById('patron-contenedor').addEventListener('mousedown', (evento) => {
    dibujando = true;
    limpiarPatron();
    if (evento.target.classList.contains('punto')) {
        const numero = evento.target.getAttribute('data-numero');
        activarPunto(numero, evento.target);
    }
});

document.addEventListener('mouseup', () => { dibujando = false; });

puntos.forEach(punto => {
    punto.addEventListener('mouseenter', (evento) => {
        if (dibujando) {
            const numero = evento.target.getAttribute('data-numero');
            activarPunto(numero, evento.target);
        }
    });
});

document.getElementById('patron-contenedor').addEventListener('touchstart', (evento) => {
    dibujando = true;
    limpiarPatron();
    const touch = evento.touches[0];
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    if (target && target.classList.contains('punto')) {
        activarPunto(target.getAttribute('data-numero'), target);
    }
}, { passive: true });

document.addEventListener('touchmove', (evento) => {
    if (!dibujando) return;
    const touch = evento.touches[0];
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    if (target && target.classList.contains('punto')) {
        activarPunto(target.getAttribute('data-numero'), target);
    }
}, { passive: true });

document.addEventListener('touchend', () => { dibujando = false; });

function limpiarPatron() {
    secuenciaPatron = '';
    ultimoPunto = null;
    ultimoElemento = null;
    resultadoTexto.textContent = 'Ninguno';
    svgLineas.innerHTML = '';
    puntos.forEach(p => p.classList.remove('activo'));
    if (metodoActual === 'patron') {
        inputOculto.value = '';
        inputTipo.value = '';
    }
}

function limpiarBloqueo() {
    limpiarPatron();
    document.getElementById('inputPin').value = '';
    document.getElementById('inputPassword').value = '';
    inputOculto.value = '';
    inputTipo.value = '';
}

btnLimpiar.addEventListener('click', limpiarPatron);


// --- GENERAR SVG DEL PATRÓN PARA EL TICKET ---
function generarPatronTicketSVG(secuencia) {
    const coords = {
        '1': {x: 15, y: 15}, '2': {x: 45, y: 15}, '3': {x: 75, y: 15},
        '4': {x: 15, y: 45}, '5': {x: 45, y: 45}, '6': {x: 75, y: 45},
        '7': {x: 15, y: 75}, '8': {x: 45, y: 75}, '9': {x: 75, y: 75}
    };
    let svg = '<svg width="90" height="90" style="display:block;margin:5px auto;">';
    for (let n = 1; n <= 9; n++) {
        const c = coords[String(n)];
        const isActive = secuencia.includes(String(n));
        svg += `<circle cx="${c.x}" cy="${c.y}" r="${isActive ? 4 : 2}" fill="${isActive ? '#000' : '#ccc'}" />`;
    }
    for (let i = 0; i < secuencia.length - 1; i++) {
        const c1 = coords[secuencia[i]];
        const c2 = coords[secuencia[i + 1]];
        if (c1 && c2) {
            svg += `<line x1="${c1.x}" y1="${c1.y}" x2="${c2.x}" y2="${c2.y}" stroke="#000" stroke-width="1.5"/>`;
        }
    }
    svg += '</svg>';
    return svg;
}



// --- 9. IMPRIMIR TICKET (desde el formulario) ---
function imprimirTicket() {
    const nombre      = document.getElementById('Clientenombre').value;
    const cedula      = document.getElementById('idClientes').value;
    const telefono    = document.getElementById('NumeroTelefono').value;
    const fecha       = document.getElementById('FECHA').value;
    const marca       = document.getElementById('selectMarca').value;
    const modeloTexto = document.getElementById('IdBase').value || '';
    const diagnostico = document.getElementById('Diagnostico').value;
    const reparacion  = document.getElementById('Reparacion').value;
    const precio      = document.getElementById('Precio').value;

    const checkboxes = document.querySelectorAll('input[name="estado"]:checked');
    const estados = Array.from(checkboxes).map(cb => {
        const labels = { con_sim: 'SIM', con_bandeja: 'Bandeja SIM', con_estuche: 'Estuche/Funda', con_cargador: 'Cargador' };
        return labels[cb.value] || cb.value;
    });

    const estadoGeneral = document.getElementById('EstadoGeneral').value;

    const ordenTexto = ultimoIdServicio
        ? '#' + String(ultimoIdServicio).padStart(5, '0')
        : 'Pendiente';

    document.getElementById('tk-orden').textContent = ordenTexto;
    document.getElementById('tk-cliente').textContent = nombre || 'N/A';
    document.getElementById('tk-cedula').textContent = cedula || 'N/A';
    document.getElementById('tk-telefono').textContent = telefono || 'N/A';
    document.getElementById('tk-fecha').textContent = fecha
        ? new Date(fecha.replace(' ', 'T')).toLocaleString()
        : new Date().toLocaleString();
    document.getElementById('tk-marca-modelo').textContent = `${marca} ${modeloTexto}`.trim() || 'N/A';
    document.getElementById('tk-diagnostico').textContent = diagnostico || 'N/A';
    document.getElementById('tk-reparacion').textContent = reparacion || 'N/A';
    document.getElementById('tk-precio').textContent = precio || '0';

    let estadoTexto = estados.join(', ');
    if (estadoGeneral) {
        estadoTexto += (estadoTexto ? ' | ' : '') + estadoGeneral;
    }
    document.getElementById('tk-estado').textContent = estadoTexto || 'Sin accesorios';

    // Coletilla / Desprendible
    document.getElementById('tk-coletilla-orden').textContent = ordenTexto;
    document.getElementById('tk-coletilla-cliente').textContent = nombre || 'N/A';
    document.getElementById('tk-coletilla-equipo').textContent = `${marca} ${modeloTexto}`.trim() || 'N/A';
    document.getElementById('tk-coletilla-servicio').textContent = reparacion || 'N/A';
    document.getElementById('tk-coletilla-precio').textContent = precio || '0';
    document.getElementById('tk-coletilla-tel').textContent = telefono || 'N/A';

    // Bloqueo / Seguridad
    const tipoBloqueo = document.getElementById('TipoBloqueo').value;
    const claveBloqueo = document.getElementById('PatronBloqueo').value;
    const contBloqueo = document.getElementById('tk-bloqueo-contenido');

    if (!claveBloqueo) {
        document.getElementById('tk-bloqueo-tipo').textContent = 'Sin bloqueo';
        contBloqueo.innerHTML = '';
    } else if (tipoBloqueo === 'patron') {
        document.getElementById('tk-bloqueo-tipo').textContent = 'Patrón';
        contBloqueo.innerHTML = generarPatronTicketSVG(claveBloqueo);
    } else if (tipoBloqueo === 'pin') {
        document.getElementById('tk-bloqueo-tipo').textContent = 'PIN';
        contBloqueo.innerHTML = `<p>${claveBloqueo}</p>`;
    } else {
        document.getElementById('tk-bloqueo-tipo').textContent = 'Contraseña';
        contBloqueo.innerHTML = `<p>${claveBloqueo}</p>`;
    }

    window.print();

}


document.getElementById('btn-imprimir').addEventListener('click', imprimirTicket);

// ===========================================================
// 10. MODAL FICHA TÉCNICA
// ===========================================================

const modalOverlay    = document.getElementById('modal-overlay');
const btnCerrarFicha  = document.getElementById('btn-cerrar-ficha');
const btnImprimirFicha = document.getElementById('btn-imprimir-ficha');
const btnReplayPattern = document.getElementById('btn-replay-pattern');

const PATTERN_COORDS = {
    '1': { x: 30,  y: 30  },
    '2': { x: 90,  y: 30  },
    '3': { x: 150, y: 30  },
    '4': { x: 30,  y: 90  },
    '5': { x: 90,  y: 90  },
    '6': { x: 150, y: 90  },
    '7': { x: 30,  y: 150 },
    '8': { x: 90,  y: 150 },
    '9': { x: 150, y: 150 }
};

let fichaRegistroActual = null;
let animacionEnCurso = false;

function abrirFicha(index) {
    const reg = registrosCache[index];
    if (!reg) return;

    fichaRegistroActual = reg;

    // Header
    document.getElementById('ficha-order-id').textContent = `#${String(reg.IdServicio).padStart(5, '0')}`;
    document.getElementById('ficha-fecha').textContent = reg.FECHA
        ? new Date(reg.FECHA).toLocaleString()
        : 'N/A';

    // Column 1: Cliente
    document.getElementById('ficha-cliente').textContent = reg.Clientenombre || 'N/A';
    document.getElementById('ficha-cedula').textContent = reg.idClientes || 'N/A';
    document.getElementById('ficha-telefono').textContent = reg.NumeroTelefono || 'N/A';
    document.getElementById('ficha-correo').textContent = reg.Correo || 'N/A';

    // Column 1: Equipo
    const marcaModelo = `${reg.Marca || ''} ${reg.Modelo || ''}`.trim() || 'N/A';
    document.getElementById('ficha-marca-modelo').textContent = marcaModelo;

    // Accesorios
    const accesoriosLabels = {
        con_sim: 'SIM',
        con_bandeja: 'Bandeja SIM',
        con_estuche: 'Estuche/Funda',
        con_cargador: 'Cargador'
    };
    let accesorios = 'Ninguno';
    if (reg.EstadoTelefono) {
        const items = reg.EstadoTelefono.split(', ').map(v => accesoriosLabels[v] || v);
        accesorios = items.join(', ') || 'Ninguno';
    }
    document.getElementById('ficha-accesorios').textContent = accesorios;

    document.getElementById('ficha-estado-fisico').textContent = reg.EstadoGeneral || 'Sin observaciones';

    // Column 2: Diagnóstico
    document.getElementById('ficha-diagnostico').textContent = reg.Diagnostico || 'N/A';
    document.getElementById('ficha-reparacion').textContent = reg.Reparacion || 'N/A';
    document.getElementById('ficha-precio').textContent = `$${reg.Precio || 0}`;

    // Column 2: Seguridad / Bloqueo
    const patternViewer = document.getElementById('ficha-pattern-viewer');
    const passcodeDisplay = document.getElementById('ficha-passcode-display');
    const noLockMsg = document.getElementById('ficha-no-lock');

    patternViewer.classList.add('oculto');
    passcodeDisplay.classList.add('oculto');
    noLockMsg.classList.add('oculto');

    const contrasena = reg.contrasena;
    const tipoBloqueo = reg.TipoBloqueo || detectarTipoBloqueo(contrasena);

    if (!contrasena) {
        noLockMsg.classList.remove('oculto');
    } else if (tipoBloqueo === 'patron' || (/^\d+$/.test(contrasena) && contrasena.length <= 9 && contrasena.length >= 2)) {
        patternViewer.classList.remove('oculto');
        limpiarPatternViewer();
        setTimeout(() => animatePatternSequence(contrasena), 300);
    } else {
        passcodeDisplay.classList.remove('oculto');
        const label = document.getElementById('ficha-passcode-label');
        label.textContent = (tipoBloqueo === 'pin') ? 'PIN' : 'CONTRASEÑA';
        document.getElementById('ficha-passcode-value').textContent = contrasena;
    }

    modalOverlay.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
}

function detectarTipoBloqueo(contrasena) {
    if (!contrasena) return 'none';
    if (/^\d+$/.test(contrasena) && contrasena.length <= 6) return 'pin';
    if (/^\d+$/.test(contrasena) && contrasena.length <= 9) return 'patron';
    return 'password';
}

function limpiarPatternViewer() {
    const svg = document.getElementById('ficha-pattern-svg');
    svg.querySelectorAll('.pattern-line').forEach(l => l.remove());
    svg.querySelectorAll('.pattern-dot').forEach(d => {
        d.classList.remove('active');
        d.setAttribute('fill', 'transparent');
        d.setAttribute('r', 12);
    });
}

function limpiarPasscodeDisplay() {
    document.getElementById('ficha-passcode-label').textContent = '';
    document.getElementById('ficha-passcode-value').textContent = '';
}

function animatePatternSequence(sequence) {
    if (animacionEnCurso) return;

    limpiarPatternViewer();
    animacionEnCurso = true;
    btnReplayPattern.disabled = true;

    const svg = document.getElementById('ficha-pattern-svg');
    const dots = sequence.split('');
    let delay = 0;
    let prevCoord = null;

    dots.forEach((num, i) => {
        setTimeout(() => {
            const dot = svg.querySelector(`.pattern-dot[data-num="${num}"]`);
            if (dot) {
                dot.classList.add('active');
                dot.setAttribute('fill', '#39ff14');
                dot.setAttribute('r', 10);
            }

            if (prevCoord) {
                const coord = PATTERN_COORDS[num];
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('x1', prevCoord.x);
                line.setAttribute('y1', prevCoord.y);
                line.setAttribute('x2', coord.x);
                line.setAttribute('y2', coord.y);
                line.classList.add('pattern-line');
                svg.appendChild(line);
            }

            prevCoord = PATTERN_COORDS[num];

            if (i === dots.length - 1) {
                animacionEnCurso = false;
                btnReplayPattern.disabled = false;
            }
        }, delay);
        delay += 400;
    });
}

btnReplayPattern.addEventListener('click', () => {
    if (fichaRegistroActual && fichaRegistroActual.contrasena) {
        animatePatternSequence(fichaRegistroActual.contrasena);
    }
});

// --- Cerrar modal (FIX: limpia contraseña también) ---
function cerrarFicha() {
    modalOverlay.classList.add('oculto');
    document.body.style.overflow = '';
    limpiarPatternViewer();
    limpiarPasscodeDisplay();
    animacionEnCurso = false;
    btnReplayPattern.disabled = false;
    fichaRegistroActual = null;
}

btnCerrarFicha.addEventListener('click', cerrarFicha);

modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
        cerrarFicha();
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalOverlay.classList.contains('oculto')) {
        cerrarFicha();
    }
});

// --- Imprimir ticket desde el modal ---
btnImprimirFicha.addEventListener('click', () => {
    if (!fichaRegistroActual) return;

    const reg = fichaRegistroActual;
    const ordenTexto = '#' + String(reg.IdServicio).padStart(5, '0');

    document.getElementById('tk-orden').textContent = ordenTexto;
    document.getElementById('tk-cliente').textContent = reg.Clientenombre || 'N/A';
    document.getElementById('tk-cedula').textContent = reg.idClientes || 'N/A';
    document.getElementById('tk-telefono').textContent = reg.NumeroTelefono || 'N/A';
    document.getElementById('tk-fecha').textContent = reg.FECHA
        ? new Date(reg.FECHA).toLocaleString()
        : 'N/A';
    document.getElementById('tk-marca-modelo').textContent = `${reg.Marca || ''} ${reg.Modelo || ''}`.trim() || 'N/A';
    document.getElementById('tk-diagnostico').textContent = reg.Diagnostico || 'N/A';
    document.getElementById('tk-reparacion').textContent = reg.Reparacion || 'N/A';
    document.getElementById('tk-precio').textContent = reg.Precio || '0';

    const accesoriosLabels = {
        con_sim: 'SIM', con_bandeja: 'Bandeja SIM',
        con_estuche: 'Estuche/Funda', con_cargador: 'Cargador'
    };
    let estadoTexto = 'Sin accesorios';
    if (reg.EstadoTelefono) {
        estadoTexto = reg.EstadoTelefono.split(', ').map(v => accesoriosLabels[v] || v).join(', ');
    }
    if (reg.EstadoGeneral) {
        estadoTexto += (estadoTexto !== 'Sin accesorios' ? ' | ' : '') + reg.EstadoGeneral;
    }
    document.getElementById('tk-estado').textContent = estadoTexto;

    // Coletilla / Desprendible
    document.getElementById('tk-coletilla-orden').textContent = ordenTexto;
    document.getElementById('tk-coletilla-cliente').textContent = reg.Clientenombre || 'N/A';
    document.getElementById('tk-coletilla-equipo').textContent = `${reg.Marca || ''} ${reg.Modelo || ''}`.trim() || 'N/A';
    document.getElementById('tk-coletilla-servicio').textContent = reg.Reparacion || 'N/A';
    document.getElementById('tk-coletilla-precio').textContent = reg.Precio || '0';
    document.getElementById('tk-coletilla-tel').textContent = reg.NumeroTelefono || 'N/A';

    window.print();
});

// ===========================================================
// 11. MODAL EDITAR REGISTRO
// ===========================================================
const modalEditarOverlay   = document.getElementById('modal-editar-overlay');
const btnCerrarEditar      = document.getElementById('btn-cerrar-editar');
const btnGuardarEditar     = document.getElementById('btn-guardar-editar');
const btnEliminarRegistro  = document.getElementById('btn-eliminar-registro');
const editarMarcaDropdown  = document.getElementById('editar-selectMarcaDropdown');
const editarSelectMarca    = document.getElementById('editar-selectMarca');
const editarSelectModelo   = document.getElementById('editar-IdBase');

let editarRegistroActual = null;
let editarMarcasCache = [];

// --- Combobox de marca en edición ---
function mostrarDropdownMarcasEditar(filtradas) {
    editarMarcaDropdown.innerHTML = '';
    if (filtradas.length === 0) {
        const div = document.createElement('div');
        div.className = 'combobox-option no-results';
        div.textContent = 'No se encontraron marcas';
        editarMarcaDropdown.appendChild(div);
    } else {
        filtradas.forEach(marca => {
            const div = document.createElement('div');
            div.className = 'combobox-option';
            div.textContent = marca;
            div.addEventListener('mousedown', (e) => {
                e.preventDefault();
                editarSelectMarca.value = marca;
                document.getElementById('editar-selectMarcaValue').value = marca;
                editarMarcaDropdown.classList.add('oculto');
                cargarModelosEditar(marca);
            });
            editarMarcaDropdown.appendChild(div);
        });
    }
    editarMarcaDropdown.classList.remove('oculto');
}

editarSelectMarca.addEventListener('input', () => {
    document.getElementById('editar-selectMarcaValue').value = '';
    const termino = editarSelectMarca.value.toLowerCase().trim();

    const exacta = editarMarcasCache.find(m => m.toLowerCase() === termino);
    if (exacta) {
        editarSelectMarca.value = exacta;
        document.getElementById('editar-selectMarcaValue').value = exacta;
        editarMarcaDropdown.classList.add('oculto');
        cargarModelosEditar(exacta);
        return;
    }

    if (!termino) {
        editarMarcaDropdown.classList.add('oculto');
        return;
    }
    mostrarDropdownMarcasEditar(editarMarcasCache.filter(m => m.toLowerCase().includes(termino)));
});

editarSelectMarca.addEventListener('focus', () => {
    if (editarMarcasCache.length > 0) mostrarDropdownMarcasEditar(editarMarcasCache);
});

editarSelectMarca.addEventListener('blur', () => {
    setTimeout(() => editarMarcaDropdown.classList.add('oculto'), 150);
});

let editarModelosCache = [];
const editarModeloDropdown = document.getElementById('editar-IdBaseDropdown');

function cargarModelosEditar(marca, idBaseSeleccionado) {
    editarSelectModelo.value = '';
    document.getElementById('editar-IdBaseValue').value = '';
    editarModeloDropdown.classList.add('oculto');
    editarSelectModelo.disabled = true;
    editarModelosCache = [];

    if (!marca) return;

    const tipo = editarRegistroActual ? (editarRegistroActual.TipoDispositivo || 'celular') : 'celular';

    fetch(`/obtener-modelos?marca=${encodeURIComponent(marca)}&tipo=${tipo}`)
        .then(res => res.json())
        .then(modelos => {
            editarSelectModelo.disabled = false;
            editarModelosCache = modelos;

            if (idBaseSeleccionado) {
                const modeloSel = modelos.find(m => String(m.IdBase) === String(idBaseSeleccionado));
                if (modeloSel) {
                    editarSelectModelo.value = modeloSel.Modelo;
                    document.getElementById('editar-IdBaseValue').value = modeloSel.IdBase;
                }
            }
        })
        .catch(err => console.error('Error al cargar modelos para edición:', err));
}

function mostrarDropdownModelosEditar(filtrados) {
    editarModeloDropdown.innerHTML = '';
    if (filtrados.length === 0) {
        const div = document.createElement('div');
        div.className = 'combobox-option no-results';
        div.textContent = 'No se encontraron modelos';
        editarModeloDropdown.appendChild(div);
    } else {
        filtrados.forEach(item => {
            const div = document.createElement('div');
            div.className = 'combobox-option';
            div.textContent = item.Modelo;
            div.addEventListener('mousedown', (e) => {
                e.preventDefault();
                editarSelectModelo.value = item.Modelo;
                document.getElementById('editar-IdBaseValue').value = item.IdBase;
                editarModeloDropdown.classList.add('oculto');
            });
            editarModeloDropdown.appendChild(div);
        });
    }
    editarModeloDropdown.classList.remove('oculto');
}

editarSelectModelo.addEventListener('input', () => {
    document.getElementById('editar-IdBaseValue').value = '';
    const termino = editarSelectModelo.value.toLowerCase().trim();

    const exacto = editarModelosCache.find(m => m.Modelo.toLowerCase() === termino);
    if (exacto) {
        editarSelectModelo.value = exacto.Modelo;
        document.getElementById('editar-IdBaseValue').value = exacto.IdBase;
        editarModeloDropdown.classList.add('oculto');
        return;
    }

    if (!termino) {
        editarModeloDropdown.classList.add('oculto');
        return;
    }
    mostrarDropdownModelosEditar(editarModelosCache.filter(m => m.Modelo.toLowerCase().includes(termino)));
});

editarSelectModelo.addEventListener('focus', () => {
    if (editarModelosCache.length > 0 && !editarSelectModelo.disabled) mostrarDropdownModelosEditar(editarModelosCache);
});

editarSelectModelo.addEventListener('blur', () => {
    setTimeout(() => editarModeloDropdown.classList.add('oculto'), 150);
});


// --- Abrir modal de edición ---
function abrirEditar(index) {
    const reg = registrosCache[index];
    if (!reg) return;

    editarRegistroActual = reg;

    document.getElementById('editar-order-id').textContent = `#${String(reg.IdServicio).padStart(5, '0')}`;
    document.getElementById('editar-fecha').textContent = reg.FECHA ? new Date(reg.FECHA).toLocaleString() : '--';
    document.getElementById('editar-idClientes').value = reg.idClientes || '';
    document.getElementById('editar-Clientenombre').value = reg.Clientenombre || '';
    document.getElementById('editar-Correo').value = reg.Correo || '';
    document.getElementById('editar-NumeroTelefono').value = reg.NumeroTelefono || '';

    if (reg.FECHA) {
        const fecha = new Date(reg.FECHA);
        fecha.setMinutes(fecha.getMinutes() - fecha.getTimezoneOffset());
        document.getElementById('editar-FECHA').value = fecha.toISOString().slice(0, 16);
    }

    // Marca y modelo
    editarSelectMarca.value = reg.Marca || '';
    document.getElementById('editar-selectMarcaValue').value = reg.Marca || '';

    // Cargar marcas para el tipo de dispositivo del registro
    const tipoReg = reg.TipoDispositivo || 'celular';
    fetch(`/obtener-marcas?tipo=${tipoReg}`)
        .then(res => res.json())
        .then(marcas => {
            editarMarcasCache = marcas.map(item => item.Marca);
        })
        .catch(err => console.error('Error al cargar marcas para edición:', err));

    cargarModelosEditar(reg.Marca, reg.IdBase);

    document.getElementById('editar-Diagnostico').value = reg.Diagnostico || '';
    document.getElementById('editar-Reparacion').value = reg.Reparacion || '';
    document.getElementById('editar-Precio').value = reg.Precio || '';
    document.getElementById('editar-EstadoGeneral').value = reg.EstadoGeneral || '';

    modalEditarOverlay.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
}

function cerrarEditar() {
    modalEditarOverlay.classList.add('oculto');
    document.body.style.overflow = '';
    editarRegistroActual = null;
    editarMarcaDropdown.classList.add('oculto');
    editarModeloDropdown.classList.add('oculto');
}


btnCerrarEditar.addEventListener('click', cerrarEditar);

modalEditarOverlay.addEventListener('click', (e) => {
    if (e.target === modalEditarOverlay) cerrarEditar();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modalEditarOverlay.classList.contains('oculto')) {
        cerrarEditar();
    }
});

// --- Guardar cambios ---
btnGuardarEditar.addEventListener('click', () => {
    if (!editarRegistroActual) return;

    const marcaValor = editarSelectMarca.value;
    const idBaseValor = document.getElementById('editar-IdBaseValue').value;

    if (!document.getElementById('editar-idClientes').value ||
        !document.getElementById('editar-Clientenombre').value ||
        !marcaValor || !idBaseValor) {
        alert('Por favor completa todos los campos obligatorios (*)');
        return;
    }

    const datosEditados = {
        IdServicio:     editarRegistroActual.IdServicio,
        idClientes:     document.getElementById('editar-idClientes').value,
        Clientenombre:  document.getElementById('editar-Clientenombre').value,
        Correo:         document.getElementById('editar-Correo').value,
        NumeroTelefono: document.getElementById('editar-NumeroTelefono').value,
        FECHA:          document.getElementById('editar-FECHA').value,
        IdBase:         idBaseValor,
        Diagnostico:    document.getElementById('editar-Diagnostico').value,
        Reparacion:     document.getElementById('editar-Reparacion').value,
        Precio:         document.getElementById('editar-Precio').value,
        contrasena:     editarRegistroActual.contrasena,
        TipoBloqueo:    editarRegistroActual.TipoBloqueo,
        EstadoTelefono: editarRegistroActual.EstadoTelefono,
        EstadoGeneral:  document.getElementById('editar-EstadoGeneral').value,
        TipoDispositivo: editarRegistroActual.TipoDispositivo || 'celular'
    };

    fetch('/editar-registro', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datosEditados)
    })
    .then(res => res.json())
    .then(data => {
        alert(data.mensaje);
        if (data.mensaje.includes('éxito')) {
            cerrarEditar();
            cargarRegistros();
        }
    })
    .catch(err => {
        console.error('Error al editar:', err);
        alert('Hubo un error de conexión');
    });
});

// --- Eliminar registro ---
btnEliminarRegistro.addEventListener('click', () => {
    if (!editarRegistroActual) return;

    if (!confirm('¿Estás seguro de que deseas eliminar este registro? Esta acción no se puede deshacer.')) {
        return;
    }

    fetch(`/eliminar-registro/${editarRegistroActual.IdServicio}`, {
        method: 'DELETE'
    })
    .then(res => res.json())
    .then(data => {
        alert(data.mensaje);
        if (data.mensaje.includes('éxito')) {
            cerrarEditar();
            cargarRegistros();
        }
    })
    .catch(err => {
        console.error('Error al eliminar:', err);
        alert('Hubo un error de conexión');
    });
});
