import { useCallback, useEffect, useMemo, useState } from "react";
import {
  obtenerClientes,
  guardarCliente,
  borrarCliente,
} from "@/services/firebase/clientesFirebase";
import { obtenerUsuarios } from "@/services/firebase/usuariosFirebase";
import { mensajeDeError } from "@/utils/errorFirestore";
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

  /*
    LAS DOS LECTURAS SON INDEPENDIENTES, y eso no es un detalle.

    Con Promise.all, una sola que fallara dejaba la pantalla VACÍA: si las
    fichas no se podían leer, tampoco se veían las cuentas registradas, que
    no tienen nada que ver. Pasó de verdad —la colección `clientes` existía
    en el código antes que su regla en producción, y Firestore niega por
    defecto lo que no tiene regla— y el síntoma era una agenda vacía sin
    explicación.

    Ahora cada lado entra por su cuenta y lo que falló se avisa, nombrando
    qué parte falta.
  */
  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");

    const [cuentas, agenda] = await Promise.allSettled([
      obtenerUsuarios(),
      obtenerClientes(),
    ]);

    if (cuentas.status === "fulfilled") setUsuarios(cuentas.value);
    if (agenda.status === "fulfilled") setFichas(agenda.value);

    const fallaron = [];
    if (cuentas.status === "rejected") {
      console.error("No se pudieron leer las cuentas:", cuentas.reason);
      fallaron.push("las cuentas registradas");
    }
    if (agenda.status === "rejected") {
      console.error("No se pudieron leer las fichas:", agenda.reason);
      fallaron.push("las fichas cargadas a mano");
    }

    if (fallaron.length > 0) {
      const motivo = mensajeDeError(
        (cuentas.reason ?? agenda.reason),
        "No se pudieron leer",
      );
      setError(`No se pudieron leer ${fallaron.join(" ni ")}. ${motivo}`);
    }

    setCargando(false);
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
