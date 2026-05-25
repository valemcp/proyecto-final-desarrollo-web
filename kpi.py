# kpi.py
import pandas as pd
import numpy as np

def _convertir_a_dataframe(api_data):
    """
    Función interna que transforma la estructura anidada de la API
    en un DataFrame de Pandas limpio para facilitar los cálculos.
    """
    registros = []
    # Recorrer los cursos/grupos para extraer a los alumnos
    for curso in api_data.get("cursos", []):
        nombre_grupo = curso.get("nombre")
        profesor = curso.get("profesor")
        
        for alumno in curso.get("lista_alumnos", []):
            metrics = alumno.get("academic_metrics", {})
            materias = metrics.get("materias_estatus", {})
            creditos = metrics.get("creditos", {})
            
            # Crear un diccionario plano por cada alumno
            registros.append({
                "id_alumno": alumno.get("id_alumno"),
                "nombre_completo": alumno.get("nombre_completo"),
                "grupo": nombre_grupo,
                "profesor": profesor,
                "promedio": metrics.get("promedio_general_actual", 0.0),
                "aprobadas": materias.get("aprobadas", 0),
                "en_riesgo": materias.get("en_riesgo", 0),
                "reprobadas": materias.get("reprobadas", 0),
                "creditos_acumulados": creditos.get("acumulados", 0),
                "creditos_requeridos": creditos.get("requeridos_ciclo", 60),
                "porcentaje_progreso": creditos.get("porcentaje_progreso", 0.0)
            })
            
    return pd.DataFrame(registros)


def calcular_kpis_individuales(api_data):
    """
    Calcula los KPIs para cada uno de los 113 alumnos utilizando Pandas.
    Devuelve una lista de diccionarios listos para tu frontend.
    """
    df = _convertir_a_dataframe(api_data)
    if df.empty:
        return []
    
    # 1. Contador rápido de Materias usando concatenación de strings de Pandas
    df['materias_kpi'] = (
        df['aprobadas'].astype(str) + " Aprobadas / " + 
        df['en_riesgo'].astype(str) + " En Riesgo"
    )
    
    # Agregar "Reprobadas" solo si el alumno tiene alguna (usando NumPy para la condición)
    df['materias_kpi'] = np.where(
        df['reprobadas'] > 0,
        df['materias_kpi'] + " / " + df['reprobadas'].astype(str) + " Reprobadas",
        df['materias_kpi']
    )
    
    # 2. Detalle de créditos (Texto descriptivo)
    df['creditos_detalle'] = (
        df['creditos_acumulados'].astype(str) + " de " + 
        df['creditos_requeridos'].astype(str) + " créditos"
    )
    
    # Estructurar la respuesta final orientada a registros JSON
    resultado = []
    for _, row in df.iterrows():
        resultado.append({
            "id_alumno": row["id_alumno"],
            "nombre_completo": row["nombre_completo"],
            "grupo": row["grupo"],
            "promedio": row["promedio"],              # KPI 1: Promedio Actual Alumno
            "materias_kpi": row["materias_kpi"],      # KPI 2: Contador rápido materias
            "progreso_barra": row["porcentaje_progreso"], # KPI 3: Porcentaje para la barra CSS
            "creditos_detalle": row["creditos_detalle"]
        })
        
    return resultado


def calcular_kpis_por_grupo(api_data):
    """
    Utiliza el poder de GroupBy de Pandas para agrupar los 113 alumnos 
    en sus 5 grupos y calcular los promedios de los salones instantáneamente.
    Devuelve además métricas generales de aprobación y riesgo.
    """
    df = _convertir_a_dataframe(api_data)
    if df.empty:
        return {
            "grupos": [],
            "resumen": {
                "total_alumnos": 0,
                "alumnos_aprobados": 0,
                "alumnos_reprobados": 0,
                "porcentaje_aprobados": 0,
                "porcentaje_reprobados": 0
            }
        }

    df['alumno_aprobado'] = np.where(df['promedio'] >= 7.0, 1, 0)
    df['alumno_reprobado'] = np.where(df['promedio'] < 7.0, 1, 0)
    df['alumno_en_riesgo'] = np.where(
        (df['en_riesgo'] > 0) | (df['reprobadas'] > 0) | (df['promedio'] < 7.0), 1, 0
    )

    resumen_general = {
        "total_alumnos": int(df['id_alumno'].count()),
        "alumnos_aprobados": int(df['alumno_aprobado'].sum()),
        "alumnos_reprobados": int(df['alumno_reprobado'].sum()),
        "porcentaje_aprobados": int(round(df['alumno_aprobado'].mean() * 100, 0)),
        "porcentaje_reprobados": int(round(df['alumno_reprobado'].mean() * 100, 0))
    }

    resumen_grupos = df.groupby(["grupo", "profesor"]).agg(
        total_alumnos=('id_alumno', 'count'),
        promedio_grupo=('promedio', 'mean'),
        estudiantes_en_riesgo=('alumno_en_riesgo', 'sum'),
        promedio_en_riesgo=('en_riesgo', 'mean'),
        promedio_reprobadas=('reprobadas', 'mean'),
        progreso_barra_grupo=('porcentaje_progreso', 'mean')
    ).reset_index()

    resumen_grupos['promedio_grupo'] = np.round(resumen_grupos['promedio_grupo'], 1)
    resumen_grupos['estudiantes_en_riesgo'] = resumen_grupos['estudiantes_en_riesgo'].astype(int)
    resumen_grupos['promedio_en_riesgo'] = np.round(resumen_grupos['promedio_en_riesgo'], 1)
    resumen_grupos['promedio_reprobadas'] = np.round(resumen_grupos['promedio_reprobadas'], 1)
    resumen_grupos['progreso_barra_grupo'] = np.round(resumen_grupos['progreso_barra_grupo'], 1)
    resumen_grupos['riesgo_reprobacion_pct'] = np.round(
        resumen_grupos['estudiantes_en_riesgo'] / resumen_grupos['total_alumnos'] * 100, 1
    )

    resultado = []
    for _, row in resumen_grupos.iterrows():
        resultado.append({
            "nombre_grupo": row["grupo"],
            "profesor": row["profesor"],
            "total_alumnos": int(row["total_alumnos"]),
            "promedio_grupo": row["promedio_grupo"],
            "promedio_en_riesgo": row["promedio_en_riesgo"],
            "promedio_reprobadas": row["promedio_reprobadas"],
            "riesgo_reprobacion_pct": row["riesgo_reprobacion_pct"],
            "progreso_barra_grupo": row["progreso_barra_grupo"]
        })

    return {
        "grupos": resultado,
        "resumen": resumen_general
    }


def obtener_datos_grafica_estatus(api_data):
    """
    Cuenta cuántos alumnos totales están aprobados y reprobados
    utilizando Pandas para generar el origen de la gráfica.
    """
    df = _convertir_a_dataframe(api_data)
    if df.empty:
        return {"aprobados": 0, "reprobados": 0}
    # Clasificar con Pandas: aprobado si la nota es mayor o igual a 6.0
    aprobados = int((df['promedio'] >= 6.0).sum())
    reprobados = int((df['promedio'] < 6.0).sum())
    
    return {
        "labels": ["Aprobados", "Reprobados"],
        "valores": [aprobados, reprobados]
    }

def obtener_datos_grafica_riesgo(api_data):
    """
    Calcula la cantidad total de alumnos en riesgo por cada salón
    utilizando un GroupBy de Pandas para alimentar la gráfica de barras.
    """
    df = _convertir_a_dataframe(api_data)
    if df.empty:
        return {"labels": [], "valores": []}
    
    # Agrupamos por grupo y sumamos los alumnos que están en riesgo
    agrupado = df.groupby("grupo")["en_riesgo"].sum().reset_index()
    
    # Limpiamos el nombre del grupo para que no quede tan largo en la gráfica
    # Ejemplo: "Grupo A - Matemáticas Aplicadas" pasa a ser "Grupo A"
    agrupado["label_corto"] = agrupado["grupo"].apply(lambda x: x.split(" - ")[0])
    
    return {
        "labels": agrupado["label_corto"].tolist(),  # ['Grupo A', 'Grupo B', ...]
        "valores": agrupado["en_riesgo"].tolist()     # [Suma de alumnos en riesgo]
    }

def obtener_promedios_por_grupo(api_data):
    """
    Calcula el promedio real de calificaciones por cada grupo.
    """
    df = _convertir_a_dataframe(api_data)
    if df.empty:
        return {}
    
    # Agrupamos por el nombre completo del grupo y calculamos la media de calificaciones
    agrupado = df.groupby("grupo")["promedio"].mean().reset_index()
    
    # Opcional: Acortar el nombre para que no sature el contenedor visual (ej: "Grupo A")
    agrupado["label_corto"] = agrupado["grupo"].apply(lambda x: x.split(" - ")[0])
    
    # Redondear a un solo decimal para presentación limpia (ej: 8.4)
    agrupado["promedio"] = np.round(agrupado["promedio"], 1)
    
    # Retornar un diccionario simple mapeando { Nombre_Corto: Promedio_Calculado }
    return dict(zip(agrupado["label_corto"], agrupado["promedio"]))