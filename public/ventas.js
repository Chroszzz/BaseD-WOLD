// ===========================================================
// Wold Comunicaciones — Lógica del módulo de Ventas
// ===========================================================

// --- 1. REFERENCIAS DEL DOM ---
const productosGrid = document.getElementById('productos-grid');
const busquedaVentas = document.getElementById('busqueda-ventas');
const filtroPrecio = document.getElementById('filtro-precio');
const filtroStock = document.getElementById('filtro-stock');

// Carrito
const carritoVacio = document.getElementById('carrito-vacio');
const carritoContenido = document.getElementById('carrito-contenido');
const carritoItems = document.getElementById('carrito-items');
const carritoTotalMonto = document.getElementById('carrito-total-monto');
const btnFinalizarVenta = document.getElementById('btn-finalizar-venta');

// Caja
const cajaEstado = document.getElementById('caja-estado');
const cajaMonto = document.getElementById('caja-monto');
const btnAbrirCaja = document.getElementById('btn-abrir-caja');
const btnCerrarCaja = document.getElementById('btn-cerrar-caja');
const modalAbrirCajaOverlay = document.getElementById('modal-abrir-caja-overlay');
const btnCerrarModalCaja = document.getElementById('btn-cerrar-modal-caja');
const btnConfirmarApertura = document.getElementById('btn-confirmar-apertura');
const modalCerrarCajaOverlay = document.getElementById('modal-cerrar-caja-overlay');
const btnCerrarModalCierre = document.getElementById('btn-cerrar-modal-cierre');
const btnConfirmarCierre = document.getElementById('btn-confirmar-cierre');
const resumenCierre = document.getElementById('resumen-cierre');

// Ticket
const modalTicketOverlay = document.getElementById('modal-ticket-overlay');
const btnCerrarTicket = document.getElementById('btn-cerrar-ticket');
const btnImprimirTicket = document.getElementById('btn-imprimir-ticket');
const btnNuevaVenta = document.getElementById('btn-nueva-venta');
const ticketContenido = document.getElementById('ticket-contenido');

let productosCache = [];
let carrito = [];
let cajaAbierta = false;
let montoInicialCaja = 0;
let ventasDelDia = [];
let ultimaVenta = null;

// --- 2. CARGAR PRODUCTOS ---
function cargarProductos() {
    fetch('/api/inventario')
        .then(res => res.json())
        .then(productos => {
            productosCache = productos.filter(p => p.StockDisponible > 0);
            renderizarProductos(productosCache);
        })
        .catch(err => console.error('Error al cargar productos:', err));
}

// --- 3. RENDERIZAR TARJETAS DE PRODUCTOS ---
function renderizarProductos(productos) {
    productosGrid.innerHTML = '';

    if (productos.length === 0) {
        productosGrid.innerHTML = '<p style="text-align:center; color: var(--text-muted); padding: 20px;">No hay productos disponibles</p>';
        return;
    }

    productos.forEach(producto => {
        const tarjeta = document.createElement('div');
        tarjeta.className = 'producto-card';
        tarjeta.innerHTML = `
            <div class="producto-card-img">
                <img src="/img/${producto.RutaImagen || 'default.jpg'}" alt="${producto.NombreProducto}" onerror="this.src='/img/default.jpg'">
            </div>
            <div class="producto-card-info">
                <p class="producto-card-nombre">${producto.NombreProducto}</p>
                <p class="producto-card-precio">$${parseFloat(producto.PrecioVenta).toFixed(2)}</p>
                <p class="producto-card-stock">Stock: ${producto.StockDisponible}</p>
            </div>
        `;
        tarjeta.addEventListener('click', () => agregarAlCarrito(producto));
        productosGrid.appendChild(tarjeta);
    });
}

// --- 4. FILTROS EN TIEMPO REAL ---
busquedaVentas.addEventListener('input', aplicarFiltros);
filtroPrecio.addEventListener('input', aplicarFiltros);
filtroStock.addEventListener('input', aplicarFiltros);

function aplicarFiltros() {
    const termino = busquedaVentas.value.toLowerCase().trim();
    const precioMax = parseFloat(filtroPrecio.value) || 0;
    const stockMin = parseInt(filtroStock.value) || 0;

    let filtrados = productosCache.filter(p => {
        let coincide = true;

        if (termino) {
            coincide = (p.NombreProducto && p.NombreProducto.toLowerCase().includes(termino)) ||
                       (p.CodigoBarras && p.CodigoBarras.includes(termino));
        }

        if (precioMax > 0) {
            coincide = coincide && parseFloat(p.PrecioVenta) <= precioMax;
        }

        if (stockMin > 0) {
            coincide = coincide && p.StockDisponible >= stockMin;
        }

        return coincide;
    });

    renderizarProductos(filtrados);
}

// --- 5. CARRITO ---
function agregarAlCarrito(producto) {
    const enCarrito = carrito.find(item => item.IdProducto === producto.IdProducto);

    if (enCarrito) {
        if (enCarrito.cantidad < producto.StockDisponible) {
            enCarrito.cantidad++;
        } else {
            alert('No hay más stock disponible de este producto');
            return;
        }
    } else {
        carrito.push({
            IdProducto: producto.IdProducto,
            NombreProducto: producto.NombreProducto,
            PrecioVenta: parseFloat(producto.PrecioVenta),
            PrecioCompra: parseFloat(producto.PrecioCompra),
            cantidad: 1,
            StockDisponible: producto.StockDisponible
        });
    }

    renderizarCarrito();
}

function renderizarCarrito() {
    if (carrito.length === 0) {
        carritoVacio.classList.remove('oculto');
        carritoContenido.classList.add('oculto');
        return;
    }

    carritoVacio.classList.add('oculto');
    carritoContenido.classList.remove('oculto');

    carritoItems.innerHTML = '';
    let total = 0;

    carrito.forEach((item, index) => {
        const subtotal = item.PrecioVenta * item.cantidad;
        total += subtotal;

        const div = document.createElement('div');
        div.className = 'carrito-item';
        div.innerHTML = `
            <div class="carrito-item-info">
                <span class="carrito-item-nombre">${item.NombreProducto}</span>
                <span class="carrito-item-precio">$${item.PrecioVenta.toFixed(2)} c/u</span>
            </div>
            <div class="carrito-item-controles">
                <button class="btn-cantidad" data-action="restar" data-index="${index}">−</button>
                <span class="carrito-item-cantidad">${item.cantidad}</span>
                <button class="btn-cantidad" data-action="sumar" data-index="${index}">+</button>
                <button class="btn-cantidad btn-quitar" data-action="quitar" data-index="${index}">🗑️</button>
            </div>
            <div class="carrito-item-subtotal">$${subtotal.toFixed(2)}</div>
        `;
        carritoItems.appendChild(div);
    });

    carritoTotalMonto.textContent = '$' + total.toFixed(2);

    document.querySelectorAll('.btn-cantidad').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const action = e.target.dataset.action;
            const index = parseInt(e.target.dataset.index);
            modificarCarrito(action, index);
        });
    });
}

function modificarCarrito(action, index) {
    const item = carrito[index];
    if (!item) return;

    switch (action) {
        case 'sumar':
            if (item.cantidad < item.StockDisponible) {
                item.cantidad++;
            } else {
                alert('No hay más stock disponible');
            }
            break;
        case 'restar':
            if (item.cantidad > 1) {
                item.cantidad--;
            } else {
                carrito.splice(index, 1);
            }
            break;
        case 'quitar':
            carrito.splice(index, 1);
            break;
    }

    renderizarCarrito();
}

// --- 6. FINALIZAR VENTA ---
btnFinalizarVenta.addEventListener('click', () => {
    if (carrito.length === 0) {
        alert('El carrito está vacío');
        return;
    }

    if (!cajaAbierta) {
        alert('Debes abrir la caja antes de registrar una venta');
        return;
    }

    const clienteNombre = document.getElementById('cliente-nombre').value.trim();
    if (!clienteNombre) {
        alert('Debes ingresar el nombre del cliente');
        return;
    }

    const venta = {
        cliente: clienteNombre,
        documento: document.getElementById('cliente-documento').value.trim(),
        garantiaDias: parseInt(document.getElementById('garantia-dias').value) || 0,
        notas: document.getElementById('notas-venta').value.trim(),
        items: carrito.map(item => ({
            IdProducto: item.IdProducto,
            NombreProducto: item.NombreProducto,
            cantidad: item.cantidad,
            PrecioVenta: item.PrecioVenta,
            PrecioCompra: item.PrecioCompra
        })),
        total: carrito.reduce((sum, item) => sum + (item.PrecioVenta * item.cantidad), 0),
        ganancia: carrito.reduce((sum, item) => sum + ((item.PrecioVenta - item.PrecioCompra) * item.cantidad), 0)
    };

    fetch('/api/ventas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(venta)
    })
    .then(res => res.json())
    .then(data => {
        if (data.mensaje.includes('éxito')) {
            ultimaVenta = { ...venta, IdVenta: data.IdVenta, fecha: data.fecha };
            ventasDelDia.push(ultimaVenta);
            mostrarTicket(ultimaVenta);
            limpiarCarrito();
            cargarProductos();
        } else {
            alert(data.mensaje);
        }
    })
    .catch(err => {
        console.error('Error al procesar venta:', err);
        alert('Hubo un error de conexión');
    });
});

function limpiarCarrito() {
    carrito = [];
    renderizarCarrito();
    document.getElementById('cliente-nombre').value = '';
    document.getElementById('cliente-documento').value = '';
    document.getElementById('notas-venta').value = '';
    document.getElementById('garantia-dias').value = 30;
}

// --- 7. MOSTRAR TICKET ---
function mostrarTicket(venta) {
    const fecha = new Date(venta.fecha).toLocaleString();
    let itemsHTML = '';
    venta.items.forEach(item => {
        itemsHTML += `
            <tr>
                <td>${item.NombreProducto}</td>
                <td style="text-align:center;">${item.cantidad}</td>
                <td style="text-align:right;">$${item.PrecioVenta.toFixed(2)}</td>
                <td style="text-align:right;">$${(item.PrecioVenta * item.cantidad).toFixed(2)}</td>
            </tr>
        `;
    });

    ticketContenido.innerHTML = `
        <div style="text-align: center; margin-bottom: 15px;">
            <h3 style="margin: 0;">WOLD COMUNICACIONES</h3>
            <p style="font-size: 11px; margin: 4px 0;">NIT: 1072642600-8</p>
            <p style="font-size: 11px; margin: 4px 0;">Calle 13 #10-110 - Chía, Cundinamarca</p>
            <p style="font-size: 11px; margin: 4px 0;">WoldComunicaciones95@Gmail.com</p>
            <hr style="border: none; border-top: 1px dashed #ccc; margin: 10px 0;">
            <p style="font-size: 12px;"><strong>Ticket #${String(venta.IdVenta).padStart(5, '0')}</strong></p>
            <p style="font-size: 11px;">${fecha}</p>
        </div>
        <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
            <thead>
                <tr style="border-bottom: 1px solid #ccc;">
                    <th style="text-align: left; padding: 4px;">Producto</th>
                    <th style="text-align: center; padding: 4px;">Cant</th>
                    <th style="text-align: right; padding: 4px;">Precio</th>
                    <th style="text-align: right; padding: 4px;">Subtotal</th>
                </tr>
            </thead>
            <tbody>
                ${itemsHTML}
            </tbody>
        </table>
        <hr style="border: none; border-top: 1px dashed #ccc; margin: 10px 0;">
        <div style="text-align: right; font-size: 16px; font-weight: bold;">
            TOTAL: $${venta.total.toFixed(2)}
        </div>
        <hr style="border: none; border-top: 1px dashed #ccc; margin: 10px 0;">
        <div style="font-size: 11px;">
            <p><strong>Cliente:</strong> ${venta.cliente}</p>
            ${venta.documento ? `<p><strong>Documento:</strong> ${venta.documento}</p>` : ''}
            <p><strong>Garantía:</strong> ${venta.garantiaDias} días</p>
            ${venta.notas ? `<p><strong>Notas:</strong> ${venta.notas}</p>` : ''}
        </div>
        <hr style="border: none; border-top: 1px dashed #ccc; margin: 10px 0;">
        <p style="text-align: center; font-size: 11px;">¡Gracias por su compra!</p>
    `;

    modalTicketOverlay.classList.remove('oculto');
}

btnCerrarTicket.addEventListener('click', () => modalTicketOverlay.classList.add('oculto'));
btnNuevaVenta.addEventListener('click', () => modalTicketOverlay.classList.add('oculto'));
modalTicketOverlay.addEventListener('click', (e) => {
    if (e.target === modalTicketOverlay) modalTicketOverlay.classList.add('oculto');
});

// --- 8. IMPRIMIR TICKET ---
btnImprimirTicket.addEventListener('click', () => {
    if (!ultimaVenta) return;

    const win = window.open('', '_blank', 'width=380,height=600');
    win.document.write(`
        <html><head><title>Ticket #${ultimaVenta.IdVenta}</title>
        <style>
            @page { margin: 5px; }
            body { font-family: 'Courier New', monospace; font-size: 12px; width: 300px; margin: 0 auto; }
            h3 { margin: 0; text-align: center; }
            table { width: 100%; border-collapse: collapse; }
            hr { border: none; border-top: 1px dashed #000; }
            .total { text-align: right; font-size: 16px; font-weight: bold; }
        </style></head><body>
        <h3>WOLD COMUNICACIONES</h3>
        <p style="text-align:center; font-size:11px;">NIT: 1072642600-8</p>
        <p style="text-align:center; font-size:11px;">Calle 13 #10-110 - Chía, Cundinamarca</p>
        <p style="text-align:center; font-size:11px;">WoldComunicaciones95@Gmail.com</p>
        <hr>
        <p style="text-align:center;">Ticket #${String(ultimaVenta.IdVenta).padStart(5, '0')}</p>
        <p style="text-align:center; font-size:11px;">${new Date(ultimaVenta.fecha).toLocaleString()}</p>
        <hr>
        <table>
            <thead><tr><th style="text-align:left;">Producto</th><th>Cant</th><th style="text-align:right;">Precio</th><th style="text-align:right;">Subtotal</th></tr></thead>
            <tbody>
                ${ultimaVenta.items.map(item => `<tr><td>${item.NombreProducto}</td><td style="text-align:center;">${item.cantidad}</td><td style="text-align:right;">$${item.PrecioVenta.toFixed(2)}</td><td style="text-align:right;">$${(item.PrecioVenta * item.cantidad).toFixed(2)}</td></tr>`).join('')}
            </tbody>
        </table>
        <hr>
        <p class="total">TOTAL: $${ultimaVenta.total.toFixed(2)}</p>
        <hr>
        <p><strong>Cliente:</strong> ${ultimaVenta.cliente}</p>
        ${ultimaVenta.documento ? `<p><strong>Documento:</strong> ${ultimaVenta.documento}</p>` : ''}
        <p><strong>Garantía:</strong> ${ultimaVenta.garantiaDias} días</p>
        ${ultimaVenta.notas ? `<p><strong>Notas:</strong> ${ultimaVenta.notas}</p>` : ''}
        <hr>
        <p style="text-align:center;">¡Gracias por su compra!</p>
        <script>window.onload = function(){ window.print(); }; window.onafterprint = function(){ window.close(); }; setTimeout(function(){ window.close(); }, 3000);<\/script>
        </body></html>
    `);
    win.document.close();
});

// --- 9. ABRIR CAJA ---
btnAbrirCaja.addEventListener('click', () => {
    modalAbrirCajaOverlay.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
});

btnCerrarModalCaja.addEventListener('click', () => {
    modalAbrirCajaOverlay.classList.add('oculto');
    document.body.style.overflow = '';
});

modalAbrirCajaOverlay.addEventListener('click', (e) => {
    if (e.target === modalAbrirCajaOverlay) {
        modalAbrirCajaOverlay.classList.add('oculto');
        document.body.style.overflow = '';
    }
});

btnConfirmarApertura.addEventListener('click', () => {
    const monto = parseFloat(document.getElementById('monto-inicial').value) || 0;

    fetch('/api/caja/abrir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ montoInicial: monto })
    })
    .then(res => res.json())
    .then(data => {
        if (data.mensaje.includes('éxito')) {
            cajaAbierta = true;
            montoInicialCaja = monto;
            actualizarEstadoCaja();
            modalAbrirCajaOverlay.classList.add('oculto');
            document.body.style.overflow = '';
        } else {
            alert(data.mensaje);
        }
    })
    .catch(err => {
        console.error('Error al abrir caja:', err);
        alert('Hubo un error de conexión');
    });
});

function actualizarEstadoCaja() {
    if (cajaAbierta) {
        cajaEstado.textContent = 'ABIERTA';
        cajaEstado.classList.remove('cerrado');
        cajaEstado.classList.add('abierto');
        btnAbrirCaja.classList.add('oculto');
        btnCerrarCaja.classList.remove('oculto');
        actualizarMontoCaja();
    } else {
        cajaEstado.textContent = 'CERRADA';
        cajaEstado.classList.remove('abierto');
        cajaEstado.classList.add('cerrado');
        btnAbrirCaja.classList.remove('oculto');
        btnCerrarCaja.classList.add('oculto');
        cajaMonto.textContent = '$0.00';
    }
}

function actualizarMontoCaja() {
    const totalVentas = ventasDelDia.reduce((sum, v) => sum + v.total, 0);
    cajaMonto.textContent = '$' + (montoInicialCaja + totalVentas).toFixed(2);
}

// --- 10. CERRAR CAJA ---
btnCerrarCaja.addEventListener('click', () => {
    const totalVentas = ventasDelDia.reduce((sum, v) => sum + v.total, 0);
    const gananciaTotal = ventasDelDia.reduce((sum, v) => sum + v.ganancia, 0);
    const cantidadVentas = ventasDelDia.length;
    const montoFinal = montoInicialCaja + totalVentas;

    resumenCierre.innerHTML = `
        <div class="cierre-resumen">
            <div class="cierre-fila"><span>Monto inicial:</span><span>$${montoInicialCaja.toFixed(2)}</span></div>
            <div class="cierre-fila"><span>Ventas del día:</span><span>${cantidadVentas}</span></div>
            <div class="cierre-fila"><span>Total ventas:</span><span>$${totalVentas.toFixed(2)}</span></div>
            <div class="cierre-fila"><span>Ganancia:</span><span class="cierre-ganancia">$${gananciaTotal.toFixed(2)}</span></div>
            <hr style="border: none; border-top: 1px dashed var(--line); margin: 10px 0;">
            <div class="cierre-fila cierre-total"><span>Monto final en caja:</span><span>$${montoFinal.toFixed(2)}</span></div>
        </div>
    `;

    modalCerrarCajaOverlay.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
});

btnCerrarModalCierre.addEventListener('click', () => {
    modalCerrarCajaOverlay.classList.add('oculto');
    document.body.style.overflow = '';
});

modalCerrarCajaOverlay.addEventListener('click', (e) => {
    if (e.target === modalCerrarCajaOverlay) {
        modalCerrarCajaOverlay.classList.add('oculto');
        document.body.style.overflow = '';
    }
});

btnConfirmarCierre.addEventListener('click', () => {
    const totalVentas = ventasDelDia.reduce((sum, v) => sum + v.total, 0);
    const gananciaTotal = ventasDelDia.reduce((sum, v) => sum + v.ganancia, 0);

    fetch('/api/caja/cerrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            montoInicial: montoInicialCaja,
            totalVentas: totalVentas,
            gananciaTotal: gananciaTotal,
            cantidadVentas: ventasDelDia.length,
            ventas: ventasDelDia
        })
    })
    .then(res => res.json())
    .then(data => {
        if (data.mensaje.includes('éxito')) {
            cajaAbierta = false;
            ventasDelDia = [];
            montoInicialCaja = 0;
            actualizarEstadoCaja();
            modalCerrarCajaOverlay.classList.add('oculto');
            document.body.style.overflow = '';
            alert(data.mensaje);
        } else {
            alert(data.mensaje);
        }
    })
    .catch(err => {
        console.error('Error al cerrar caja:', err);
        alert('Hubo un error de conexión');
    });
});

// --- 11. VERIFICAR ESTADO DE CAJA AL INICIAR ---
function verificarEstadoCaja() {
    fetch('/api/caja/estado')
        .then(res => res.json())
        .then(data => {
            if (data.abierta) {
                cajaAbierta = true;
                montoInicialCaja = data.montoInicial;
                ventasDelDia = data.ventas || [];
                actualizarEstadoCaja();
            }
        })
        .catch(err => console.error('Error al verificar caja:', err));
}

// --- 12. MAYÚSCULAS EN CAMPOS DE TEXTO ---
document.querySelectorAll('input[type="text"], textarea').forEach(input => {
    input.addEventListener('input', () => {
        const pos = input.selectionStart;
        input.value = input.value.toUpperCase();
        input.setSelectionRange(pos, pos);
    });
});

// --- 13. INICIALIZACIÓN ---
cargarProductos();
verificarEstadoCaja();
