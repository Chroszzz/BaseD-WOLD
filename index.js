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




app.listen(3000, () => {
    console.log('Servidor corriendo en http://localhost:3000');
});
