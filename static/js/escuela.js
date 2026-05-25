function cargarInformacionDinamica() {
    const endpoints = ['/api/educacion'];
    fetch(endpoints[0])
        .then((response) => response.json())
        .then((data) => {
            document.getElementById('card-total-alumnos').querySelector('strong').textContent = data.total_alumnos;
            document.getElementById('card-cursos-activos').querySelector('strong').textContent = data.cursos_activos;
            document.getElementById('card-grupos').querySelector('strong').textContent = data.grupos;
            document.getElementById('card-asesorias').querySelector('strong').textContent = data.asesorias;

            const noticiasList = document.getElementById('noticias-list');
            noticiasList.innerHTML = data.noticias
                .map(
                    (item) => `
                    <article class="news-card">
                        <strong>${item.titulo}</strong>
                        <p>${item.detalle}</p>
                    </article>
                `
                )
                .join('');
        })
        .catch(() => {
            document.getElementById('noticias-list').textContent = 'No se pudo cargar la información dinámica.';
        });
}

function initVisualizacion() {
    fetch('/api/analitica-completa')
        .then((response) => response.json())
        .then((data) => {
            const educacion = data.educacion;

            document.getElementById('kpi-satisfaccion').textContent = educacion.kpis.satisfaccion;
            document.getElementById('kpi-graduacion').textContent = educacion.kpis.graduacion;
            document.getElementById('kpi-asistencia').textContent = educacion.kpis.asistencia;
            document.getElementById('kpi-completados').textContent = educacion.kpis.completados;

            const tableBody = document.getElementById('curso-table-body');
            tableBody.innerHTML = educacion.cursos
                .map(
                    (curso) => `
                    <tr>
                        <td>${curso.nombre}</td>
                        <td>${curso.profesor}</td>
                        <td>${curso.alumnos_count || curso.alumnos || 'N/A'}</td>
                        <td>${curso.estado}</td>
                    </tr>
                `
                )
                .join('');

            const indicatorList = document.getElementById('indicator-list');
            indicatorList.innerHTML = educacion.indicadores
                .map(
                    (item) => `
                    <div class="indicator-item">
                        <span>${item.nombre}</span>
                        <strong>${item.valor}</strong>
                    </div>
                `
                )
                .join('');

            const ctx = document.getElementById('enrollmentChart').getContext('2d');
            new Chart(ctx, {
                type: 'line',
                data: {
                    labels: educacion.matriculas.etiquetas,
                    datasets: [
                        {
                            label: 'Matriculaciones mensuales',
                            data: educacion.matriculas.valores,
                            borderColor: 'rgba(47, 124, 219, 1)',
                            backgroundColor: 'rgba(47, 124, 219, 0.16)',
                            fill: true,
                            tension: 0.4,
                            pointRadius: 4
                        }
                    ]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: { display: false },
                        tooltip: { mode: 'index', intersect: false }
                    },
                    scales: {
                        x: {
                            grid: { display: false }
                        },
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(23, 34, 59, 0.08)' }
                        }
                    }
                }
            });

            renderGroupAnalytics(data.grupos);
            renderIndividualKpis(data.individual);
        })
        .catch(() => {
            document.getElementById('curso-table-body').innerHTML = '<tr><td colspan="4">No se pudo cargar la información.</td></tr>';
            document.getElementById('analytics-groups').textContent = 'No se pudo cargar los análisis por grupo.';
            document.getElementById('analytics-individual').textContent = 'No se pudo cargar los análisis de alumnos.';
        });
}

function renderGroupAnalytics(groups) {
    const container = document.getElementById('analytics-groups');
    if (!groups || groups.length === 0) {
        container.textContent = 'No hay análisis por grupo disponibles.';
        return;
    }

    container.innerHTML = `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Grupo</th>
                        <th>Profesor</th>
                        <th>Alumnos</th>
                        <th>Promedio</th>
                        <th>Materias KPI</th>
                        <th>Progreso</th>
                    </tr>
                </thead>
                <tbody>
                    ${groups
                        .map(
                            (grupo) => `
                                <tr>
                                    <td>${grupo.nombre_grupo}</td>
                                    <td>${grupo.profesor}</td>
                                    <td>${grupo.total_alumnos}</td>
                                    <td>${grupo.promedio_grupo}</td>
                                    <td>${grupo.materias_kpi}</td>
                                    <td>
                                        <div class="progress-bar">
                                            <div class="progress-fill" style="width: ${grupo.progreso_barra_grupo}%"></div>
                                        </div>
                                    </td>
                                </tr>
                            `
                        )
                        .join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderIndividualKpis(students) {
    const container = document.getElementById('analytics-individual');
    if (!students || students.length === 0) {
        container.textContent = 'No hay datos individuales disponibles.';
        return;
    }

    const cards = students.slice(0, 6).map((student) => `
        <article class="mini-card" style="margin-bottom: 1rem;">
            <h4>${student.nombre_completo}</h4>
            <p><strong>Grupo:</strong> ${student.grupo}</p>
            <p><strong>Promedio:</strong> ${student.promedio}</p>
            <p>${student.materias_kpi}</p>
            <div class="progress-bar" style="margin: 0.5rem 0;">
                <div class="progress-fill" style="width: ${student.progreso_barra}%"></div>
            </div>
            <p>${student.creditos_detalle}</p>
        </article>
    `);

    container.innerHTML = cards.join('');
}

// ============ FUNCIONES PARA BUSCAR GRUPOS EN LA PÁGINA DE RESULTADOS GRUPALES ============

let gruposData = [];
let alumnosData = [];

// Cargar los datos de grupos y alumnos
function cargarDatosGrupos() {
    fetch('/api/analitica-completa')
        .then((response) => response.json())
        .then((data) => {
            const educacion = data.educacion;
            gruposData = educacion.cursos || [];
            alumnosData = data.individual || [];
            
            // Mostrar sugerencias de grupos
            mostrarSugerenciasGrupos();
            
            // Configurar eventos
            configurarEventosBusqueda();
        })
        .catch((err) => {
            console.error('Error al cargar datos de grupos:', err);
        });
}

// Mostrar sugerencias de grupos disponibles
function mostrarSugerenciasGrupos() {
    const listaSugeridos = document.getElementById('listaSugeridos');
    const seccionSugerencias = document.getElementById('gruposSugeridos');
    
    if (!listaSugeridos || !seccionSugerencias) return;
    
    if (gruposData.length === 0) return;
    
    listaSugeridos.innerHTML = gruposData
        .map((grupo) => `
            <button class="sugerencia-grupo" style="padding: 8px 12px; background: rgba(30,255,5,0.2); 
                                                    border: 1px solid var(--accent); color: var(--text); 
                                                    border-radius: 6px; cursor: pointer; transition: all 0.2s;"
                    data-grupo="${grupo.nombre}">
                ${grupo.nombre.substring(0, 20)}...
            </button>
        `)
        .join('');
    
    seccionSugerencias.style.display = 'block';
    
    // Agregar eventos a los botones de sugerencias
    document.querySelectorAll('.sugerencia-grupo').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.getElementById('grupoSearch').value = btn.dataset.grupo;
            buscarGrupo();
        });
        
        btn.addEventListener('mouseover', () => {
            btn.style.background = 'var(--accent)';
            btn.style.color = 'var(--bg-dark)';
        });
        
        btn.addEventListener('mouseout', () => {
            btn.style.background = 'rgba(30,255,5,0.2)';
            btn.style.color = 'var(--text)';
        });
    });
}

// Configurar eventos del buscador
function configurarEventosBusqueda() {
    const btnBuscar = document.getElementById('btnBuscar');
    const btnLimpiar = document.getElementById('btnLimpiar');
    const inputBusqueda = document.getElementById('grupoSearch');
    
    if (btnBuscar) {
        btnBuscar.addEventListener('click', buscarGrupo);
    }
    
    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', limpiarBusqueda);
    }
    
    if (inputBusqueda) {
        inputBusqueda.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                buscarGrupo();
            }
        });
    }
}

// Función para buscar un grupo
function buscarGrupo() {
    const inputBusqueda = document.getElementById('grupoSearch');
    const termino = inputBusqueda.value.trim().toLowerCase();
    
    if (!termino) {
        alert('Por favor ingresa un término de búsqueda.');
        return;
    }
    
    // Buscar el grupo que coincida con el término
    const grupoEncontrado = gruposData.find((grupo) => 
        grupo.nombre.toLowerCase().includes(termino)
    );
    
    if (!grupoEncontrado) {
        alert('No se encontró ningún grupo con ese nombre. Intenta con otro término.');
        return;
    }
    
    // Mostrar los datos del grupo
    mostrarDetallesGrupo(grupoEncontrado);
}

// Mostrar detalles del grupo seleccionado
function mostrarDetallesGrupo(grupo) {
    const seccion = document.getElementById('seccionGrupoSeleccionado');
    const nombreGrupo = document.getElementById('nombreGrupoDetalle');
    const profesorGrupo = document.getElementById('profesorGrupo');
    const totalAlumnos = document.getElementById('totalAlumnosGrupo');
    const promedioGrupo = document.getElementById('promedioGrupo');
    const aprobadosGrupo = document.getElementById('aprobadosGrupo');
    const riesgoGrupo = document.getElementById('riesgoGrupo');
    const tablaAlumnos = document.getElementById('tablaAlumnosGrupo');
    
    if (!seccion || !nombreGrupo || !profesorGrupo) return;
    
    // Filtrar alumnos del grupo
    const alumnosDelGrupo = alumnosData.filter((alumno) => 
        alumno.grupo === grupo.nombre
    );
    
    // Calcular estadísticas del grupo
    const promedioCalculado = alumnosDelGrupo.length > 0
        ? (alumnosDelGrupo.reduce((sum, a) => sum + a.promedio, 0) / alumnosDelGrupo.length).toFixed(2)
        : 0;
    
    const aprobados = alumnosDelGrupo.filter((a) => a.promedio >= 7).length;
    const enRiesgo = alumnosDelGrupo.filter((a) => a.promedio >= 5.5 && a.promedio < 7).length;
    
    // Llenar la información del grupo
    nombreGrupo.textContent = grupo.nombre;
    profesorGrupo.textContent = grupo.profesor;
    totalAlumnos.textContent = alumnosDelGrupo.length;
    promedioGrupo.textContent = promedioCalculado;
    aprobadosGrupo.textContent = aprobados;
    riesgoGrupo.textContent = enRiesgo;
    
    // Llenar la tabla de alumnos
    if (alumnosDelGrupo.length === 0) {
        tablaAlumnos.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 20px; color: var(--muted);">No hay alumnos en este grupo.</td></tr>';
    } else {
        tablaAlumnos.innerHTML = alumnosDelGrupo
            .map((alumno) => `
                <tr style="border-bottom: 1px solid rgba(255,255,255,0.1);">
                    <td style="padding: 12px;"><code style="font-size: 0.85rem; color: var(--accent);">${alumno.id_alumno}</code></td>
                    <td style="padding: 12px;"><strong>${alumno.nombre_completo}</strong></td>
                    <td style="padding: 12px; text-align: center;"><strong>${alumno.promedio}</strong></td>
                    <td style="padding: 12px; font-size: 0.9rem;">${alumno.materias_kpi}</td>
                    <td style="padding: 12px; text-align: center;">
                        <div style="font-size: 0.8rem; color: var(--muted);">${alumno.creditos_detalle}</div>
                    </td>
                </tr>
            `)
            .join('');
    }
    
    // Mostrar la sección
    seccion.style.display = 'block';
    
    // Configurar botón de cerrar
    const btnCerrar = document.getElementById('btnCerrarDetalles');
    if (btnCerrar) {
        btnCerrar.addEventListener('click', limpiarBusqueda);
    }
    
    // Scroll a la sección
    seccion.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Limpiar la búsqueda
function limpiarBusqueda() {
    const inputBusqueda = document.getElementById('grupoSearch');
    const seccion = document.getElementById('seccionGrupoSeleccionado');
    
    if (inputBusqueda) {
        inputBusqueda.value = '';
    }
    
    if (seccion) {
        seccion.style.display = 'none';
    }
}

// Inicializar cuando la página carga
document.addEventListener('DOMContentLoaded', () => {
    // Solo cargar datos de grupos si estamos en la página de resultados grupales
    if (document.getElementById('grupoSearch')) {
        cargarDatosGrupos();
    }
    
    // Cargar datos de alumnos si estamos en la página de resultados individuales
    if (document.getElementById('btnBuscarAlumno')) {
        cargarDatosAlumnos();
    }
});

// ============ FUNCIONES PARA BUSCAR ALUMNOS EN LA PÁGINA DE RESULTADOS INDIVIDUALES ============

let alumnosDataIndividual = [];

// Cargar datos de alumnos
function cargarDatosAlumnos() {
    fetch('/api/analitica-individual')
        .then((response) => response.json())
        .then((data) => {
            alumnosDataIndividual = data || [];
            
            // Cargar la tabla inicial
            cargarTablaAlumnos(alumnosDataIndividual);
            
            // Configurar eventos de búsqueda
            configurarEventosBuscaAlumnos();
        })
        .catch((err) => {
            console.error('Error al cargar datos de alumnos:', err);
        });
}

// Cargar tabla de alumnos
function cargarTablaAlumnos(alumnos) {
    const tbody = document.getElementById('students-table-body');
    
    if (!tbody) return;
    
    if (alumnos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--muted);">No hay alumnos para mostrar.</td></tr>';
        return;
    }
    
    tbody.innerHTML = alumnos
        .map((alumno) => `
            <tr style="border-bottom: 1px solid rgba(255,255,255,0.1); cursor: pointer;" 
                onclick="buscarAlumnoPorDatos('${alumno.nombre_completo}', '${alumno.id_alumno}')">
                <td style="padding: 12px;"><code style="font-size: 0.85rem; color: var(--accent);">${alumno.id_alumno}</code></td>
                <td style="padding: 12px;"><strong>${alumno.nombre_completo}</strong></td>
                <td style="padding: 12px;">${alumno.grupo}</td>
                <td style="padding: 12px; text-align: center;"><strong>${alumno.promedio}</strong></td>
                <td style="padding: 12px;">
                    <span style="padding: 4px 8px; border-radius: 4px; font-size: 0.85rem; 
                                 ${alumno.promedio >= 7 ? "background: rgba(46, 204, 113, 0.2); color: #2ecc71;" : "background: rgba(243, 156, 18, 0.2); color: #f39c12;"}">
                        ${alumno.promedio >= 7 ? 'Aprobado' : 'Necesita mejora'}
                    </span>
                </td>
            </tr>
        `)
        .join('');
}

// Configurar eventos de búsqueda de alumnos
function configurarEventosBuscaAlumnos() {
    const btnBuscar = document.getElementById('btnBuscarAlumno');
    const btnLimpiar = document.getElementById('btnLimpiarAlumno');
    const inputBusqueda = document.getElementById('search-input');
    
    if (btnBuscar) {
        btnBuscar.addEventListener('click', buscarAlumno);
    }
    
    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', limpiarBuscaAlumnos);
    }
    
    if (inputBusqueda) {
        inputBusqueda.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                buscarAlumno();
            }
        });
    }
}

// Función para buscar un alumno
function buscarAlumno() {
    const inputBusqueda = document.getElementById('search-input');
    const termino = inputBusqueda.value.trim().toLowerCase();
    
    if (!termino) {
        alert('Por favor ingresa un nombre o matrícula de alumno.');
        return;
    }
    
    // Buscar el alumno que coincida con el término
    const alumnoEncontrado = alumnosDataIndividual.find((alumno) => 
        alumno.nombre_completo.toLowerCase().includes(termino) ||
        alumno.id_alumno.toLowerCase().includes(termino)
    );
    
    if (!alumnoEncontrado) {
        alert('No se encontró ningún alumno con ese nombre o matrícula. Intenta con otro término.');
        return;
    }
    
    // Mostrar los datos del alumno
    mostrarDetallesAlumno(alumnoEncontrado);
}

// Búsqueda por datos directos (desde la tabla)
function buscarAlumnoPorDatos(nombre, id) {
    const inputBusqueda = document.getElementById('search-input');
    inputBusqueda.value = nombre;
    
    const alumnoEncontrado = alumnosDataIndividual.find((alumno) => 
        alumno.id_alumno === id
    );
    
    if (alumnoEncontrado) {
        mostrarDetallesAlumno(alumnoEncontrado);
    }
}

// Mostrar detalles del alumno seleccionado
function mostrarDetallesAlumno(alumno) {
    const seccion = document.getElementById('seccionAlumnoSeleccionado');
    const nombreAlumno = document.getElementById('nombreAlumnoDetalle');
    const idAlumno = document.getElementById('idAlumnoDetalle');
    const grupoAlumno = document.getElementById('grupoAlumnoDetalle');
    const promedioAlumno = document.getElementById('promedioAlumno');
    const aprobadas = document.getElementById('aprobadas');
    const enRiesgo = document.getElementById('enRiesgo');
    const reprobadas = document.getElementById('reprobadas');
    const barraCreditos = document.getElementById('barraCreditos');
    const creditosDetalle = document.getElementById('creditosDetalle');
    const resumenMaterias = document.getElementById('resumenMaterias');
    
    if (!seccion || !nombreAlumno) return;
    
    // Extraer materias del texto (formato: "X Aprobadas / Y En Riesgo / Z Reprobadas")
    const materiasArray = alumno.materias_kpi.split(' / ');
    let numAprobadas = 0, numEnRiesgo = 0, numReprobadas = 0;
    
    materiasArray.forEach((materia) => {
        if (materia.includes('Aprobadas')) {
            numAprobadas = parseInt(materia) || 0;
        } else if (materia.includes('En Riesgo')) {
            numEnRiesgo = parseInt(materia) || 0;
        } else if (materia.includes('Reprobadas')) {
            numReprobadas = parseInt(materia) || 0;
        }
    });
    
    // Extraer créditos (formato: "X de Y créditos")
    const creditosMatch = alumno.creditos_detalle.match(/(\d+)\s+de\s+(\d+)/);
    const creditosAcumulados = creditosMatch ? parseInt(creditosMatch[1]) : 0;
    const creditosRequeridos = creditosMatch ? parseInt(creditosMatch[2]) : 60;
    const porcentajeCreditos = ((creditosAcumulados / creditosRequeridos) * 100).toFixed(1);
    
    // Llenar la información del alumno
    nombreAlumno.textContent = alumno.nombre_completo;
    idAlumno.textContent = alumno.id_alumno;
    grupoAlumno.textContent = alumno.grupo;
    promedioAlumno.textContent = alumno.promedio;
    aprobadas.textContent = numAprobadas;
    enRiesgo.textContent = numEnRiesgo;
    reprobadas.textContent = numReprobadas;
    
    // Actualizar barra de créditos
    barraCreditos.style.width = porcentajeCreditos + '%';
    creditosDetalle.textContent = `${creditosAcumulados}/${creditosRequeridos} créditos (${porcentajeCreditos}%)`;
    
    // Resumen de materias
    resumenMaterias.textContent = alumno.materias_kpi;
    
    // Mostrar la sección
    seccion.style.display = 'block';
    
    // Configurar botón de cerrar
    const btnCerrar = document.getElementById('btnCerrarDetallesAlumno');
    if (btnCerrar) {
        btnCerrar.addEventListener('click', limpiarBuscaAlumnos);
    }
    
    // Scroll a la sección
    seccion.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Limpiar la búsqueda de alumnos
function limpiarBuscaAlumnos() {
    const inputBusqueda = document.getElementById('search-input');
    const seccion = document.getElementById('seccionAlumnoSeleccionado');
    
    if (inputBusqueda) {
        inputBusqueda.value = '';
    }
    
    if (seccion) {
        seccion.style.display = 'none';
    }
}
