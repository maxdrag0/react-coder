import { useCallback, useEffect, useMemo, useState } from "react";
import {
  obtenerClientes,
  guardarCliente,
  borrarCliente,
} from "@/services/firebase/clientesFirebase";
import { obtenerUsuarios } from "@/services/firebase/usuariosFirebase";
import { unirContactos, conPedidos, normalizarFicha } from "../contactos";

/*
  La agenda del panel: las cuentas y las fichas en una sola lista, cada una
  con sus pedidos.

  Los pedidos los recibe de afuera —el panel ya los tiene cargados para la
  pestaña de Pedidos— en vez de volver a pedirlos: son la misma lectura, y
  hacerla dos veces cuesta una consulta entera del historial.
*/
export const useContactos = (pedidos = []) => {
  const [usuarios, setUsuarios] = useState([]);
  const [fichas, setFichas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      const [cuentas, agenda] = await Promise.all([
        obtenerUsuarios(),
        obtenerClientes(),
      ]);
      setUsuarios(cuentas);
      setFichas(agenda);
    } catch (e) {
      console.error("No se pudo leer la agenda:", e);
      setError("No se pudieron leer los clientes.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const contactos = useMemo(
    () => conPedidos(unirContactos(usuarios, fichas), pedidos),
    [usuarios, fichas, pedidos],
  );

  /*
    Guardar devuelve el contacto ya armado y no solo el id: quien guarda
    desde el formulario necesita seguir trabajando con esa ficha —abrirle un
    pedido, por ejemplo— y volver a buscarla en la lista recargada es una
    vuelta de más.
  */
  const guardar = async (id, datos) => {
    const ficha = normalizarFicha(datos);
    const guardadoId = await guardarCliente(id, ficha);
    await cargar();
    return { ...ficha, id: guardadoId };
  };

  const borrar = async (id) => {
    await borrarCliente(id);
    await cargar();
  };

  return { contactos, cargando, error, cargar, guardar, borrar };
};
