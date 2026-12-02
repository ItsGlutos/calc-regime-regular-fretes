import Header from './components/Header';
import Hero from './components/Hero';
import Mechanism from './sections/Mechanism';
import Horizon from './sections/Horizon';
import Proof from './sections/Proof';
import Ready from './sections/Ready';
import Run from './sections/Run';
import Closing from './sections/Closing';
import Footer from './components/Footer';

export default function App() {
  return (
    <>
      <a className="skip" href="#conteudo">
        Ir para o conteúdo
      </a>
      <Header />
      <main id="conteudo">
        <Hero />
        <Mechanism />
        <Horizon />
        <Proof />
        <Ready />
        <Run />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
