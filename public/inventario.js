// ===========================================================
// Wold Comunicaciones — Lógica del módulo de Inventario
// ===========================================================

// --- 1. REFERENCIAS DEL DOM ---
const cuerpoTabla = document.getElementById('cuerpo-tabla-inventario');
const inputBusqueda = document.getElementById('input-busqueda-inventario');
const selectCategoria = document.getElementById('IdCategoria');

// Modal producto (registrar/editar)
const modalProductoOverlay = document.getElementById('modal-producto-overlay');
const btnAbrirModalProducto = document.getElementById('btn-abrir-modal-producto');
const btnCerrarModalProducto = document.getElementById('btn-cerrar-modal-producto');
const btnGuardarProducto = document.getElementById('btn-guardar-producto');
const btnEliminarProducto = document.getElementById('btn-eliminar-producto');
const modalProductoTitulo = document.getElementById('modal-producto-titulo');

// Modal categorías
const modalCategoriasOverlay = document.getElementById('modal-categorias-overlay');
const btnAbrirModalCategorias = document.getElementById('btn-abrir-modal-categorias');
const btnCerrarModalCategorias = document.getElementById('btn-cerrar-modal-categorias');
const btnAgregarCategoria = document.getElementById('btn-agregar-categoria');
const inputNuevaCategoria = document.getElementById('nueva-categoria');
const listaCategoriasDiv = document.getElementById('lista-categorias');

let productoEditando = null;
let inventarioCache = [];
let categoriasCache = [];

// --- 2. CARGAR CATEGORÍAS ---
function cargarCategorias() {
    fetch('/api/categorias')
        .then(res => res.json())
        .then(categorias => {
            categoriasCache = categorias;
            selectCategoria.innerHTML = '<option value="">Selecciona categoría...</option>';
            categorias.forEach(cat => {
                const opt = document.createElement('option');
                opt.value = cat.IdCategoria;
                opt.textContent = cat.NombreCategoria;
                selectCategoria.appendChild(opt);
            });
        })
        .catch(err => console.error('Error al cargar categorías:', err));
}

// --- 3. CARGAR INVENTARIO ---
function cargarInventario() {
    fetch('/api/inventario')
        .then(res => res.json())
        .then(productos => {
            inventarioCache = productos;
            renderizarTabla(productos);
        })
        .catch(err => {
            console.error('Error al cargar inventario:', err);
            cuerpoTabla.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 20px;">Error al cargar datos</td></tr>';
        });
}

// --- 4. RENDERIZAR TABLA ---
function renderizarTabla(productos) {
    cuerpoTabla.innerHTML = '';

    if (productos.length === 0) {
        cuerpoTabla.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 20px; color: var(--text-muted);">No hay productos registrados</td></tr>';
        return;
    }

    productos.forEach(producto => {
        const fila = document.createElement('tr');
        const stockBajo = producto.StockDisponible <= producto.StockMinimo;
        if (stockBajo) fila.classList.add('alerta-stock');

        fila.innerHTML = `
            <td>
                <strong>#${String(producto.IdProducto).padStart(5, '0')}</strong>
                <br><small style="color: var(--text-muted);">${producto.CodigoBarras || '—'}</small>
            </td>
            <td>${producto.NombreProducto || 'N/A'}</td>
            <td>${producto.NombreCategoria || 'Sin categoría'}</td>
            <td class="${stockBajo ? 'stock-bajo' : ''}">
                ${producto.StockDisponible}
                ${stockBajo ? ' <span class="stock-badge">⚠ Bajo</span>' : ''}
            </td>
            <td>$${parseFloat(producto.PrecioVenta).toFixed(2)}</td>
            <td class="acciones-cell">
                <button class="btn-editar-producto" data-id="${producto.IdProducto}" title="Editar">✏️</button>
                <button class="btn-eliminar-producto-tabla" data-id="${producto.IdProducto}" title="Eliminar">🗑️</button>
            </td>
        `;
        cuerpoTabla.appendChild(fila);
    });

    document.querySelectorAll('.btn-editar-producto').forEach(btn => {
        btn.addEventListener('click', () => abrirEditarProducto(parseInt(btn.dataset.id)));
    });
    document.querySelectorAll('.btn-eliminar-producto-tabla').forEach(btn => {
        btn.addEventListener('click', () => eliminarProducto(parseInt(btn.dataset.id)));
    });
}

// --- 5. ABRIR MODAL NUEVO PRODUCTO ---
btnAbrirModalProducto.addEventListener('click', () => {
    productoEditando = null;
    modalProductoTitulo.textContent = 'Nuevo Producto';
    btnEliminarProducto.classList.add('oculto');
    document.getElementById('form-producto').reset();
    document.getElementById('StockDisponible').value = 0;
    document.getElementById('StockMinimo').value = 2;
    document.getElementById('CodigoBarras').value = '';
    modalProductoOverlay.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
});

// --- 6. GUARDAR PRODUCTO (nuevo o editar) ---
btnGuardarProducto.addEventListener('click', () => {
    const datosProducto = {
        NombreProducto:  document.getElementById('NombreProducto').value.trim(),
        IdCategoria:      document.getElementById('IdCategoria').value,
        CodigoBarras:     document.getElementById('CodigoBarras').value.trim(),
        StockDisponible:  parseInt(document.getElementById('StockDisponible').value) || 0,
        StockMinimo:      parseInt(document.getElementById('StockMinimo').value) || 0,
        PrecioCompra:     parseFloat(document.getElementById('PrecioCompra').value) || 0,
        PrecioVenta:      parseFloat(document.getElementById('PrecioVenta').value) || 0,
        RutaImagen:       'default.jpg'
    };

    let formularioValido = true;
    const camposObligatorios = [
        { id: 'NombreProducto', valor: datosProducto.NombreProducto },
        { id: 'IdCategoria', valor: datosProducto.IdCategoria },
        { id: 'PrecioCompra', valor: datosProducto.PrecioCompra },
        { id: 'PrecioVenta', valor: datosProducto.PrecioVenta }
    ];

    camposObligatorios.forEach(campo => {
        const input = document.getElementById(campo.id);
        const contenedor = input.parentElement;
        if (!campo.valor || campo.valor === '' || campo.valor === 0) {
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

    const url = productoEditando
        ? `/api/inventario/${productoEditando.IdProducto}`
        : '/api/inventario';
    const method = productoEditando ? 'PUT' : 'POST';

    fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datosProducto)
    })
    .then(res => res.json())
    .then(data => {
        alert(data.mensaje);
        if (data.mensaje.includes('éxito')) {
            cerrarModalProducto();
            cargarInventario();
        }
    })
    .catch(err => {
        console.error('Error al guardar producto:', err);
        alert('Hubo un error de conexión');
    });
});

// --- 7. CERRAR MODAL PRODUCTO ---
btnCerrarModalProducto.addEventListener('click', cerrarModalProducto);
modalProductoOverlay.addEventListener('click', (e) => {
    if (e.target === modalProductoOverlay) cerrarModalProducto();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (!modalProductoOverlay.classList.contains('oculto')) cerrarModalProducto();
        if (!modalCategoriasOverlay.classList.contains('oculto')) cerrarModalCategorias();
    }
});

function cerrarModalProducto() {
    modalProductoOverlay.classList.add('oculto');
    document.body.style.overflow = '';
    productoEditando = null;
    document.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
    document.querySelectorAll('.error-activo').forEach(el => el.classList.remove('error-activo'));
}

// --- 8. BÚSQUEDA EN TIEMPO REAL ---
inputBusqueda.addEventListener('input', () => {
    const termino = inputBusqueda.value.toLowerCase().trim();
    if (!termino) {
        renderizarTabla(inventarioCache);
        return;
    }
    const filtrados = inventarioCache.filter(p =>
        (p.NombreProducto && p.NombreProducto.toLowerCase().includes(termino)) ||
        (p.CodigoBarras && p.CodigoBarras.includes(termino))
    );
    renderizarTabla(filtrados);
});

// --- 9. EDITAR PRODUCTO ---
function abrirEditarProducto(id) {
    const producto = inventarioCache.find(p => p.IdProducto === id);
    if (!producto) return;
    

    productoEditando = producto;
    modalProductoTitulo.textContent = 'Editar #' + String(producto.IdProducto).padStart(5, '0');
    btnEliminarProducto.classList.remove('oculto');

    document.getElementById('NombreProducto').value = producto.NombreProducto || '';
    document.getElementById('IdCategoria').value = producto.IdCategoria || '';
    document.getElementById('CodigoBarras').value = producto.CodigoBarras || '';
    document.getElementById('StockDisponible').value = producto.StockDisponible || 0;
    document.getElementById('StockMinimo').value = producto.StockMinimo || 0;
    document.getElementById('PrecioCompra').value = producto.PrecioCompra || 0;
    document.getElementById('PrecioVenta').value = producto.PrecioVenta || 0;

    modalProductoOverlay.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
}



// --- 10. ELIMINAR PRODUCTO ---
function eliminarProducto(id) {
    if (!confirm('¿Estás seguro de eliminar este producto del inventario?')) return;
    fetch(`/api/inventario/${id}`, { method: 'DELETE' })
    .then(res => res.json())
    .then(data => {
        alert(data.mensaje);
        if (data.mensaje.includes('éxito')) {
            if (!modalProductoOverlay.classList.contains('oculto')) cerrarModalProducto();
            cargarInventario();
        }
    })
    .catch(err => {
        console.error('Error al eliminar producto:', err);
        alert('Hubo un error de conexión');
    });
}

btnEliminarProducto.addEventListener('click', () => {
    if (productoEditando) eliminarProducto(productoEditando.IdProducto);
});

// --- 11. MODAL CATEGORÍAS ---
btnAbrirModalCategorias.addEventListener('click', () => {
    inputNuevaCategoria.value = '';
    modalCategoriasOverlay.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
    renderizarListaCategorias();
});

btnCerrarModalCategorias.addEventListener('click', cerrarModalCategorias);
modalCategoriasOverlay.addEventListener('click', (e) => {
    if (e.target === modalCategoriasOverlay) cerrarModalCategorias();
});

function cerrarModalCategorias() {
    modalCategoriasOverlay.classList.add('oculto');
    if (modalProductoOverlay.classList.contains('oculto')) {
        document.body.style.overflow = '';
    }
}

function renderizarListaCategorias() {
    listaCategoriasDiv.innerHTML = '';
    if (categoriasCache.length === 0) {
        listaCategoriasDiv.innerHTML = '<p style="text-align:center; color: var(--text-muted); padding: 20px;">No hay categorías registradas</p>';
        return;
    }
    categoriasCache.forEach(cat => {
        const div = document.createElement('div');
        div.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border:1px solid var(--line); border-radius:6px; margin-bottom:8px;';
        div.innerHTML = `
            <span>${cat.NombreCategoria}</span>
            <button class="btn-eliminar-categoria" data-id="${cat.IdCategoria}" title="Eliminar" style="background:transparent; border:1px solid var(--error); color:var(--error); border-radius:5px; padding:4px 10px; cursor:pointer; font-size:12px;">🗑️</button>
        `;
        listaCategoriasDiv.appendChild(div);
    });
    document.querySelectorAll('.btn-eliminar-categoria').forEach(btn => {
        btn.addEventListener('click', () => eliminarCategoria(parseInt(btn.dataset.id)));
    });
}

// --- 12. AGREGAR CATEGORÍA ---
btnAgregarCategoria.addEventListener('click', () => {
    const nombre = inputNuevaCategoria.value.trim();
    if (!nombre) {
        alert('Escribe el nombre de la categoría');
        return;
    }
    fetch('/api/categorias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ NombreCategoria: nombre })
    })
    .then(res => res.json())
    .then(data => {
        if (data.mensaje.includes('éxito')) {
            inputNuevaCategoria.value = '';
            cargarCategorias();
            renderizarListaCategorias();
        } else {
            alert(data.mensaje);
        }
    })
    .catch(err => {
        console.error('Error al agregar categoría:', err);
        alert('Hubo un error de conexión');
    });
});

// --- 13. ELIMINAR CATEGORÍA ---
function eliminarCategoria(id) {
    if (!confirm('¿Eliminar esta categoría? Los productos quedarán sin categoría.')) return;
    fetch(`/api/categorias/${id}`, { method: 'DELETE' })
    .then(res => res.json())
    .then(data => {
        alert(data.mensaje);
        if (data.mensaje.includes('éxito')) {
            cargarCategorias();
            renderizarListaCategorias();
            cargarInventario();
        }
    })
    .catch(err => {
        console.error('Error al eliminar categoría:', err);
        alert('Hubo un error de conexión');
    });
}

// --- 14. MAYÚSCULAS ---
document.querySelectorAll('input[type="text"]').forEach(input => {
    input.addEventListener('input', () => {
        const pos = input.selectionStart;
        input.value = input.value.toUpperCase();
        input.setSelectionRange(pos, pos);
    });
});

// --- 15. INICIALIZACIÓN ---
cargarCategorias();
cargarInventario();
