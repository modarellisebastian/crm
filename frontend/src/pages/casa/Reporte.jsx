import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Chart, BarController, BarElement, LineController, LineElement, PointElement,
  CategoryScale, LinearScale, Tooltip, Legend,
} from 'chart.js'
import { FiArrowLeft, FiTrendingUp, FiTrendingDown } from 'react-icons/fi'
import { fetchMovimientosRango, fetchHistorialSaldos } from '../../services/casaService'
import { mesKey, mesLabel, prevMes, nextMes, formatARS, formatUSD } from './constants'
import './casa.css'

Chart.register(BarController, BarElement, LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend)

const RANGOS = [3, 6, 12]

const COLOR_INGRESO = '#16a34a'
const COLOR_GASTO   = '#ef4444'
const COLOR_AHORRO  = '#3b82f6'

function mesCorto(key) {
  const [y, m] = key.split('-')
  return new Date(Number(y), Number(m) - 1, 1)
    .toLocaleDateString('es-AR', { month: 'short', year: '2-digit' })
    .replace('.', '')
}

function listaMeses(hasta, cantidad) {
  const out = [hasta]
  while (out.length < cantidad) out.unshift(prevMes(out[0]))
  return out
}

const pct = (n) => (Number.isFinite(n) ? `${Math.round(n * 100)}%` : '—')

function patrimonioARS(s) {
  const pesos = (s.bbva ?? 0) + (s.mercadopago ?? 0) + (s.efectivo ?? 0) + (s.cuenta_dni ?? 0)
  const usd = (s.dolarapp_usd ?? 0) + (s.bbva_usd ?? 0)
  return pesos + usd * (s.tipo_cambio || 0)
}

function GraficoMensual({ filas }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!ref.current) return
    const dark = document.documentElement.classList.contains('app-skin-dark')
    const grid = dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.06)'
    const tick = dark ? '#9ca3af' : '#6b7280'
    const chart = new Chart(ref.current.getContext('2d'), {
      data: {
        labels: filas.map((f) => mesCorto(f.mes)),
        datasets: [
          { type: 'bar', label: 'Ingresos', data: filas.map((f) => f.ingresos), backgroundColor: COLOR_INGRESO, borderRadius: 4, maxBarThickness: 28, order: 2 },
          { type: 'bar', label: 'Gastos',   data: filas.map((f) => f.gastos),   backgroundColor: COLOR_GASTO,   borderRadius: 4, maxBarThickness: 28, order: 2 },
          { type: 'line', label: 'Ahorro',  data: filas.map((f) => f.ahorro),   borderColor: COLOR_AHORRO, backgroundColor: COLOR_AHORRO, borderWidth: 2, pointRadius: 3, tension: 0.3, order: 1 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom', labels: { color: tick, boxWidth: 10, boxHeight: 10, usePointStyle: true } },
          tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${formatARS(c.raw)}` } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tick } },
          y: {
            grid: { color: grid }, border: { display: false },
            ticks: {
              color: tick,
              callback: (v) => new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 }).format(v),
            },
          },
        },
      },
    })
    return () => chart.destroy()
  }, [filas])

  return <div style={{ position: 'relative', height: 280 }}><canvas ref={ref} /></div>
}

export default function ReporteCasa() {
  const actual = mesKey()
  const [hasta, setHasta] = useState(actual)
  const [rango, setRango] = useState(6)
  const [movs, setMovs] = useState([])
  const [saldos, setSaldos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const meses = useMemo(() => listaMeses(hasta, rango), [hasta, rango])

  useEffect(() => {
    async function cargar() {
      setLoading(true)
      const [{ data: m, error: e1 }, { data: s, error: e2 }] = await Promise.all([
        fetchMovimientosRango(meses[0], meses[meses.length - 1]),
        fetchHistorialSaldos(),
      ])
      if (e1 || e2) setError((e1 || e2).message)
      else { setMovs(m ?? []); setSaldos(s ?? []); setError(null) }
      setLoading(false)
    }
    cargar()
  }, [meses])

  // TC por mes: el de la foto de saldos de ese mes; si no hay, el último cargado.
  const tcActual = saldos.length ? saldos[saldos.length - 1].tipo_cambio || 1500 : 1500
  const tcPorMes = useMemo(() => {
    const map = {}
    saldos.forEach((s) => { if (s.fecha) map[s.fecha.slice(0, 7)] = s.tipo_cambio || tcActual })
    return map
  }, [saldos, tcActual])

  const filas = useMemo(() => meses.map((mes) => {
    const tc = tcPorMes[mes] ?? tcActual
    const delMes = movs.filter((m) => m.mes === mes)
    const aARS = (m) => (m.moneda === 'usd' ? m.monto * tc : m.monto)
    const ing = delMes.filter((m) => m.tipo_movimiento === 'ingreso')
    const egr = delMes.filter((m) => m.tipo_movimiento === 'egreso')
    const ingresos = ing.reduce((s, m) => s + aARS(m), 0)
    const gastos   = egr.reduce((s, m) => s + aARS(m), 0)
    return {
      mes, tc, ingresos, gastos,
      ingresosUSD: ing.filter((m) => m.moneda === 'usd').reduce((s, m) => s + m.monto, 0),
      ahorro: ingresos - gastos,
      tasa: ingresos > 0 ? (ingresos - gastos) / ingresos : NaN,
      pendientes: delMes.filter((m) => !m.resuelto).length,
      vacio: delMes.length === 0,
    }
  }), [meses, movs, tcPorMes, tcActual])

  // Para promedios solo cuentan los meses con datos
  const conDatos = filas.filter((f) => !f.vacio)
  const n = conDatos.length || 1
  const totIng = conDatos.reduce((s, f) => s + f.ingresos, 0)
  const totGas = conDatos.reduce((s, f) => s + f.gastos, 0)
  const totAho = totIng - totGas
  const ultimo = conDatos[conDatos.length - 1]
  const anterior = conDatos[conDatos.length - 2]
  const varGasto = ultimo && anterior && anterior.gastos > 0 ? (ultimo.gastos - anterior.gastos) / anterior.gastos : NaN

  // Ranking de gastos por concepto en el período
  const topGastos = useMemo(() => {
    const acc = {}
    movs.filter((m) => m.tipo_movimiento === 'egreso').forEach((m) => {
      const tc = tcPorMes[m.mes] ?? tcActual
      const key = m.nombre.trim()
      acc[key] = (acc[key] ?? 0) + (m.moneda === 'usd' ? m.monto * tc : m.monto)
    })
    const total = Object.values(acc).reduce((s, v) => s + v, 0) || 1
    return Object.entries(acc)
      .map(([nombre, monto]) => ({ nombre, monto, promedio: monto / n, peso: monto / total }))
      .sort((a, b) => b.monto - a.monto)
  }, [movs, tcPorMes, tcActual, n])

  // Patrimonio: última foto de cada mes del rango
  const patrimonio = useMemo(() => {
    const porMes = {}
    saldos.forEach((s) => { if (s.fecha) porMes[s.fecha.slice(0, 7)] = s })
    return meses.filter((m) => porMes[m]).map((m) => ({ mes: m, valor: patrimonioARS(porMes[m]) }))
  }, [saldos, meses])

  const kpis = [
    { label: 'Gasto promedio / mes',   value: formatARS(totGas / n),
      sub: Number.isFinite(varGasto) ? `${varGasto > 0 ? '▲' : '▼'} ${pct(Math.abs(varGasto))} vs mes anterior` : `${conDatos.length} meses con datos`,
      tone: Number.isFinite(varGasto) ? (varGasto > 0 ? 'text-danger' : 'text-success') : 'text-muted' },
    { label: 'Ingreso promedio / mes', value: formatARS(totIng / n), sub: `Total período ${formatARS(totIng)}`, tone: 'text-muted' },
    { label: 'Ahorro promedio / mes',  value: formatARS(totAho / n), sub: `Acumulado ${formatARS(totAho)}`, tone: totAho >= 0 ? 'text-success' : 'text-danger' },
    { label: 'Tasa de ahorro',         value: totIng > 0 ? pct(totAho / totIng) : '—', sub: 'De cada $100 que entran', tone: totAho >= 0 ? 'text-success' : 'text-danger' },
  ]

  return (
    <div className="d-flex flex-column gap-3">
      {/* Encabezado */}
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
        <div>
          <Link to="/casa" className="small text-muted d-inline-flex align-items-center gap-1 mb-1"><FiArrowLeft size={12} /> Finanzas Casa</Link>
          <h4 className="fw-semibold mb-0">Reporte de finanzas</h4>
          <p className="text-muted small mb-0">Cuánto entra, cuánto sale y cuánto queda, mes a mes</p>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <div className="btn-group btn-group-sm">
            {RANGOS.map((r) => (
              <button key={r} className={`btn ${rango === r ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setRango(r)}>
                {r} meses
              </button>
            ))}
          </div>
          <div className="d-flex align-items-center gap-1 bg-light rounded px-2 py-1">
            <button className="btn btn-sm btn-link p-1" onClick={() => setHasta(prevMes(hasta))}>‹</button>
            <span className="small fw-medium px-2" style={{ minWidth: 120, textAlign: 'center' }}>hasta {mesCorto(hasta)}</span>
            <button className="btn btn-sm btn-link p-1" disabled={hasta >= actual} onClick={() => setHasta(nextMes(hasta))}>›</button>
          </div>
        </div>
      </div>

      {loading && <div className="d-flex align-items-center gap-2 text-muted p-2"><div className="spinner-border spinner-border-sm" /><span>Cargando…</span></div>}
      {error && <p className="text-danger">Error: {error}</p>}

      {!loading && !error && conDatos.length === 0 && (
        <div className="border border-dashed rounded p-4 text-center text-muted small">
          No hay movimientos cargados en este período.
        </div>
      )}

      {!loading && !error && conDatos.length > 0 && (
        <>
          {/* KPIs */}
          <div className="row g-2">
            {kpis.map(({ label, value, sub, tone }) => (
              <div key={label} className="col-6 col-xl-3">
                <div className="card mb-0 casa-kpi">
                  <div className="casa-kpi-label">{label}</div>
                  <div className="casa-kpi-valor">{value}</div>
                  <div className={`casa-kpi-sub ${tone}`}>{sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Gráfico */}
          <div className="card mb-0 p-3">
            <div className="casa-kpi-label mb-2">Ingresos vs gastos</div>
            <GraficoMensual filas={filas} />
            <p className="text-muted mb-0 mt-2" style={{ fontSize: 11 }}>
              Ingresos en USD convertidos al TC DolarApp de la foto de saldos de cada mes (o el último cargado: ${tcActual.toLocaleString('es-AR')}).
            </p>
          </div>

          <div className="row g-3">
            {/* Detalle mensual */}
            <div className="col-12 col-xl-7">
              <div className="casa-kpi-label mb-2">Detalle por mes</div>
              <div className="card mb-0 overflow-auto">
                <table className="casa-table casa-reporte-table">
                  <thead>
                    <tr>
                      <th>Mes</th>
                      <th className="text-end">Ingresos</th>
                      <th className="text-end">Gastos</th>
                      <th className="text-end">Ahorro</th>
                      <th className="text-end">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...filas].reverse().map((f) => (
                      <tr key={f.mes} className={f.vacio ? 'is-done' : ''}>
                        <td>
                          <div className="casa-nombre">{mesLabel(f.mes)}</div>
                          <div className="casa-meta">
                            {f.vacio ? 'Sin datos' : f.mes === actual ? 'En curso' : f.pendientes ? `${f.pendientes} pendientes` : 'Cerrado'}
                          </div>
                        </td>
                        <td className="text-end">
                          <div className="casa-monto">{formatARS(f.ingresos)}</div>
                          {f.ingresosUSD > 0 && <div className="casa-meta">incl. {formatUSD(f.ingresosUSD)}</div>}
                        </td>
                        <td className="text-end casa-monto">{formatARS(f.gastos)}</td>
                        <td className={`text-end casa-monto ${f.vacio ? '' : f.ahorro >= 0 ? 'text-success' : 'text-danger'}`}>
                          {formatARS(f.ahorro)}
                        </td>
                        <td className="text-end text-muted">{pct(f.tasa)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td className="fw-bold">Total</td>
                      <td className="text-end fw-bold">{formatARS(totIng)}</td>
                      <td className="text-end fw-bold">{formatARS(totGas)}</td>
                      <td className={`text-end fw-bold ${totAho >= 0 ? 'text-success' : 'text-danger'}`}>{formatARS(totAho)}</td>
                      <td className="text-end text-muted">{totIng > 0 ? pct(totAho / totIng) : '—'}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* En qué se va la plata */}
            <div className="col-12 col-xl-5">
              <div className="casa-kpi-label mb-2">En qué se va la plata</div>
              <div className="card mb-0 p-3 d-flex flex-column gap-2">
                {topGastos.length === 0 && <p className="text-muted small mb-0">Sin gastos en el período.</p>}
                {topGastos.slice(0, 10).map((g) => (
                  <div key={g.nombre}>
                    <div className="d-flex justify-content-between gap-2 small">
                      <span className="casa-nombre text-truncate">{g.nombre}</span>
                      <span className="casa-monto">{formatARS(g.promedio)}<span className="text-muted fw-normal">/mes</span></span>
                    </div>
                    <div className="casa-barra"><div style={{ width: `${Math.max(2, g.peso * 100)}%` }} /></div>
                  </div>
                ))}
                {topGastos.length > 10 && <p className="text-muted mb-0" style={{ fontSize: 11 }}>+ {topGastos.length - 10} conceptos más</p>}
              </div>
            </div>
          </div>

          {/* Patrimonio */}
          <div>
            <div className="casa-kpi-label mb-2">Patrimonio (saldos en cuentas)</div>
            <div className="card mb-0 p-3">
              {patrimonio.length < 2 ? (
                <p className="text-muted small mb-0">
                  Desde ahora cada vez que actualices saldos en un mes nuevo se guarda una foto. Con dos meses o más vas a ver acá
                  cuánto creció (o bajó) tu plata de verdad, incluyendo los gastos que no cargás como movimiento.
                </p>
              ) : (
                <div className="d-flex flex-wrap gap-4">
                  {patrimonio.map((p, i) => {
                    const delta = i > 0 ? p.valor - patrimonio[i - 1].valor : null
                    return (
                      <div key={p.mes}>
                        <div className="casa-meta">{mesCorto(p.mes)}</div>
                        <div className="casa-monto">{formatARS(p.valor)}</div>
                        {delta !== null && (
                          <div className={`small d-flex align-items-center gap-1 ${delta >= 0 ? 'text-success' : 'text-danger'}`}>
                            {delta >= 0 ? <FiTrendingUp size={12} /> : <FiTrendingDown size={12} />}{formatARS(delta)}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
