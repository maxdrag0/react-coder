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
