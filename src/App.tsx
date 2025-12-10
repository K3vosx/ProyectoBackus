// src/App.tsx
import { CompSimuladorBahias } from './Componentes/CompSimuladorBahias'; // Verifica la ruta y las llaves {}
import './App.css';
import { Footer } from './Componentes/Footer';
import { Header } from './Componentes/Header';

function App() {
  return (
 <div className="App" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Header />
      
      {/* El main crece para ocupar el espacio disponible */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <CompSimuladorBahias />
      </main>
      
      <Footer />
    </div>
  );
}

export default App;