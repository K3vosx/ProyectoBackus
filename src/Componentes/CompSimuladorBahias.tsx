import { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { Container, Row, Col, Card, Button, Badge, ProgressBar, Alert, Navbar, Nav, Modal, Form } from 'react-bootstrap';

// --- A. CONFIGURACIÓN ESTÁTICA ---
const NOMBRES_TIPO_CAMION: any = {
    'P': 'Plataforma', 'J': 'Jumbo', 'B': 'Bi-tren', 'T': 'Tolva', 'O': 'Otros'
};

const BAHIAS_CONFIG: any = {
    'b0.1': { nombre: 'Bahía 0.1', camionesPermitidos: ['P', 'J', 'B', 'T', 'O'], tareas: { 'D': ['Fardos', 'Envases', 'CPC', 'PH', 'MIXD'], 'C': [] } },
    'b0.2': { nombre: 'Bahía 0.2', camionesPermitidos: ['P', 'J', 'B', 'T', 'O'], tareas: { 'D': ['Fardos', 'Envases', 'CPC', 'PH', 'MIXD'], 'C': [] } },
    'b1':   { nombre: 'Bahía 1',   camionesPermitidos: ['P', 'J', 'B', 'T', 'O'], tareas: { 'D': ['Fardos', 'Envases', 'CPC', 'PH', 'MIXD'], 'C': [] } },
    'b2':   { nombre: 'Bahía 2',   camionesPermitidos: ['P'], tareas: { 'D': ['PP'], 'C': ['PP'] } },
    'b3':   { nombre: 'Bahía 3',   camionesPermitidos: ['P', 'J', 'B', 'O'], tareas: { 'D': ['PT', 'MIXD'], 'C': ['PP', 'PT', 'MIXC'] } },
    'b4':   { nombre: 'Bahía 4',   camionesPermitidos: ['P', 'J', 'B', 'O'], tareas: { 'D': ['PT', 'MIXD'], 'C': ['PP', 'PT', 'MIXC'] } },
    'b5':   { nombre: 'Bahía 5',   camionesPermitidos: ['P', 'J', 'B', 'O'], tareas: { 'D': ['PT', 'MIXD'], 'C': ['PP', 'PT', 'MIXC'] } },
    'b10':  { nombre: 'Bahía 10',  camionesPermitidos: ['P'], alerta: '¡ATENCIÓN! Coordina con T2.', tareas: { 'D': ['PT', 'PP', 'MIXD'], 'C': ['PP', 'PT', 'MIXC'] } },
    'b12':  { nombre: 'Bahía 12',  camionesPermitidos: ['P'], alerta: '¡ATENCIÓN! Coordina con T2.', tareas: { 'D': ['PT', 'PP', 'MIXD'], 'C': ['PP', 'PT', 'MIXC'] } },
    'b14':  { nombre: 'Bahía 14',  camionesPermitidos: ['P', 'J', 'B', 'O'], tareas: { 'D': ['PT', 'MIXD'], 'C': ['PP', 'PT', 'MIXC', 'ENVLT'] } }
};

export const CompSimuladorBahias = () => {
    // --- ESTADOS ---
    const [cola, setCola] = useState<any[]>([]);
    const [enProceso, setEnProceso] = useState<any>({});
    const [simulacionActiva, setSimulacionActiva] = useState(false);
    
    // Configuración y Reporte
    const [showConfig, setShowConfig] = useState(false); 
    const [showReport, setShowReport] = useState(false); 
    
    const [config, setConfig] = useState({
        modo: 'simulacion', 
        tiempoAmarillo: 10,
        tiempoRojo: 20
    });

    const [stats, setStats] = useState({
        procesadosVerdes: 0, 
        procesadosRojos: 0,  
        total: 0
    });

    // UI
    const [toasts, setToasts] = useState<any[]>([]);
    const [modoOscuro, setModoOscuro] = useState(false);
    const [consejosActivos, setConsejosActivos] = useState(false);
    const [camionArrastrando, setCamionArrastrando] = useState<any>(null);

    const placasIngresadas = useRef(new Set());

    // --- HELPER COLORES ---
    const getVariant = (operacion: string) => operacion === 'C' ? 'primary' : 'success';

    // --- NOTIFICACIONES ---
    const agregarNotificacion = (msg: string, tipo: 'info' | 'success' | 'error' | 'warning' = 'info') => {
        const id = Date.now() + Math.random();
        const variant = tipo === 'error' ? 'danger' : tipo;
        setToasts(prev => [...prev, { id, msg, variant }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
    };

    // --- TEMPORIZADOR Y COLORES DE COLA ---
    useEffect(() => {
        let interval: any;
        if (simulacionActiva) {
            interval = setInterval(() => {
                setCola(prevCola => prevCola.map(c => {
                    const esperaMs = Date.now() - c.tiempoLlegadaCola;
                    const esperaSeg = esperaMs / 1000;
                    const factor = config.modo === 'real' ? 60 : 1; 
                    
                    let nuevoEstado = 'verde';
                    if (esperaSeg > (config.tiempoRojo * factor)) {
                        nuevoEstado = 'rojo';
                    } else if (esperaSeg > (config.tiempoAmarillo * factor)) {
                        nuevoEstado = 'amarillo';
                    }
                    
                    if (nuevoEstado !== c.estadoAlerta) {
                        const maxAlerta = nuevoEstado === 'rojo' ? 'rojo' : c.maxAlertaReached;
                        return { ...c, estadoAlerta: nuevoEstado, maxAlertaReached: maxAlerta };
                    }
                    return { ...c }; // Retornamos copia para forzar re-render del contador
                }));
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [simulacionActiva, config]);

    // --- CARGA DE DATOS ---
    useEffect(() => {
        if (!simulacionActiva) return;
        
        const fetchInicial = async () => {
            const { data } = await supabase.from('Simulador_n8n').select('*').order('id', { ascending: false }).limit(20);
            if (data) procesarNuevosCamiones(data);
        };
        fetchInicial();

        const channel = supabase.channel('cambios_camiones')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'Simulador_n8n' }, 
                (payload) => { 
                    agregarNotificacion(`Nuevo arribo: ${payload.new.tracto}`, 'info'); 
                    procesarNuevosCamiones([payload.new]); 
                })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [simulacionActiva]);

    const procesarNuevosCamiones = (datosCrudos: any[]) => {
        const nuevos = datosCrudos.filter((d: any) => d.tracto && !placasIngresadas.current.has(d.tracto));
        if (nuevos.length > 0) {
            const listos = nuevos.map((d: any) => {
                placasIngresadas.current.add(d.tracto);
                let tipoCodigo = 'O'; 
                const tipoStr = d.tipo_unidad ? d.tipo_unidad.toUpperCase() : '';
                if (tipoStr.includes('PLAT')) tipoCodigo = 'P';
                else if (tipoStr.includes('JUMB')) tipoCodigo = 'J';
                else if (tipoStr.includes('BIT')) tipoCodigo = 'B';
                else if (tipoStr.includes('TOLV')) tipoCodigo = 'T';
                
                const opStr = d.operacion ? d.operacion.toUpperCase() : 'D';
                const esCarga = opStr.startsWith('C');
                
                return {
                    id: `truck-${d.tracto}-${Date.now()}`,
                    placa: d.tracto,
                    frotcom: d.frotcom, 
                    propietario: d.propietario || 'Tercero',
                    fecha: d.fecha, 
                    hora: d.hora_llegada,
                    tipoOriginal: d.tipo_unidad || 'Desconocido',
                    tipoCodigo: tipoCodigo,
                    operacionCodigo: esCarga ? 'C' : 'D',
                    producto: esCarga ? d.tipo_carga : d.tipo_descarga || 'Varios',
                    inicio: Date.now(),
                    tiempoLlegadaCola: Date.now(),
                    estadoAlerta: 'verde', 
                    maxAlertaReached: 'verde' 
                };
            });
            setCola(prev => [...prev, ...listos]);
        }
    };

    // --- VALIDACIONES ---
    const validarAsignacion = (camion: any, bahiaId: string, reportarError = false) => {
        const bay = BAHIAS_CONFIG[bahiaId];
        if (enProceso[bahiaId]) { if (reportarError) return "Ocupada"; return false; }
        if (!bay.camionesPermitidos.includes(camion.tipoCodigo)) { if (reportarError) return "Tipo camión incorrecto"; return false; }
        
        const tarea = camion.operacionCodigo; 
        const productosPermitidos = bay.tareas[tarea];
        if (!productosPermitidos?.length) { if (reportarError) return "Operación no permitida"; return false; }
        
        const permitido = productosPermitidos.some((p: string) => camion.producto.toUpperCase().includes(p.toUpperCase()) || p === 'MIXD' || p === 'MIXC');
        if (!permitido) { if (reportarError) return "Producto no admitido"; return false; }
        return true;
    };

    // --- MANEJO SIMULACIÓN ---
    const handleStartClick = () => {
        if (!simulacionActiva) setShowConfig(true); 
        else handleStopSimulation(); 
    };

    const confirmStartSimulation = () => {
        setShowConfig(false);
        setSimulacionActiva(true);
        setStats({ procesadosVerdes: 0, procesadosRojos: 0, total: 0 });
        setCola([]); 
        placasIngresadas.current.clear();
        agregarNotificacion("Simulación iniciada", "success");
    };

    const handleStopSimulation = () => {
        setSimulacionActiva(false);
        setShowReport(true); 
    };

    // --- DRAG AND DROP ---
    const handleDragStart = (e: any, camion: any) => {
        if (!simulacionActiva) return;
        e.dataTransfer.setData("truckId", camion.id);
        setCamionArrastrando(camion);
    };

    const handleDrop = (e: any, bahiaId: string) => {
        e.preventDefault();
        setCamionArrastrando(null);
        const truckId = e.dataTransfer.getData("truckId");
        const camion = cola.find(c => c.id === truckId);
        if (!camion) return;

        const resultado = validarAsignacion(camion, bahiaId, true);
        if (resultado === true) {
            const bay = BAHIAS_CONFIG[bahiaId];
            if (bay.alerta && !window.confirm(bay.alerta)) return;

            setCola(prev => prev.filter(c => c.id !== truckId));
            
            setStats(prev => ({
                ...prev,
                total: prev.total + 1,
                procesadosRojos: prev.procesadosRojos + (camion.maxAlertaReached === 'rojo' ? 1 : 0),
                procesadosVerdes: prev.procesadosVerdes + (camion.maxAlertaReached !== 'rojo' ? 1 : 0)
            }));

            const factorDuracion = config.modo === 'real' ? 60000 : 1000;
            const duracion = 8 * factorDuracion; 

            setEnProceso((prev: any) => ({ ...prev, [bahiaId]: { ...camion, duracionTotal: duracion } }));
            
            setTimeout(() => {
                setEnProceso((prev: any) => { const c = { ...prev }; delete c[bahiaId]; return c; });
                agregarNotificacion(`Finalizado: ${camion.placa}`, "success");
            }, duracion);
        } else {
            agregarNotificacion(resultado as string, "error");
        }
    };

    // --- ESTILOS DINÁMICOS ---
    const getCardColorStyles = (estado: string) => {
        if (estado === 'rojo') return { borderLeft: '6px solid #dc3545', backgroundColor: modoOscuro ? '#3c0f13' : '#fff5f5' };
        if (estado === 'amarillo') return { borderLeft: '6px solid #ffc107', backgroundColor: modoOscuro ? '#3d330f' : '#fffbf0' };
        return { borderLeft: '6px solid #198754', backgroundColor: modoOscuro ? '#2b3035' : '#ffffff' }; 
    };

    const textColorClass = modoOscuro ? 'text-white' : 'text-dark';
    const textMutedClass = modoOscuro ? 'text-white-50' : 'text-muted';

    return (
        <div className={modoOscuro ? 'bg-dark text-white min-vh-100' : 'bg-light min-vh-100'}>
            
            <Navbar bg={modoOscuro ? 'dark' : 'white'} variant={modoOscuro ? 'dark' : 'light'} className="shadow-sm mb-4 px-4">
                <Navbar.Brand href="#home">🚚 Gestión de Patio</Navbar.Brand>
                <Nav className="ms-auto gap-2">
                    <Button 
                        variant={simulacionActiva ? "danger" : "success"} 
                        onClick={handleStartClick}>
                        {simulacionActiva ? '⏹ Detener & Reporte' : '▶ Configurar e Iniciar'}
                    </Button>
                    <Button variant="outline-secondary" onClick={() => setModoOscuro(!modoOscuro)}>
                        {modoOscuro ? '☀' : '🌙'}
                    </Button>
                    <Button 
                        variant={consejosActivos ? "primary" : "outline-primary"}
                        onClick={() => setConsejosActivos(!consejosActivos)}>
                        💡 Ayuda
                    </Button>
                </Nav>
            </Navbar>

            <Container fluid className="px-4">
                <Row>
                    {/* COLUMNA IZQUIERDA: COLA */}
                    <Col md={3} className="mb-4">
                        <Card className={`h-100 shadow-sm ${modoOscuro ? 'bg-secondary text-white' : ''}`}>
                            <Card.Header className="d-flex justify-content-between align-items-center">
                                <h5 className="m-0">Arribos ({cola.length})</h5>
                            </Card.Header>
                            <Card.Body style={{maxHeight: '80vh', overflowY: 'auto'}}>
                                {cola.length === 0 && <p className={`text-center mt-3 ${textMutedClass}`}>Sin unidades...</p>}
                                
                                {cola.map(c => (
                                    <Card 
                                        key={c.id} 
                                        draggable={simulacionActiva}
                                        onDragStart={(e) => handleDragStart(e, c)}
                                        onDragEnd={() => setCamionArrastrando(null)}
                                        className={`mb-3 ${modoOscuro ? 'text-white border-secondary' : ''}`}
                                        style={{
                                            cursor: 'grab', 
                                            ...getCardColorStyles(c.estadoAlerta),
                                            transition: 'background-color 0.5s ease'
                                        }}
                                    >
                                        <Card.Body className="p-2">
                                            {/* CABECERA: PLACA y GPS */}
                                            <div className="d-flex justify-content-between mb-2 pb-1 border-bottom border-light">
                                                <strong style={{fontSize: '1.2em'}}>{c.placa}</strong>
                                                {c.frotcom && (
                                                    <Badge bg="info" text="dark">GPS {c.frotcom !== 'SI' ? c.frotcom : ''}</Badge>
                                                )}
                                            </div>

                                            {/* OPERACIÓN y TIPO UNIDAD */}
                                            <div className="d-flex justify-content-between align-items-center mb-2">
                                                <Badge bg={getVariant(c.operacionCodigo)}>
                                                    {c.operacionCodigo === 'C' ? 'CARGA' : 'DESCARGA'}
                                                </Badge>
                                                <small className="fw-bold">{c.tipoOriginal}</small>
                                            </div>

                                            {/* PRODUCTO y EMPRESA */}
                                            <div className="mb-1 text-truncate" title={c.producto}>
                                                📦 <strong>Prod:</strong> {c.producto}
                                            </div>
                                            <div className={`small mb-1 text-truncate ${textMutedClass}`}>
                                                🏢 <strong>Empresa:</strong> {c.propietario}
                                            </div>

                                            {/* FOOTER: FECHA/HORA y TIEMPO */}
                                            <div className={`d-flex justify-content-between align-items-end mt-2 pt-2 border-top ${modoOscuro?'border-secondary':''}`}>
                                                <div style={{fontSize: '0.75em', lineHeight:'1.2'}}>
                                                    <div>📅 {c.fecha}</div>
                                                    <div>🕒 {c.hora}</div>
                                                </div>
                                                <small className="fw-bold" style={{fontSize:'0.9em'}}>
                                                    ⏱ {Math.floor((Date.now()-c.tiempoLlegadaCola)/1000)}s
                                                </small>
                                            </div>
                                        </Card.Body>
                                    </Card>
                                ))}
                            </Card.Body>
                        </Card>
                    </Col>

                    {/* COLUMNA DERECHA: BAHÍAS */}
                    <Col md={9}>
                        <Row xs={1} md={2} lg={3} xl={4} className="g-3">
                            {Object.keys(BAHIAS_CONFIG).map(bahiaId => {
                                const bay = BAHIAS_CONFIG[bahiaId];
                                const camion = enProceso[bahiaId];
                                const ocupada = !!camion;

                                // LÓGICA DE COLOR DRAG & DROP
                                let cardStyle: any = {}; 
                                let cardClassName = `h-100 shadow-sm ${modoOscuro ? 'bg-dark text-white border-secondary' : ''}`;
                                
                                if (camionArrastrando && !ocupada) {
                                    const esValido = validarAsignacion(camionArrastrando, bahiaId);
                                    if (esValido) {
                                        cardStyle = { backgroundColor: modoOscuro ? '#145c32' : '#d1e7dd', borderColor: '#198754' };
                                        cardClassName = `h-100 shadow-sm ${textColorClass}`;
                                    } else {
                                        cardStyle = { backgroundColor: modoOscuro ? '#842029' : '#f8d7da', borderColor: '#dc3545' };
                                        cardClassName = `h-100 shadow-sm ${textColorClass}`;
                                    }
                                }
                                if (ocupada) cardClassName += ' border-warning';

                                return (
                                    <Col key={bahiaId}>
                                        <Card className={cardClassName} style={cardStyle} onDragOver={e=>{e.preventDefault(); e.dataTransfer.dropEffect="move";}} onDrop={e=>handleDrop(e,bahiaId)}>
                                            <Card.Header className={`d-flex justify-content-between align-items-center ${ocupada ? 'bg-warning text-dark' : ''}`}>
                                                <span>{bay.nombre}</span>
                                                {ocupada && <Badge bg="dark">Ocupada</Badge>}
                                            </Card.Header>
                                            <Card.Body>
                                                {ocupada ? (
                                                    <div className="text-center">
                                                        <h3>{camion.placa}</h3>
                                                        <Badge bg={getVariant(camion.operacionCodigo)} className="mb-2">{camion.operacionCodigo==='C'?'Cargando':'Descargando'}</Badge>
                                                        <p className="small">{camion.producto}</p>
                                                        <ProgressBar animated now={100} variant={getVariant(camion.operacionCodigo)} />
                                                    </div>
                                                ) : (
                                                    <div className="small">
                                                        {bay.tareas.D.length > 0 && <div><strong className="text-success">⬇ Desc:</strong> <span className={textMutedClass}>{bay.tareas.D.join(', ')}</span></div>}
                                                        {bay.tareas.C.length > 0 && <div className="mt-1"><strong className="text-primary">⬆ Carga:</strong> <span className={textMutedClass}>{bay.tareas.C.join(', ')}</span></div>}
                                                        <div className={`mt-2 pt-2 border-top ${modoOscuro?'border-secondary':''}`}>
                                                            <strong>🚛 Acepta:</strong> <br/>
                                                            {bay.camionesPermitidos.length>4?'Todos los tipos':bay.camionesPermitidos.map((t:string) => NOMBRES_TIPO_CAMION[t]).join(', ')}
                                                        </div>
                                                    </div>
                                                )}
                                            </Card.Body>
                                        </Card>
                                    </Col>
                                );
                            })}
                        </Row>
                    </Col>
                </Row>
            </Container>

            {/* MODALES */}
            <Modal show={showConfig} onHide={() => setShowConfig(false)} centered className={modoOscuro ? 'dark-modal' : ''}>
                <Modal.Header closeButton className={modoOscuro ? 'bg-dark text-white' : ''}>
                    <Modal.Title>⚙ Configuración</Modal.Title>
                </Modal.Header>
                <Modal.Body className={modoOscuro ? 'bg-dark text-white' : ''}>
                    <Form>
                        <Form.Group className="mb-3">
                            <Form.Label>Modo de Tiempo</Form.Label>
                            <Form.Select value={config.modo} onChange={(e) => setConfig({...config, modo: e.target.value})}>
                                <option value="simulacion">⚡ Modo Simulación (1 seg)</option>
                                <option value="real">🕒 Modo Real (1 min)</option>
                            </Form.Select>
                        </Form.Group>
                        <Row>
                            <Col>
                                <Form.Label>Amarillo</Form.Label>
                                <Form.Control type="number" value={config.tiempoAmarillo} onChange={(e) => setConfig({...config, tiempoAmarillo: parseInt(e.target.value)})} />
                            </Col>
                            <Col>
                                <Form.Label>Rojo</Form.Label>
                                <Form.Control type="number" value={config.tiempoRojo} onChange={(e) => setConfig({...config, tiempoRojo: parseInt(e.target.value)})} />
                            </Col>
                        </Row>
                    </Form>
                </Modal.Body>
                <Modal.Footer className={modoOscuro ? 'bg-dark border-secondary' : ''}>
                    <Button variant="secondary" onClick={() => setShowConfig(false)}>Cancelar</Button>
                    <Button variant="primary" onClick={confirmStartSimulation}>🚀 Comenzar</Button>
                </Modal.Footer>
            </Modal>

            <Modal show={showReport} onHide={() => setShowReport(false)} centered size="lg">
                <Modal.Header closeButton className="bg-primary text-white">
                    <Modal.Title>📊 Reporte</Modal.Title>
                </Modal.Header>
                <Modal.Body className="text-center">
                    <h4>Resumen</h4>
                    <Row className="mt-4">
                        <Col>
                            <Card className="border-success h-100"><Card.Body><h1 className="text-success">{stats.procesadosVerdes}</h1><Card.Title>A Tiempo</Card.Title></Card.Body></Card>
                        </Col>
                        <Col>
                            <Card className="border-danger h-100"><Card.Body><h1 className="text-danger">{stats.procesadosRojos}</h1><Card.Title>Demorados</Card.Title></Card.Body></Card>
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer><Button onClick={() => setShowReport(false)}>Cerrar</Button></Modal.Footer>
            </Modal>

            <div className="position-fixed bottom-0 end-0 p-3" style={{ zIndex: 11 }}>
                {toasts.map(t => <Alert key={t.id} variant={t.variant} onClose={()=>{}} dismissible>{t.msg}</Alert>)}
            </div>
        </div>
    );
};