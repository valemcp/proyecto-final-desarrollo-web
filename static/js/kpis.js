function renderGroups(groups){
    const container = document.getElementById('kpi-groups');
    if (!container) return;

    const listaGrupos = Array.isArray(groups)
        ? groups
        : (groups && Array.isArray(groups.grupos) ? groups.grupos : []);

    container.innerHTML = '';
    if (listaGrupos.length === 0) {
        container.innerHTML = '<p style="color: var(--muted);">No hay datos de grupos disponibles.</p>';
        return;
    }

    listaGrupos.forEach(g => {
        const card = document.createElement('div');
        card.className = 'mini-card';
        card.innerHTML = `
            <span class="label">${g.nombre_grupo}</span>
            <strong>${g.promedio_grupo}</strong>
            <div style="font-size:0.9rem;margin-top:6px">${g.total_alumnos} alumnos • ${g.profesor}</div>
            <div style="margin-top:8px">
                <div style="background:#eee;border-radius:6px;overflow:hidden;height:10px">
                    <div style="width:${g.progreso_barra_grupo}%;background:linear-gradient(90deg,#2f7cdb,#6aa6ff);height:10px"></div>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

function inicializarGraficaPromedios(datosGrafica) {
    const canvas = document.getElementById('promedioChart');
    if (!canvas || !datosGrafica) return;

    const ctx = canvas.getContext('2d');
    if (window.chartPromedioInstance) {
        window.chartPromedioInstance.destroy();
    }

    window.chartPromedioInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: datosGrafica.labels,
            datasets: [{
                label: 'Promedio por grupo',
                data: datosGrafica.valores,
                backgroundColor: 'rgba(47, 124, 219, 0.7)',
                borderColor: 'rgba(47, 124, 219, 1)',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0 }
                }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}

let individualData = [];
let currentPage = 1;
const PAGE_SIZE = 10;

function renderIndividualsPage(page = 1){
    const tbody = document.getElementById('kpi-individual-table');
    // Si usas el HTML viejo o nuevo, aseguramos compatibilidad de IDs para el buscador
    const searchInput = document.getElementById('kpi-search') || document.getElementById('buscador');
    const search = searchInput?.value.trim().toLowerCase() || '';

    const filtered = individualData.filter(it => {
        if(!search) return true;
        return (
            (it.nombre_completo || '').toLowerCase().includes(search) ||
            (it.id_alumno || '').toLowerCase().includes(search) ||
            (it.grupo || '').toLowerCase().includes(search)
        );
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    currentPage = Math.min(Math.max(1, page), totalPages);

    const start = (currentPage - 1) * PAGE_SIZE;
    const end = start + PAGE_SIZE;
    const pageItems = filtered.slice(start, end);

    // Update count and range (validando que los elementos existan en el HTML)
    const countEl = document.getElementById('kpi-count');
    const rangeEl = document.getElementById('kpi-range');
    if (countEl) countEl.textContent = `${total} resultados`;
    if (rangeEl) rangeEl.textContent = `${Math.min(total, start+1)} - ${Math.min(total, end)} de ${total}`;

    if (!tbody) return; // Previene fallos si la tabla no está en la pestaña activa
    
    tbody.innerHTML = '';
    if(pageItems.length === 0){
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No se encontraron registros.</td></tr>';
    } else {
        pageItems.forEach(it => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><code>${it.id_alumno}</code></td>
                <td><strong>${it.nombre_completo}</strong></td>
                <td>${it.grupo}</td>
                <td><strong>${it.promedio}</strong></td>
                <td><small>${it.materias_kpi}</small></td>
                <td>
                    <div class="progress-outer" style="background:#eee;border-radius:4px;overflow:hidden;height:8px;margin-bottom:4px;">
                        <div class="progress-inner" style="width:${it.progreso_barra}%;background:#2ecc71;height:8px;"></div>
                    </div>
                    <div class="progress-text" style="font-size:0.8rem;color:#7f8c8d;">${it.creditos_detalle}</div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    renderPaginationControls(totalPages);
}

function renderPaginationControls(totalPages){
    const container = document.getElementById('kpi-pagination');
    if (!container) return;
    container.innerHTML = '';
    if(totalPages <= 1) return;

    const createBtn = (text, p, active=false) => {
        const btn = document.createElement('button');
        btn.className = 'pagination-btn' + (active ? ' active' : '');
        btn.textContent = text;
        btn.style.margin = '0 2px';
        btn.addEventListener('click', () => renderIndividualsPage(p));
        return btn;
    };
    container.appendChild(createBtn('«', Math.max(1, currentPage-1)));

    const windowSize = 5;
    let start = Math.max(1, currentPage - Math.floor(windowSize/2));
    let end = Math.min(totalPages, start + windowSize - 1);
    if(end - start < windowSize - 1){
        start = Math.max(1, end - windowSize + 1);
    }

    for(let p = start; p <= end; p++){
        container.appendChild(createBtn(p, p, p === currentPage));
    }

    container.appendChild(createBtn('»', Math.min(totalPages, currentPage+1)));
}

function inicializarGraficaEstatus(datosGrafica) {
    const canvas = document.getElementById('graficaEstatusAlumnos');
    if (!canvas) {
        console.warn("Lienzo #graficaEstatusAlumnos no encontrado en esta vista.");
        return;
    }

    const ctx = canvas.getContext('2d');
    
    if (window.chartEstatusInstance) {
        window.chartEstatusInstance.destroy();
    }

    window.chartEstatusInstance = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: datosGrafica.labels,    // ["Aprobados", "Reprobados"]
            datasets: [{
                label: 'Total de Alumnos',
                data: datosGrafica.valores, // Datos procesados por Pandas
                backgroundColor: ['#2ecc71', '#e74c3c'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                }
            }
        }
    });
}

function inicializarGraficaRiesgo(datosGrafica) {
    const canvas = document.getElementById('riskChart');
    if (!canvas) {
        console.warn("Lienzo #riskChart no encontrado en esta vista.");
        return;
    }

    const ctx = canvas.getContext('2d');
    if (window.chartRiesgoInstance) {
        window.chartRiesgoInstance.destroy();
    }

    window.chartRiesgoInstance = new Chart(ctx, {
        type: 'bar', 
        data: {
            labels: datosGrafica.labels, // ['Grupo A', 'Grupo B', etc.]
            datasets: [{
                label: 'Alumnos en Riesgo',
                data: datosGrafica.valores, // Mapeado desde Pandas
                backgroundColor: 'rgba(231, 76, 60, 0.8)', // Rojo carmín translúcido
                borderColor: '#e74c3c',
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0 // Garantiza saltos en números enteros
                    },
                    title: {
                        display: true,
                        text: 'Cantidad de Estudiantes'
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Salones'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false // Ocultado porque el eje ya es descriptivo
                }
            }
        }
    });
}

function initKPIs(){
    const hasGroupCard = document.getElementById('kpi-groups');
    const hasIndividualTable = document.getElementById('kpi-individual-table');
    const hasEstatusCanvas = document.getElementById('graficaEstatusAlumnos');
    const hasRiskCanvas = document.getElementById('riskChart');
    const hasPromedioCanvas = document.getElementById('promedioChart');

    if (hasGroupCard) {
        fetch('/api/analitica-grupos')
            .then(r => r.json())
            .then(data => renderGroups(data))
            .catch(() => {
                const el = document.getElementById('kpi-groups');
                if (el) el.textContent = 'No se pudo cargar la analítica de grupos.';
            });
    }

    if (hasIndividualTable) {
        fetch('/api/analitica-individual')
            .then(r => r.json())
            .then(data => {
                individualData = data || [];
                renderIndividualsPage(1);
            })
            .catch(() => {
                const tbody = document.getElementById('kpi-individual-table');
                if (tbody) tbody.innerHTML = '<tr><td colspan="6">No se pudo cargar KPIs individuales.</td></tr>';
            });
    }

    if (hasEstatusCanvas || hasRiskCanvas || hasPromedioCanvas) {
        fetch('/api/educacion')
            .then(r => r.json())
            .then(data => {
                if (hasEstatusCanvas && data && data.grafica_estatus) {
                    inicializarGraficaEstatus(data.grafica_estatus);
                }
                if (hasRiskCanvas && data && data.grafica_riesgo) {
                    inicializarGraficaRiesgo(data.grafica_riesgo);
                }
                if (hasPromedioCanvas && window.datosAnaliticosGlobales && window.datosAnaliticosGlobales.promedios) {
                    inicializarGraficaPromedios(window.datosAnaliticosGlobales.promedios);
                }
            })
            .catch(err => console.error("Error al obtener datos para las gráficas:", err));
    }

    const handleSearch = (e) => {
        if(e.target && (e.target.id === 'kpi-search' || e.target.id === 'buscador')){
            renderIndividualsPage(1);
        }
    };
    document.addEventListener('input', handleSearch);
}

document.addEventListener('DOMContentLoaded', initKPIs);