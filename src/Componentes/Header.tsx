
export const Header = () => {
  return (
    <header style={styles.header}>
      <div style={styles.brand}>
        <span style={styles.logoIcon}>🚛</span>
        <div>
          <h1 style={styles.title}>Sistema de Gestión Bahías</h1>
          <small style={styles.subtitle}>Control de camiones y asignación de de Bahías </small>
        </div>
      </div>
      <div style={styles.user}>
        <span style={styles.badge}>🟢 En línea</span>
        <span style={{fontWeight: 'bold'}}>Simulador de asignación</span>
      </div>
    </header>
  );
};

const styles = {
  header: {
    backgroundColor: '#1e293b', // Azul oscuro corporativo
    color: 'white',
    padding: '10px 20px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
    zIndex: 10
  },
  brand: { display: 'flex', alignItems: 'center', gap: '15px' },
  logoIcon: { fontSize: '2rem' },
  title: { margin: 0, fontSize: '1.2rem', fontWeight: 600 },
  subtitle: { opacity: 0.8, fontSize: '0.8rem' },
  user: { display: 'flex', flexDirection: 'column' as 'column', alignItems: 'flex-end', fontSize: '0.9rem' },
  badge: { fontSize: '0.7rem', color: '#4ade80', marginBottom: '2px' }
};