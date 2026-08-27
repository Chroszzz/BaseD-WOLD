const express = require('express');
const mysql = require('mysql2');
const path = require('path');

const app = express();
app.use(express.json());

// ===== RUTAS DE PÁGINAS (antes que static!) =====
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'landing.html'));
});

app.get('/app', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/inventario', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'inventario.html'));
});
app.get('/ventas', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'ventas.html'));
});


// ===== Archivos estáticos (CSS, JS, imágenes) =====
app.use(express.static('public', { index: false }));

// ===== BASE DE DATOS =====
const db = mysql.createConnection({
    host: '127.0.0.1',
    user: 'admin',
    password: '8172',
    database: 'hello_mysql'
});

db.connect((err) => {
    if (err) throw err;
    console.log("¡Conectado exitosamente a MariaDB!");
});

// ===========================================================
// OBTENER MARCAS DISTINCT (para el primer dropdown)
// ===========================================================
app.get('/obtener-marcas', (req, res) => {
    const tipo = req.query.tipo || 'celular';
    const sql = "SELECT DISTINCT Marca FROM BaseMarcas WHERE Tipo = ? ORDER BY Marca ASC";

    db.query(sql, [tipo], (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener marcas" });
        }
        res.json(resultados);
    });
});
        
// ===========================================================
// OBTENER MODELOS por MARCA (para el segundo dropdown)
// Recibe ?marca=Samsung por query string
// ===========================================================
app.get('/obtener-modelos', (req, res) => {
    const marca = req.query.marca;
    const tipo = req.query.tipo || 'celular';

    if (!marca) {
        return res.status(400).json({ mensaje: "Falta el parámetro marca" });
    }

    const sql = "SELECT IdBase, Modelo FROM BaseMarcas WHERE Marca = ? AND Tipo = ? ORDER BY Modelo ASC";

    db.query(sql, [marca, tipo], (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener modelos" });
        }
        res.json(resultados);
    });
});

// ===========================================================
// GUARDAR REGISTRO COMPLETO (STWOLD + Clientes en transacción)
// ===========================================================
app.post('/guardar-registro', (req, res) => {
    const {
        idClientes, Clientenombre, Correo, NumeroTelefono, FECHA,
        IdBase, Diagnostico, Reparacion, Precio,
        contrasena, TipoBloqueo,
        EstadoTelefono, EstadoGeneral,
        TipoDispositivo
    } = req.body;


    if (!idClientes || !Clientenombre || !IdBase || !Diagnostico || !Reparacion || !Precio) {
        return res.status(400).json({ mensaje: "Faltan campos obligatorios" });
    }

    let fechaMySQL;
    if (FECHA) {
        fechaMySQL = FECHA.replace('T', ' ') + ':00';
    } else {
        fechaMySQL = new Date().toISOString().slice(0, 19).replace('T', ' ');
    }

    const telefono = NumeroTelefono || '';
    const correo = Correo || null;
    const contraseñaValor = contrasena || null;

    db.beginTransaction((err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al iniciar transacción" });
        }

        // 1. INSERT en STWOLD
        const sqlSTWOLD = `
            INSERT INTO STWOLD (Diagnostico, Reparacion, Precio, contrasena, TipoBloqueo, IdBase, IdClientes, EstadoTelefono, EstadoGeneral, TipoDispositivo, Estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reparar')
        `;
        db.query(sqlSTWOLD, [
            Diagnostico, Reparacion, Precio, contraseñaValor,
            TipoBloqueo || null,
            IdBase, String(idClientes),
            EstadoTelefono || null, EstadoGeneral || null,
            TipoDispositivo || 'celular'
        ], (err, resultSTWOLD) => {
            if (err) {
                return db.rollback(() => {
                    console.error("Error en STWOLD:", err);
                    res.status(500).json({ mensaje: "Error al guardar servicio técnico: " + err.message });
                });
            }

            const IdServicio = resultSTWOLD.insertId;

            // 2. INSERT en Clientes
            const sqlCliente = `
                INSERT INTO Clientes (idClientes, Clientenombre, IdServicio, NumeroTelefono, FECHA, Correo)
                VALUES (?, ?, ?, ?, ?, ?)
            `;

            db.query(sqlCliente, [
                idClientes, Clientenombre, IdServicio, telefono, fechaMySQL, correo
            ], (err, resultCliente) => {
                if (err) {
                    return db.rollback(() => {
                        console.error("Error en Clientes:", err);
                        res.status(500).json({ mensaje: "Error al guardar cliente: " + err.message });
                    });
                }

                db.commit((err) => {
                    if (err) {
                        return db.rollback(() => {
                            console.error("Error al confirmar:", err);
                            res.status(500).json({ mensaje: "Error al confirmar transacción" });
                        });
                    }
                    res.json({ mensaje: "¡Registro guardado con éxito!", IdServicio: IdServicio });
                });
            });
        });
    });
});

// ===========================================================
// OBTENER REGISTROS (JOIN Clientes + STWOLD + BaseMarcas)
// ===========================================================
app.get('/obtener-clientes', (req, res) => {
    const sql = `
        SELECT
            c.idClientes,
            c.Clientenombre,
            c.Correo,
            c.NumeroTelefono,
            c.FECHA,
            s.Diagnostico,
            s.Reparacion,
            s.Precio,
            s.contrasena,
            s.TipoBloqueo,
            s.EstadoTelefono,
            s.EstadoGeneral,
            s.TipoDispositivo,
            s.Estado,
            b.Marca,
            b.Modelo,
            s.IdServicio
        FROM Clientes c
        JOIN STWOLD s ON c.IdServicio = s.IdServicio
        JOIN BaseMarcas b ON s.IdBase = b.IdBase
        ORDER BY c.FECHA DESC
    `;

    db.query(sql, (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener datos" });
        }
        res.json(resultados);
    });
});

// ===== ACTUALIZAR ESTADO DE UN REGISTRO =====
app.post('/actualizar-estado', (req, res) => {
    const { IdServicio, Estado } = req.body;

    if (!IdServicio || !Estado) {
        return res.status(400).json({ mensaje: "Faltan parámetros" });
    }

    const sql = "UPDATE STWOLD SET Estado = ? WHERE IdServicio = ?";

    db.query(sql, [Estado, IdServicio], (err, resultado) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al actualizar estado" });
        }
        res.json({ mensaje: "Estado actualizado" });
    });
});

// ===== AGREGAR NUEVA MARCA/MODELO A BaseMarcas =====
app.post('/agregar-marca', (req, res) => {
    const { Marca, Modelo, Tipo } = req.body;

    if (!Marca || !Modelo) {
        return res.status(400).json({ mensaje: "Faltan la marca o el modelo" });
    }

    const tipoFinal = Tipo || 'celular';

    // Verificar si ya existe esa combinación marca+modelo+tipo
    const sqlCheck = "SELECT IdBase FROM BaseMarcas WHERE Marca = ? AND Modelo = ? AND Tipo = ?";
    db.query(sqlCheck, [Marca, Modelo, tipoFinal], (err, existe) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al verificar marca" });
        }

        if (existe.length > 0) {
            return res.json({ mensaje: "Esa marca y modelo ya existen en la base de datos" });
        }

        const sqlInsert = "INSERT INTO BaseMarcas (Marca, Modelo, Tipo) VALUES (?, ?, ?)";
        db.query(sqlInsert, [Marca, Modelo, tipoFinal], (err, resultado) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ mensaje: "Error al agregar marca" });
            }
            res.json({ mensaje: "¡Marca y modelo agregados con éxito!" });
        });
    });
});
// ===========================================================
// EDITAR REGISTRO COMPLETO
// ===========================================================
app.put('/editar-registro', (req, res) => {
    const {
        IdServicio, idClientes, Clientenombre, Correo, NumeroTelefono, FECHA,
        IdBase, Diagnostico, Reparacion, Precio,
        contrasena, TipoBloqueo,
        EstadoTelefono, EstadoGeneral,
        TipoDispositivo
    } = req.body;

    if (!IdServicio || !idClientes || !Clientenombre || !IdBase) {
        return res.status(400).json({ mensaje: "Faltan campos obligatorios" });
    }

    let fechaMySQL;
    if (FECHA) {
        fechaMySQL = FECHA.replace('T', ' ') + ':00';
    } else {
        fechaMySQL = new Date().toISOString().slice(0, 19).replace('T', ' ');
    }

    db.beginTransaction((err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al iniciar transacción" });
        }

        const sqlSTWOLD = `
            UPDATE STWOLD SET
                Diagnostico = ?, Reparacion = ?, Precio = ?, contrasena = ?, TipoBloqueo = ?,
                IdBase = ?, EstadoTelefono = ?, EstadoGeneral = ?, TipoDispositivo = ?
            WHERE IdServicio = ?
        `;
        db.query(sqlSTWOLD, [
            Diagnostico, Reparacion, Precio, contrasena || null, TipoBloqueo || null,
            IdBase, EstadoTelefono || null, EstadoGeneral || null, TipoDispositivo || 'celular',
            IdServicio
        ], (err) => {
            if (err) {
                return db.rollback(() => {
                    console.error("Error en STWOLD:", err);
                    res.status(500).json({ mensaje: "Error al editar servicio: " + err.message });
                });
            }

            const sqlCliente = `
                UPDATE Clientes SET
                    idClientes = ?, Clientenombre = ?, NumeroTelefono = ?, FECHA = ?, Correo = ?
                WHERE IdServicio = ?
            `;
            db.query(sqlCliente, [
                String(idClientes), Clientenombre, NumeroTelefono || '', fechaMySQL, Correo || null,
                IdServicio
            ], (err) => {
                if (err) {
                    return db.rollback(() => {
                        console.error("Error en Clientes:", err);
                        res.status(500).json({ mensaje: "Error al editar cliente: " + err.message });
                    });
                }

                db.commit((err) => {
                    if (err) {
                        return db.rollback(() => {
                            console.error("Error al confirmar:", err);
                            res.status(500).json({ mensaje: "Error al confirmar transacción" });
                        });
                    }
                    res.json({ mensaje: "¡Registro actualizado con éxito!" });
                });
            });
        });
    });
});

// ===========================================================
// ELIMINAR REGISTRO COMPLETO
// ===========================================================
app.delete('/eliminar-registro/:IdServicio', (req, res) => {
    const IdServicio = req.params.IdServicio;

    if (!IdServicio) {
        return res.status(400).json({ mensaje: "Falta el IdServicio" });
    }

    db.beginTransaction((err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al iniciar transacción" });
        }

        db.query("DELETE FROM Clientes WHERE IdServicio = ?", [IdServicio], (err) => {
            if (err) {
                return db.rollback(() => {
                    console.error("Error al eliminar cliente:", err);
                    res.status(500).json({ mensaje: "Error al eliminar cliente: " + err.message });
                });
            }

            db.query("DELETE FROM STWOLD WHERE IdServicio = ?", [IdServicio], (err) => {
                if (err) {
                    return db.rollback(() => {
                        console.error("Error al eliminar servicio:", err);
                        res.status(500).json({ mensaje: "Error al eliminar servicio: " + err.message });
                    });
                }

                db.commit((err) => {
                    if (err) {
                        return db.rollback(() => {
                            console.error("Error al confirmar:", err);
                            res.status(500).json({ mensaje: "Error al confirmar eliminación" });
                        });
                    }
                    res.json({ mensaje: "Registro eliminado con éxito" });
                });
            });
        });
    });
});


// ===========================================================
// ============ MÓDULO DE INVENTARIO (CRUD) ==================
// ===========================================================

// ===== OBTENER CATEGORÍAS =====
app.get('/api/categorias', (req, res) => {
    const sql = "SELECT IdCategoria, NombreCategoria FROM Categorias ORDER BY NombreCategoria ASC";
    db.query(sql, (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener categorías" });
        }
        res.json(resultados);
    });
});

// ===== CREAR NUEVA CATEGORÍA =====
app.post('/api/categorias', (req, res) => {
    const { NombreCategoria } = req.body;
    if (!NombreCategoria) {
        return res.status(400).json({ mensaje: "Falta el nombre de la categoría" });
    }
    const sqlCheck = "SELECT IdCategoria FROM Categorias WHERE NombreCategoria = ?";
    db.query(sqlCheck, [NombreCategoria], (err, existe) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al verificar categoría" });
        }
        if (existe.length > 0) {
            return res.json({ mensaje: "Esa categoría ya existe" });
        }
        const sqlInsert = "INSERT INTO Categorias (NombreCategoria) VALUES (?)";
        db.query(sqlInsert, [NombreCategoria], (err, resultado) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ mensaje: "Error al crear categoría" });
            }
            res.json({ mensaje: "¡Categoría creada con éxito!", IdCategoria: resultado.insertId });
        });
    });
});


// ===== ELIMINAR CATEGORÍA =====
app.delete('/api/categorias/:id', (req, res) => {
    const id = req.params.id;

    db.query("UPDATE Inventario SET IdCategoria = NULL WHERE IdCategoria = ?", [id], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al desvincular productos" });
        }

        db.query("DELETE FROM Categorias WHERE IdCategoria = ?", [id], (err, resultado) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ mensaje: "Error al eliminar categoría" });
            }
            if (resultado.affectedRows === 0) {
                return res.status(404).json({ mensaje: "Categoría no encontrada" });
            }
            res.json({ mensaje: "Categoría eliminada con éxito" });
        });
    });
});


// ===== OBTENER TODO EL INVENTARIO (con JOIN a Categorias) =====
app.get('/api/inventario', (req, res) => {
    const sql = `
        SELECT
            i.IdProducto, i.IdCategoria, c.NombreCategoria,
            i.CodigoBarras, i.NombreProducto, i.RutaImagen,
            i.StockDisponible, i.StockMinimo,
            i.PrecioCompra, i.PrecioVenta
        FROM Inventario i
        LEFT JOIN Categorias c ON i.IdCategoria = c.IdCategoria
        ORDER BY i.NombreProducto ASC
    `;
    db.query(sql, (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener inventario" });
        }
        res.json(resultados);
    });
});

// ===== OBTENER UN PRODUCTO POR ID =====
app.get('/api/inventario/:id', (req, res) => {
    const sql = `
        SELECT
            i.IdProducto, i.IdCategoria, c.NombreCategoria,
            i.CodigoBarras, i.NombreProducto, i.RutaImagen,
            i.StockDisponible, i.StockMinimo,
            i.PrecioCompra, i.PrecioVenta
        FROM Inventario i
        LEFT JOIN Categorias c ON i.IdCategoria = c.IdCategoria
        WHERE i.IdProducto = ?
    `;
    db.query(sql, [req.params.id], (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener producto" });
        }
        if (resultados.length === 0) {
            return res.status(404).json({ mensaje: "Producto no encontrado" });
        }
        res.json(resultados[0]);
    });
});

// ===== CREAR NUEVO PRODUCTO (con auto-barcode) =====
app.post('/api/inventario', (req, res) => {
    let {
        NombreProducto, IdCategoria, CodigoBarras,
        StockDisponible, StockMinimo,
        PrecioCompra, PrecioVenta,
        RutaImagen
    } = req.body;

    if (!NombreProducto || !PrecioCompra || !PrecioVenta) {
        return res.status(400).json({ mensaje: "Faltan campos obligatorios" });
    }

    if (!CodigoBarras) {
        CodigoBarras = String(Date.now()).slice(-12);
    }

    const sqlCheck = "SELECT IdProducto FROM Inventario WHERE CodigoBarras = ?";
    db.query(sqlCheck, [CodigoBarras], (err, existe) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al verificar código de barras" });
        }
        if (existe.length > 0) {
            if (!req.body.CodigoBarras) {
                CodigoBarras = String(Date.now() + Math.floor(Math.random() * 9999)).slice(-12);
            } else {
                return res.status(409).json({ mensaje: "Ya existe un producto con ese código de barras" });
            }
        }
        insertarProducto();
    });

    function insertarProducto() {
        const sql = `
            INSERT INTO Inventario (IdCategoria, CodigoBarras, NombreProducto, RutaImagen, StockDisponible, StockMinimo, PrecioCompra, PrecioVenta)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        db.query(sql, [
            IdCategoria || null, CodigoBarras, NombreProducto,
            RutaImagen || 'default.jpg', StockDisponible || 0, StockMinimo || 2,
            PrecioCompra, PrecioVenta
        ], (err, resultado) => {
            if (err) {
                console.error("Error al crear producto:", err);
                return res.status(500).json({ mensaje: "Error al crear producto: " + err.message });
            }
            res.json({ mensaje: "¡Producto creado con éxito!", IdProducto: resultado.insertId, CodigoBarras: CodigoBarras });
        });
    }
});

// ===== ACTUALIZAR PRODUCTO =====
app.put('/api/inventario/:id', (req, res) => {
    const id = req.params.id;
    const {
        NombreProducto, IdCategoria, CodigoBarras,
        StockDisponible, StockMinimo,
        PrecioCompra, PrecioVenta
    } = req.body;

    if (!NombreProducto || !PrecioCompra || !PrecioVenta) {
        return res.status(400).json({ mensaje: "Faltan campos obligatorios" });
    }

    if (CodigoBarras) {
        const sqlCheck = "SELECT IdProducto FROM Inventario WHERE CodigoBarras = ? AND IdProducto != ?";
        db.query(sqlCheck, [CodigoBarras, id], (err, existe) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ mensaje: "Error al verificar código de barras" });
            }
            if (existe.length > 0) {
                return res.status(409).json({ mensaje: "Ya existe otro producto con ese código de barras" });
            }
            actualizarProducto();
        });
    } else {
        actualizarProducto();
    }

    function actualizarProducto() {
        const sql = `
            UPDATE Inventario SET
                IdCategoria = ?, CodigoBarras = ?, NombreProducto = ?,
                StockDisponible = ?, StockMinimo = ?,
                PrecioCompra = ?, PrecioVenta = ?
            WHERE IdProducto = ?
        `;
        db.query(sql, [
            IdCategoria || null, CodigoBarras || null, NombreProducto,
            StockDisponible || 0, StockMinimo || 2,
            PrecioCompra, PrecioVenta, id
        ], (err, resultado) => {
            if (err) {
                console.error("Error al actualizar producto:", err);
                return res.status(500).json({ mensaje: "Error al actualizar producto: " + err.message });
            }
            if (resultado.affectedRows === 0) {
                return res.status(404).json({ mensaje: "Producto no encontrado" });
            }
            res.json({ mensaje: "¡Producto actualizado con éxito!" });
        });
    }
});

// ===== ELIMINAR PRODUCTO =====
app.delete('/api/inventario/:id', (req, res) => {
    const id = req.params.id;

    const sqlCheck = "SELECT IdReserva FROM Repuestos_Usados WHERE IdProducto = ?";
    db.query(sqlCheck, [id], (err, usado) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al verificar uso del producto" });
        }
        if (usado.length > 0) {
            return res.status(409).json({ mensaje: "No se puede eliminar: el producto tiene repuestos registrados en reparaciones" });
        }

        db.query("DELETE FROM Repuestos_Compatibles WHERE IdProducto = ?", [id], (err) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ mensaje: "Error al eliminar compatibilidades" });
            }
            db.query("DELETE FROM Inventario WHERE IdProducto = ?", [id], (err, resultado) => {
                if (err) {
                    console.error(err);
                    return res.status(500).json({ mensaje: "Error al eliminar producto: " + err.message });
                }
                if (resultado.affectedRows === 0) {
                    return res.status(404).json({ mensaje: "Producto no encontrado" });
                }
                res.json({ mensaje: "Producto eliminado con éxito" });
            });
        });
    });
});

// ===== OBTENER MODELOS COMPATIBLES CON UN PRODUCTO =====
app.get('/api/inventario/:id/compatible', (req, res) => {
    const sql = `
        SELECT b.IdBase, b.Marca, b.Modelo
        FROM Repuestos_Compatibles r
        JOIN BaseMarcas b ON r.IdBase = b.IdBase
        WHERE r.IdProducto = ?
        ORDER BY b.Marca, b.Modelo
    `;
    db.query(sql, [req.params.id], (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener compatibilidades" });
        }
        res.json(resultados);
    });
});

// ===== AGREGAR COMPATIBILIDAD =====
app.post('/api/inventario/:id/compatible', (req, res) => {
    const { IdBase } = req.body;
    if (!IdBase) {
        return res.status(400).json({ mensaje: "Falta el IdBase del modelo" });
    }
    const sql = "INSERT IGNORE INTO Repuestos_Compatibles (IdProducto, IdBase) VALUES (?, ?)";
    db.query(sql, [req.params.id, IdBase], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al agregar compatibilidad" });
        }
        res.json({ mensaje: "Compatibilidad agregada con éxito" });
    });
});

// ===== ELIMINAR COMPATIBILIDAD =====
app.delete('/api/inventario/:id/compatible/:idBase', (req, res) => {
    const sql = "DELETE FROM Repuestos_Compatibles WHERE IdProducto = ? AND IdBase = ?";
    db.query(sql, [req.params.id, req.params.idBase], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al eliminar compatibilidad" });
        }
        res.json({ mensaje: "Compatibilidad eliminada con éxito" });
    });
});

// ===== REGISTRAR REPUESTO USADO EN UNA REPARACIÓN =====
app.post('/api/used-parts', (req, res) => {
    const { IdServicio, IdProducto, Cantidad } = req.body;
    if (!IdServicio || !IdProducto) {
        return res.status(400).json({ mensaje: "Faltan IdServicio o IdProducto" });
    }
    const cantidad = Cantidad || 1;

    db.beginTransaction((err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al iniciar transacción" });
        }
        const sqlInsert = `
            INSERT INTO Repuestos_Usados (IdServicio, IdProducto, Cantidad, Estado)
            VALUES (?, ?, ?, 'Reservado')
        `;
        db.query(sqlInsert, [IdServicio, IdProducto, cantidad], (err, result) => {
            if (err) {
                return db.rollback(() => {
                    console.error("Error en Repuestos_Usados:", err);
                    res.status(500).json({ mensaje: "Error al registrar repuesto: " + err.message });
                });
            }
            const sqlUpdate = "UPDATE Inventario SET StockDisponible = StockDisponible - ? WHERE IdProducto = ?";
            db.query(sqlUpdate, [cantidad, IdProducto], (err) => {
                if (err) {
                    return db.rollback(() => {
                        console.error("Error al descontar stock:", err);
                        res.status(500).json({ mensaje: "Error al descontar stock: " + err.message });
                    });
                }
                db.commit((err) => {
                    if (err) {
                        return db.rollback(() => {
                            res.status(500).json({ mensaje: "Error al confirmar transacción" });
                        });
                    }
                    res.json({ mensaje: "Repuesto registrado con éxito", IdReserva: result.insertId });
                });
            });
        });
    });
});

// ===== OBTENER REPUESTOS DE UNA REPARACIÓN =====
app.get('/api/used-parts/:serviceId', (req, res) => {
    const sql = `
        SELECT
            r.IdReserva, r.IdProducto, i.NombreProducto,
            r.Cantidad, r.Estado, i.PrecioVenta
        FROM Repuestos_Usados r
        JOIN Inventario i ON r.IdProducto = i.IdProducto
        WHERE r.IdServicio = ?
        ORDER BY r.IdReserva DESC
    `;
    db.query(sql, [req.params.serviceId], (err, resultados) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al obtener repuestos" });
        }
        res.json(resultados);
    });
});

// ===== CAMBIAR ESTADO DE UN REPUESTO =====
app.put('/api/used-parts/:reservationId/status', (req, res) => {
    const { Estado } = req.body;
    if (!Estado || !['Reservado', 'Instalado', 'Cancelado'].includes(Estado)) {
        return res.status(400).json({ mensaje: "Estado inválido. Use: Reservado, Instalado o Cancelado" });
    }

    db.beginTransaction((err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ mensaje: "Error al iniciar transacción" });
        }

        if (Estado === 'Cancelado') {
            const sqlGet = "SELECT IdProducto, Cantidad, Estado FROM Repuestos_Usados WHERE IdReserva = ?";
            db.query(sqlGet, [req.params.reservationId], (err, rows) => {
                if (err || rows.length === 0) {
                    return db.rollback(() => {
                        res.status(500).json({ mensaje: "Error al obtener repuesto" });
                    });
                }
                const repuesto = rows[0];
                if (repuesto.Estado !== 'Cancelado') {
                    const sqlRestore = "UPDATE Inventario SET StockDisponible = StockDisponible + ? WHERE IdProducto = ?";
                    db.query(sqlRestore, [repuesto.Cantidad, repuesto.IdProducto], (err) => {
                        if (err) {
                            return db.rollback(() => {
                                res.status(500).json({ mensaje: "Error al restaurar stock" });
                            });
                        }
                        actualizarEstado();
                    });
                } else {
                    actualizarEstado();
                }
            });
        } else {
            actualizarEstado();
        }

        function actualizarEstado() {
            const sql = "UPDATE Repuestos_Usados SET Estado = ? WHERE IdReserva = ?";
            db.query(sql, [Estado, req.params.reservationId], (err, resultado) => {
                if (err) {
                    return db.rollback(() => {
                        console.error(err);
                        res.status(500).json({ mensaje: "Error al actualizar estado" });
                    });
                }
                if (resultado.affectedRows === 0) {
                    return db.rollback(() => {
                        res.status(404).json({ mensaje: "Reserva no encontrada" });
                    });
                }
                db.commit((err) => {
                    if (err) {
                        return db.rollback(() => {
                            res.status(500).json({ mensaje: "Error al confirmar" });
                        });
                    }
                    res.json({ mensaje: "Estado actualizado con éxito" });
                });
            });
        }
    });
});




app.listen(3000, () => {
    console.log('Servidor corriendo en http://localhost:3000');
});
