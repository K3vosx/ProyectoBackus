
export const Footer = () => {
  return (
    <footer style={{
      textAlign: 'center',
      padding: '15px',
      fontSize: '0.8rem',
      color: '#64748b',
      borderTop: '1px solid #e2e8f0',
      marginTop: 'auto', // Esto empuja el footer al fondo si hay poco contenido
      backgroundColor: '#f8fafc'
    }}>
      <p>Anthony Paiva Silva - Asistente Logístico T1 peak season</p>
      <p>CO. Kevin Paiva Silva - Consultor Programador</p>
      <p>Conectado a Supabase (PostgresSQL)</p>
    </footer>
  );
};