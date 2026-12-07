import { Routes, Route } from "react-router-dom";
import "@/App.css";
import NavBar from "@/components/NavBar/NavBar";
import Home from "@/pages/Home/Home";
import Products from "@/pages/Products/Products";
import Carrito from "@/pages/Carrito/Carrito";
import Contact from "@/pages/Contact/Contact";
import ProductDetail from "@/pages/ProductDetails/ProductDetails";
import NotFound from "./pages/NotFound/NotFound";
import Login from "./pages/Auth/Login";
import Register from "./pages/Auth/Register";
import AccionMail from "./pages/Auth/AccionMail";
import Profile from "./pages/Profile/Profile";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import GestionarPedido from "./pages/Admin/GestionarPedido";
import ProtectedRoute from "@/components/ProtectedRoute/ProtectedRoute";
import BottomNav from "@/components/BottomNav/BottomNav";
import Footer from "@/components/Footer/Footer";
import ScrollArriba from "@/components/ScrollArriba/ScrollArriba";

function App() {
  return (
    <>
      {/* Sube al principio al cambiar de pagina: sin esto, entrar a un
          producto despues de bajar el catalogo abria la ficha en el pie. */}
      <ScrollArriba />
      <NavBar />
      <main className="page-container">
        <Routes>
          <Route path="" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:category" element={<Products />} />
          <Route path="/product/:codigo" element={<ProductDetail />} />
          <Route path="/carrito" element={<Carrito />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {/*
            A donde llegan los links de los mails de Firebase: verificar la
            dirección y recuperar la contraseña.

            SIN PROTEGER, a propósito: quien hace clic en el mail puede no
            tener sesión en ese navegador, y es justo el caso de alguien
            que está recuperando la contraseña.
          */}
          <Route path="/auth/accion" element={<AccionMail />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<Profile />} />
          </Route>

          <Route element={<ProtectedRoute requireAdmin />}>
            <Route path="/admin" element={<AdminDashboard />} />
            {/* El pedido va en la URL: recargar la pantalla o guardar el
                link tienen que seguir funcionando. */}
            <Route path="/admin/pedido/:id" element={<GestionarPedido />} />
          </Route>

          <Route path="/*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <BottomNav />
    </>
  );
}

export default App;
