from flask import Flask, render_template, jsonify
import random

# Importaciones consolidadas al inicio del archivo
from kpi import (
    calcular_kpis_individuales, 
    calcular_kpis_por_grupo, 
    obtener_datos_grafica_estatus,
    obtener_datos_grafica_riesgo,
    obtener_promedios_por_grupo
)

app = Flask(__name__)

NOMBRES = ["Sofía", "Alejandro", "Mateo", "Valentina", "Santiago", "Camila", "Sebastián", "Isabella", "Diego", "Daniela", "Lucas", "Victoria", "Benjamin", "Mariana"]
APELLIDOS = ["García", "Rodríguez", "Martínez", "Hernández", "López", "Pérez", "Gómez", "Díaz", "Cruz", "Morales", "Vidal", "Castillo"]

CONFIG_GRUPOS = [
    {"nombre": "Grupo A - Matemáticas Aplicadas", "profesor": "Ing. Carlos Mendoza", "alumnos_count": 24},
    {"nombre": "Grupo B - Introducción a la Física", "profesor": "Dra. Elena Rostova", "alumnos_count": 21},
    {"nombre": "Grupo C - Comprensión Lectora y Redacción", "profesor": "Lic. Arturo Vidal", "alumnos_count": 25},
    {"nombre": "Grupo D - Historia del Mundo Contemporáneo", "profesor": "Mtra. Sofía Casillas", "alumnos_count": 23},
    {"nombre": "Grupo E - Química Orgánica", "profesor": "Dr. Alejandro Rossi", "alumnos_count": 20}
]

def generar_datos_educativos():
    """Genera la estructura api_data de forma dinámica con 5 grupos y alumnos aleatorios"""
    grupos_procesados = []
    id_counter = 1
    
    for conf in CONFIG_GRUPOS:
        alumnos_grupo = []
        
        for _ in range(conf["alumnos_count"]):
            promedio = round(random.uniform(5.5, 10.0), 1)
            if promedio >= 8.5:
                aprobadas, en_riesgo, reprobadas = random.randint(5, 6), random.randint(0, 1), 0
            elif promedio >= 7.0:
                aprobadas = random.randint(4, 5)
                en_riesgo = random.randint(0, 1)
                reprobadas = max(0, 6 - (aprobadas + en_riesgo))
            else:
                aprobadas = random.randint(2, 3)
                en_riesgo = random.randint(1, 2)
                reprobadas = max(0, 6 - (aprobadas + en_riesgo))
                
            # Créditos (Meta de 60 por año)
            creditos_acumulados = random.randint(45, 60) if promedio >= 7 else random.randint(30, 44)
            porcentaje_progreso = round((creditos_acumulados / 60) * 100, 1)
            
            alumno = {
                "id_alumno": f"ALU-2026-{id_counter:03d}",
                "nombre_completo": f"{random.choice(NOMBRES)} {random.choice(APELLIDOS)} {random.choice(APELLIDOS)}",
                "academic_metrics": {
                    "promedio_general_actual": promedio,
                    "materias_estatus": {
                        "aprobadas": aprobadas,
                        "en_riesgo": en_riesgo,
                        "reprobadas": reprobadas
                    },
                    "creditos": {
                        "acumulados": creditos_acumulados,
                        "requeridos_ciclo": 60,
                        "porcentaje_progreso": porcentaje_progreso
                    }
                }
            }
            alumnos_grupo.append(alumno)
            id_counter += 1
            
        grupos_procesados.append({
            "nombre": conf["nombre"],
            "profesor": conf["profesor"],
            "alumnos_count": conf["alumnos_count"],
            "estado": "En curso",
            "lista_alumnos": alumnos_grupo  
        })

    # Construcción de la API básica limpia
    api_data = {
        "total_alumnos": 113,       
        "materias": 6,
        "cursos_activos": 5,        
        "grupos": 5,
        "asesorias": 14,
        "kpis": {
            "satisfaccion": "92%",
            "graduacion": "87%",
            "asistencia": "94%",
            "completados": "95"
        },
        "cursos": grupos_procesados,
        "indicadores": [
            {"nombre": "Progreso promedio", "valor": "81%"},
            {"nombre": "Participación en foros", "valor": "73%"},
            {"nombre": "Retroalimentación oportuna", "valor": "91%"}
        ],
        "matriculas": {
            "etiquetas": ["Ene", "Feb", "Mar", "Abr", "May", "Jun"],
            "valores": [95, 102, 108, 110, 112, 113]
        },
        "noticias": [
            {"titulo": "Lanzamiento de EduDash", "detalle": "Se ha habilitado el dashboard para análisis académico en tiempo real."},
            {"titulo": "Nuevos indicadores", "detalle": "Los nuevos KPIs permiten dar seguimiento al progreso y asistencia estudiantil."},
            {"titulo": "Mejoras en visualización", "detalle": "Las gráficas ahora muestran matriculaciones y desempeño por grupo."}
        ]
    }
    
    # Inyección de datos para las gráficas procesadas con Pandas
    api_data["grafica_estatus"] = obtener_datos_grafica_estatus(api_data)
    api_data["grafica_riesgo"] = obtener_datos_grafica_riesgo(api_data)
    api_data["promedios_grupos"] = obtener_promedios_por_grupo(api_data)
    
    return api_data


# --- RUTAS DE FLASK ---

@app.route('/')
def inicio():
    return render_template('inicio.html', titulo='Inicio | EduDash')


@app.route('/informacion')
def informacion():
    return render_template('informacion.html', titulo='Información | EduDash')


@app.route('/resultados_grupales')
def resultados_grupales():
    datos_crudos = generar_datos_educativos()
    
    datos_estatus = obtener_datos_grafica_estatus(api_data=datos_crudos)
    datos_promedios = obtener_promedios_por_grupo(api_data=datos_crudos) # Tu función con Pandas
    
    lista_grupos = list(datos_promedios.keys())      # ['Grupo A', 'Grupo B', ...]
    lista_valores = list(datos_promedios.values())    # [8.4, 7.2, ...]
    
    # Métricas para los mini-widgets inferiores
    promedio_global = round(sum(lista_valores) / len(lista_valores), 1) if lista_valores else 0.0
    grupo_max = max(datos_promedios, key=datos_promedios.get) if datos_promedios else "N/A"
    nota_max = datos_promedios.get(grupo_max, 0.0)

    payload_frontend = {
        "labels": datos_estatus["labels"],
        "valores": datos_estatus["valores"],
        
        "barras_labels": list(datos_promedios.keys()),
        "barras_valores": list(datos_promedios.values()),
        
        "promedio_global": promedio_global,
        "mejor_grupo": f"{grupo_max} ({nota_max})"
    }
    
    return render_template('resultados_grupales.html', 
                           titulo="Resultados Colectivos | EduDash", 
                           datos_analiticas=payload_frontend)


@app.route('/resultados_individuales')
def resultados_individuales():
    return render_template('resultados_individuales.html', titulo='Resultados Individuales | EduDash')


@app.route('/visualizacion')
def visualizacion():
    return render_template('visualizacion.html', titulo='Visualización | EduDash')


# --- ENDPOINTS API (JSON) ---

@app.route('/api/educacion')
def api_educacion():
    dinamic_data = generar_datos_educativos()
    return jsonify(dinamic_data)


@app.route('/api/analitica-groups')
def api_analitica_grupos():
    datos_crudos = generar_datos_educativos()
    kpis_salones = calcular_kpis_por_grupo(datos_crudos)
    return jsonify(kpis_salones)


@app.route('/api/analitica-individual')
def api_analitica_individual():
    datos_crudos = generar_datos_educativos()
    kpis_individuales = calcular_kpis_individuales(datos_crudos)
    return jsonify(kpis_individuales)


@app.route('/api/analitica-completa')
def api_analitica_completa():
    datos_crudos = generar_datos_educativos()
    return jsonify({
        "educacion": datos_crudos,
        "grupos": calcular_kpis_por_grupo(datos_crudos),
        "individual": calcular_kpis_individuales(datos_crudos)
    })


@app.route('/kpis')
def kpis_view():
    return render_template('kpis.html', titulo='KPIs | EduDash')


if __name__ == '__main__':
    app.run(debug=True, port=5000)